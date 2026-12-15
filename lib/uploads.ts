import "server-only";
import { del, head, issueSignedToken, presignUrl } from "@vercel/blob";
import { db } from "./db";
import type { Project } from "./projects";
import {
  MAX_FILES_PER_UPLOAD,
  STORED_TYPES,
  buildFileName,
  fileStamp,
  sizeLimit,
  type Media,
} from "./rules";

/*
 * 강사 업로드와 내려받기 (PLAN 작업 6).
 * 큰 파일은 서버를 거치지 않고 휴대폰 → 파일 창고(Vercel Blob)로 바로 올린다.
 * 순서: ① 준비(이름 정하기·중복 거르기) → ② 창고에 올리기(짧은 허가증) → ③ 저장 확인
 * 창고는 비공개이고, 내려받을 때만 5분짜리 임시 주소를 만든다 (PRD 7번 ①).
 */

export type PrepareItem = { fingerprint: string; size: number; ext: string };
export type Prepared =
  | { index: number; status: "ready"; fileId: string; pathname: string; fileName: string; contentType: string }
  | { index: number; status: "duplicate" }
  | { index: number; status: "rejected"; reason: string };

export type StoredFile = { id: string; fileName: string; media: Media; sizeBytes: number };
export type UploadLog = { at: string; photos: number; videos: number };

const DOWNLOAD_MINUTES = 5;

// ① 준비: 개수·형식·크기를 서버에서도 다시 검사하고, 똑같은 파일은 건너뛰고, 파일 이름을 정한다
export async function prepareUpload(project: Project, items: PrepareItem[]): Promise<Prepared[] | { error: string }> {
  if (items.length === 0) return { error: "올릴 파일이 없습니다." };
  if (items.length > MAX_FILES_PER_UPLOAD) return { error: `한 번에 최대 ${MAX_FILES_PER_UPLOAD}개까지 올릴 수 있습니다.` };

  const sql = db();
  const stored = await sql<{ fingerprint: string }[]>`
    select fingerprint from files where project_id = ${project.id} and status = 'stored'`;
  const seen = new Set(stored.map((r) => r.fingerprint));

  const results: Prepared[] = [];
  const accepted: { index: number; ext: string; media: Media; size: number; fingerprint: string }[] = [];
  items.forEach((item, index) => {
    const type = STORED_TYPES[item.ext];
    if (!type || !/^[0-9a-f]{64}$/.test(item.fingerprint)) {
      results.push({ index, status: "rejected", reason: "올릴 수 없는 형식입니다" });
    } else if (!(item.size > 0 && item.size <= sizeLimit(type.media))) {
      results.push({ index, status: "rejected", reason: type.media === "photo" ? "사진은 30MB까지입니다" : "동영상은 300MB까지입니다" });
    } else if (seen.has(item.fingerprint)) {
      results.push({ index, status: "duplicate" });
    } else {
      seen.add(item.fingerprint); // 한 번에 고른 것 안의 중복도 거른다
      accepted.push({ index, ext: item.ext, media: type.media, size: item.size, fingerprint: item.fingerprint });
    }
  });
  if (accepted.length === 0) return results;

  await sql.begin(async (tx) => {
    const [upload] = await tx<{ id: string }[]>`insert into uploads (project_id) values (${project.id}) returning id`;
    // 같은 초에 다른 업로드가 있었으면 순번을 이어서 붙인다
    const stamp = fileStamp(new Date());
    const [{ used }] = await tx<{ used: number }[]>`
      select count(*)::int as used from files where project_id = ${project.id} and file_name like ${stamp + "_%"}`;
    let seq = used;
    for (const a of accepted) {
      seq += 1;
      const fileName = buildFileName(stamp, seq, a.ext);
      const pathname = `${project.id}/${fileName}`;
      const [row] = await tx<{ id: string }[]>`
        insert into files (project_id, upload_id, file_name, pathname, media, size_bytes, fingerprint)
        values (${project.id}, ${upload.id}, ${fileName}, ${pathname}, ${a.media}, ${a.size}, ${a.fingerprint})
        returning id`;
      results.push({ index: a.index, status: "ready", fileId: row.id, pathname, fileName, contentType: STORED_TYPES[a.ext].contentType });
    }
  });
  return results.sort((x, y) => x.index - y.index);
}

// ② 창고에 올리기 전 허가: 준비해 둔 파일 자리만, 정한 형식·크기로만 올리게 한다
export async function uploadPermit(project: Project, pathname: string) {
  const [file] = await db()<{ media: Media; file_name: string }[]>`
    select media, file_name from files
    where project_id = ${project.id} and pathname = ${pathname} and status = 'pending'`;
  if (!file) return null;
  const ext = file.file_name.slice(file.file_name.lastIndexOf(".") + 1);
  return {
    allowedContentTypes: [STORED_TYPES[ext].contentType],
    maximumSizeInBytes: sizeLimit(file.media),
    addRandomSuffix: false,
    allowOverwrite: false,
    validUntil: Date.now() + 60 * 60 * 1000,
  };
}

// ③ 저장 확인: 창고에 정말 들어갔는지 보고 장부에 '저장됨'으로 적는다
export async function confirmFile(project: Project, fileId: string): Promise<"stored" | "duplicate" | "missing"> {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return "missing";
  const sql = db();
  const [file] = await sql<{ pathname: string; status: string }[]>`
    select pathname, status from files where id = ${fileId} and project_id = ${project.id}`;
  if (!file) return "missing";
  if (file.status === "stored") return "stored";
  try {
    const blob = await head(file.pathname);
    await sql.begin(async (tx) => {
      await tx`update files set status = 'stored', stored_at = now(), size_bytes = ${blob.size} where id = ${fileId}`;
      // 첫 자료가 올라오면 프로젝트 정보 수정을 잠근다 (PLAN B1)
      await tx`update projects set first_upload_at = now() where id = ${project.id} and first_upload_at is null`;
    });
    return "stored";
  } catch (error) {
    // 같은 파일이 그사이 먼저 저장된 경우 (중복 막는 규칙에 걸림)
    if (error instanceof Error && /files_same_file_once/.test(error.message)) {
      await sql`update files set status = 'deleted' where id = ${fileId}`;
      return "duplicate";
    }
    return "missing";
  }
}

// 창고에 있는 파일 목록 (파일 이름 순)
export async function listStoredFiles(projectId: string): Promise<StoredFile[]> {
  const rows = await db()<{ id: string; file_name: string; media: Media; size_bytes: string }[]>`
    select id, file_name, media, size_bytes from files
    where project_id = ${projectId} and status = 'stored' order by file_name`;
  return rows.map((r) => ({ id: r.id, fileName: r.file_name, media: r.media, sizeBytes: Number(r.size_bytes) }));
}

// 업로드 기록: 일시(한국 시간)와 개수만. 실제로 저장된 파일이 있는 업로드만 보여 준다.
export async function listUploadLogs(projectId: string): Promise<UploadLog[]> {
  const rows = await db()<{ at: string; photos: number; videos: number }[]>`
    select to_char(u.created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD HH24:MI') as at,
      count(*) filter (where f.media = 'photo')::int as photos,
      count(*) filter (where f.media = 'video')::int as videos
    from uploads u join files f on f.upload_id = u.id and f.status = 'stored'
    where u.project_id = ${projectId}
    group by u.id, u.created_at order by u.created_at desc`;
  return rows;
}

// 내려받기용 5분짜리 임시 주소 (브라우저가 파일로 저장하도록 download=1을 붙인다)
export async function downloadUrl(projectId: string, fileId: string): Promise<string | null> {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return null;
  const [file] = await db()<{ pathname: string }[]>`
    select pathname from files where id = ${fileId} and project_id = ${projectId} and status = 'stored'`;
  if (!file) return null;
  const validUntil = Date.now() + DOWNLOAD_MINUTES * 60 * 1000;
  const signed = await issueSignedToken({ pathname: file.pathname, operations: ["get"], validUntil });
  const { presignedUrl } = await presignUrl(signed, { operation: "get", pathname: file.pathname, access: "private", validUntil });
  return `${presignedUrl}${presignedUrl.includes("?") ? "&" : "?"}download=1`;
}

// ── 대표의 잘못 올라온 파일 삭제 (PLAN 작업 9, PRD 보완 B2) ──

export type AdminFile = StoredFile & { inDrive: boolean };

// 대표 화면용 파일 목록: 드라이브에 복사됐는지도 함께
export async function listAdminFiles(projectId: string): Promise<AdminFile[]> {
  const rows = await db()<{ id: string; file_name: string; media: Media; size_bytes: string; in_drive: boolean }[]>`
    select id, file_name, media, size_bytes, drive_file_id is not null as in_drive from files
    where project_id = ${projectId} and status = 'stored' order by file_name`;
  return rows.map((r) => ({
    id: r.id,
    fileName: r.file_name,
    media: r.media,
    sizeBytes: Number(r.size_bytes),
    inDrive: r.in_drive,
  }));
}

// 앱 창고에서만 지운다. 드라이브 파일은 앱이 지우지 않는다 (PRD must 2 규칙 7).
// 장부를 먼저 '지움'으로 바꿔 강사·학교 화면에서 바로 사라지게 한 뒤 창고 파일을 지운다.
// 돌려주는 값: 지운 파일 이름과 드라이브 복사 여부 (드라이브에서 직접 지울 때 안내용). 없으면 null
export async function deleteFileFromApp(
  projectId: string,
  fileId: string,
): Promise<{ fileName: string; inDrive: boolean } | null> {
  if (!/^[0-9a-f-]{36}$/i.test(fileId)) return null;
  const [file] = await db()<{ file_name: string; pathname: string; in_drive: boolean }[]>`
    update files set status = 'deleted'
    where id = ${fileId} and project_id = ${projectId} and status = 'stored'
    returning file_name, pathname, drive_file_id is not null as in_drive`;
  if (!file) return null;
  await del(file.pathname);
  return { fileName: file.file_name, inDrive: file.in_drive };
}