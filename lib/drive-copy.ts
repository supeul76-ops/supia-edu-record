import "server-only";
import { get } from "@vercel/blob";
import { db } from "./db";
import {
  DriveDisconnectedError,
  DriveFullError,
  createFolder,
  driveFreeBytes,
  findInFolder,
  folderExists,
  refreshAccessToken,
  uploadToDrive,
} from "./google";
import { STORED_TYPES } from "./rules";
import { decryptSecret } from "./secret-box";

/*
 * 구글 드라이브 자동 복사 (PLAN 작업 7, PRD 5번 must 2).
 * - 창고에 저장된 파일을 '숲이야 교육활동 기록 / 수업연도 / 프로젝트명' 폴더로 복사한다.
 * - 파일마다 3번까지 시도하고, 그래도 안 되면 '실패'로 남겨 대표 화면에 보여 준다.
 * - 드라이브 파일은 지우거나 덮어쓰지 않는다. 같은 이름이 이미 있으면 다시 올리지 않고 그 파일로 기록한다.
 */

export const MAX_DRIVE_ATTEMPTS = 3;
const CLAIM_MINUTES = 15; // 복사 중 표시가 이보다 오래되면 멈춘 것으로 보고 다시 시도
const BATCH = 10; // 한 번에 복사할 최대 파일 수

type DriveIssue = "disconnected" | "full" | "root";

type Claimed = {
  id: string;
  project_id: string;
  pathname: string;
  file_name: string;
  size_bytes: string;
  drive_attempts: number;
};

// 대표 드라이브 출입증과 대표 폴더 번호. 연결이 끊겼으면 표시해 두고 null
async function connect(): Promise<{ token: string; rootId: string } | null> {
  const sql = db();
  const [conn] = await sql<{ refresh_token_enc: string; root_folder_id: string | null }[]>`
    select refresh_token_enc, root_folder_id from drive_connection where id = 1`;
  if (!conn?.root_folder_id) return null;
  try {
    const token = await refreshAccessToken(decryptSecret(conn.refresh_token_enc));
    if (!(await folderExists(token, conn.root_folder_id))) {
      await markIssue("root");
      return null;
    }
    return { token, rootId: conn.root_folder_id };
  } catch (error) {
    if (error instanceof DriveDisconnectedError) await markIssue("disconnected");
    throw error;
  }
}

async function markIssue(issue: DriveIssue | null) {
  await db()`update drive_connection set broken_at = ${issue ? new Date() : null}, last_error = ${issue} where id = 1`;
}

// 폴더 준비: 두 곳에서 동시에 같은 폴더를 만들지 않도록 장부에서 순서를 정하고(잠금) 만든다
async function ensureProjectFolder(token: string, rootId: string, projectId: string): Promise<string> {
  return db().begin(async (tx) => {
    await tx`select pg_advisory_xact_lock(hashtext('supia-drive-folders'))`;
    const [p] = await tx<{ name: string; year: string; drive_folder_id: string | null }[]>`
      select name, to_char(class_date, 'YYYY') as year, drive_folder_id from projects where id = ${projectId}`;
    if (p.drive_folder_id && (await folderExists(token, p.drive_folder_id))) return p.drive_folder_id;

    // 연도 폴더 (수업일 기준, PRD must 2 규칙 2)
    const [cached] = await tx<{ folder_id: string }[]>`select folder_id from drive_year_folders where year = ${p.year}`;
    let yearId = cached && (await folderExists(token, cached.folder_id)) ? cached.folder_id : null;
    if (!yearId) {
      yearId = (await findInFolder(token, rootId, p.year, true)) ?? (await createFolder(token, rootId, p.year));
      await tx`insert into drive_year_folders (year, folder_id) values (${p.year}, ${yearId})
        on conflict (year) do update set folder_id = excluded.folder_id`;
    }

    // 프로젝트 폴더
    const folderId = (await findInFolder(token, yearId, p.name, true)) ?? (await createFolder(token, yearId, p.name));
    await tx`update projects set drive_folder_id = ${folderId} where id = ${projectId}`;
    return folderId;
  }) as Promise<string>;
}

// 파일 하나 복사. 같은 이름이 이미 있으면 그 파일 번호를 돌려준다 (덮어쓰지 않음)
async function copyOne(token: string, folderId: string, f: Claimed): Promise<string> {
  const existing = await findInFolder(token, folderId, f.file_name);
  if (existing) return existing;
  const blob = await get(f.pathname, { access: "private" });
  if (!blob || blob.statusCode !== 200) throw new Error("창고에서 파일을 읽지 못함");
  const ext = f.file_name.slice(f.file_name.lastIndexOf(".") + 1);
  return uploadToDrive(token, folderId, f.file_name, STORED_TYPES[ext].contentType, blob.blob.size, blob.stream);
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

// 아직 드라이브에 없는 파일을 복사한다. projectId를 주면 그 프로젝트만.
export async function copyPendingToDrive(projectId?: string): Promise<{ copied: number; failed: number }> {
  const sql = db();
  const claimed = await sql<Claimed[]>`
    update files set drive_claimed_at = now()
    where id in (
      select id from files
      where status = 'stored' and drive_file_id is null and drive_attempts < ${MAX_DRIVE_ATTEMPTS}
        and (drive_claimed_at is null or drive_claimed_at < now() - make_interval(mins => ${CLAIM_MINUTES}))
        ${projectId ? sql`and project_id = ${projectId}` : sql``}
      order by created_at limit ${BATCH}
      for update skip locked)
    returning id, project_id, pathname, file_name, size_bytes, drive_attempts`;
  if (claimed.length === 0) return { copied: 0, failed: 0 };
  const release = () => sql`update files set drive_claimed_at = null where id in ${sql(claimed.map((c) => c.id))} and drive_file_id is null`;

  let conn: { token: string; rootId: string } | null = null;
  try {
    conn = await connect();
  } catch {
    conn = null;
  }
  if (!conn) {
    await release(); // 연결 문제는 파일 탓이 아니므로 시도 횟수를 늘리지 않는다
    return { copied: 0, failed: 0 };
  }

  let copied = 0;
  let failed = 0;
  for (const f of claimed) {
    let attempts = f.drive_attempts;
    while (attempts < MAX_DRIVE_ATTEMPTS) {
      try {
        const folderId = await ensureProjectFolder(conn.token, conn.rootId, f.project_id);
        const driveId = await copyOne(conn.token, folderId, f);
        await sql`update files set drive_file_id = ${driveId}, drive_copied_at = now(), drive_claimed_at = null,
          drive_error = null, drive_attempts = ${attempts + 1} where id = ${f.id}`;
        await sql`update drive_connection set broken_at = null, last_error = null where id = 1 and last_error = 'full'`;
        copied += 1;
        break;
      } catch (error) {
        if (error instanceof DriveDisconnectedError || error instanceof DriveFullError) {
          // 연결 끊김·용량 부족: 대표 화면에 경고하고 멈춘다 (시도 횟수는 늘리지 않음)
          await markIssue(error instanceof DriveFullError ? "full" : "disconnected");
          await release();
          return { copied, failed };
        }
        attempts += 1;
        const message = error instanceof Error ? error.message : "알 수 없는 오류";
        await sql`update files set drive_attempts = ${attempts}, drive_error = ${message},
          drive_claimed_at = ${attempts >= MAX_DRIVE_ATTEMPTS ? null : new Date()} where id = ${f.id}`;
        if (attempts >= MAX_DRIVE_ATTEMPTS) {
          failed += 1;
          console.error("드라이브 복사 실패:", f.file_name, message);
        } else {
          await wait(2000 * attempts); // 2초, 4초 쉬고 다시
        }
      }
    }
  }
  return { copied, failed };
}

// 다시 로그인해 드라이브가 다시 연결되면, 실패했던 파일에 3번의 기회를 다시 준다
export async function resetFailedCopies(): Promise<void> {
  await db()`update files set drive_attempts = 0, drive_error = null, drive_claimed_at = null
    where status = 'stored' and drive_file_id is null and drive_attempts >= ${MAX_DRIVE_ATTEMPTS}`;
  await markIssue(null);
}

export type DriveCounts = { app: number; drive: number; failed: number };

// 프로젝트별 "앱 n / 드라이브 n"과 실패 건수 (PRD must 2 규칙 4·5)
// 앱 = 지금 창고에 있는 파일, 드라이브 = 드라이브에 저장된 파일 (창고 정리 후에도 계속 센다)
export async function driveCounts(): Promise<Map<string, DriveCounts>> {
  const rows = await db()<{ project_id: string; app: number; drive: number; failed: number }[]>`
    select project_id,
      count(*) filter (where status = 'stored')::int as app,
      count(drive_file_id)::int as drive,
      count(*) filter (where status = 'stored' and drive_file_id is null and drive_attempts >= ${MAX_DRIVE_ATTEMPTS})::int as failed
    from files where status in ('stored', 'expired') group by project_id`;
  return new Map(rows.map((r) => [r.project_id, { app: r.app, drive: r.drive, failed: r.failed }]));
}

// 대표 화면 위쪽 경고: 연결 끊김, 용량 부족(남은 용량 1GB 미만 포함)
export async function driveWarning(): Promise<string | null> {
  const [conn] = await db()<{ last_error: DriveIssue | null; refresh_token_enc: string }[]>`
    select last_error, refresh_token_enc from drive_connection where id = 1`;
  if (!conn) return null;
  if (conn.last_error === "disconnected") return "구글 드라이브 연결이 끊겼습니다. 로그아웃 후 다시 로그인해 드라이브 사용을 허락해 주세요.";
  if (conn.last_error === "root") return "드라이브의 '숲이야 교육활동 기록' 폴더를 찾을 수 없습니다(휴지통 등). 로그아웃 후 다시 로그인하면 새로 만듭니다.";
  if (conn.last_error === "full") return "구글 드라이브 용량이 가득 차 복사가 멈췄습니다. 드라이브 공간을 비운 뒤 다시 로그인해 주세요.";
  try {
    const free = await driveFreeBytes(await refreshAccessToken(decryptSecret(conn.refresh_token_enc)));
    if (free !== null && free < 1024 ** 3) {
      return `구글 드라이브 남은 용량이 ${(free / 1024 ** 2).toFixed(0)}MB입니다. 곧 복사가 멈출 수 있으니 공간을 비워 주세요.`;
    }
  } catch (error) {
    if (error instanceof DriveDisconnectedError) {
      await markIssue("disconnected");
      return "구글 드라이브 연결이 끊겼습니다. 로그아웃 후 다시 로그인해 드라이브 사용을 허락해 주세요.";
    }
  }
  return null;
}
