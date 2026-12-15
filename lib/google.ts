import "server-only";
import { readEnv } from "./env";

/*
 * 구글 로그인과 구글 드라이브 연결.
 * 드라이브 권한은 "이 앱이 만든 폴더·파일만" 다루는 최소 권한(drive.file)만 요청한다 (PRD 7번 ③).
 */

export const ROOT_FOLDER_NAME = "숲이야 교육활동 기록";

const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/drive.file"];

// 구글 로그인 화면 주소 만들기
export function googleAuthUrl(redirectUri: string, state: string): string {
  const params = new URLSearchParams({
    client_id: readEnv("GOOGLE_CLIENT_ID"),
    redirect_uri: redirectUri,
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline", // 대표가 자리에 없어도 드라이브에 저장할 수 있는 열쇠를 받는다
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

type TokenResponse = { access_token: string; refresh_token?: string; scope?: string };

// 구글이 돌려준 일회용 번호를 열쇠로 바꾼다
export async function exchangeCode(code: string, redirectUri: string): Promise<TokenResponse> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: readEnv("GOOGLE_CLIENT_ID"),
      client_secret: readEnv("GOOGLE_CLIENT_SECRET"),
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });
  if (!res.ok) throw new Error(`구글 열쇠 교환 실패 (${res.status})`);
  return res.json();
}

// 로그인한 구글 계정의 이메일 확인
export async function fetchEmail(accessToken: string): Promise<{ email: string; verified: boolean }> {
  const res = await fetch("https://openidconnect.googleapis.com/v1/userinfo", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw new Error(`구글 계정 확인 실패 (${res.status})`);
  const info = (await res.json()) as { email?: string; email_verified?: boolean };
  return { email: info.email ?? "", verified: info.email_verified === true };
}

// 대표 드라이브에 '숲이야 교육활동 기록' 폴더를 만들고 폴더 번호를 돌려준다
export async function createRootFolder(accessToken: string): Promise<string> {
  const res = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name: ROOT_FOLDER_NAME, mimeType: "application/vnd.google-apps.folder" }),
  });
  if (!res.ok) throw new Error(`드라이브 폴더 만들기 실패 (${res.status})`);
  return ((await res.json()) as { id: string }).id;
}

// 예전에 만든 폴더가 아직 있는지 확인 (휴지통에 있으면 없는 것으로 본다)
export async function folderExists(accessToken: string, folderId: string): Promise<boolean> {
  const res = await fetch(`https://www.googleapis.com/drive/v3/files/${folderId}?fields=id,trashed`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  // "없음"(404)일 때만 없는 것으로 본다. 구글이 잠깐 오류를 낸 경우에는 멈춰서,
  // 같은 이름의 폴더가 두 개 생기지 않게 한다 (PRD must 2 폴더 구조)
  if (res.status === 404) return false;
  if (!res.ok) throw new Error(`드라이브 폴더 확인 실패 (${res.status})`);
  return !((await res.json()) as { trashed?: boolean }).trashed;
}

// ── 드라이브 자동 복사용 (PLAN 작업 7) ──

// 드라이브 연결이 끊긴 경우 (대표가 권한을 빼거나, 열쇠가 만료됨) → 다시 로그인해야 한다
export class DriveDisconnectedError extends Error {}
// 드라이브 용량이 가득 찬 경우
export class DriveFullError extends Error {}

// 저장해 둔 열쇠로 1시간짜리 출입증 받기
export async function refreshAccessToken(refreshToken: string): Promise<string> {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: readEnv("GOOGLE_CLIENT_ID"),
      client_secret: readEnv("GOOGLE_CLIENT_SECRET"),
      refresh_token: refreshToken,
      grant_type: "refresh_token",
    }),
  });
  if (res.status === 400 || res.status === 401) throw new DriveDisconnectedError(`드라이브 연결 끊김 (${res.status})`);
  if (!res.ok) throw new Error(`드라이브 출입증 받기 실패 (${res.status})`);
  return ((await res.json()) as { access_token: string }).access_token;
}

// 드라이브 오류를 알맞은 종류로 바꾼다
async function driveError(res: Response, what: string): Promise<Error> {
  const text = await res.text().catch(() => "");
  if (res.status === 401) return new DriveDisconnectedError(`${what}: 연결 끊김`);
  if (/storageQuotaExceeded|quotaExceeded/i.test(text)) return new DriveFullError(`${what}: 용량 부족`);
  return new Error(`${what} 실패 (${res.status})`);
}

const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

// 폴더 안에서 이름으로 찾기 (앱이 만든 것만 보인다). 없으면 null
export async function findInFolder(accessToken: string, parentId: string, name: string, folder = false): Promise<string | null> {
  const query = `'${q(parentId)}' in parents and name = '${q(name)}' and trashed = false` +
    (folder ? " and mimeType = 'application/vnd.google-apps.folder'" : "");
  const res = await fetch(`https://www.googleapis.com/drive/v3/files?${new URLSearchParams({ q: query, fields: "files(id)", pageSize: "1" })}`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (res.status === 404) return null;
  if (!res.ok) throw await driveError(res, "드라이브 찾기");
  const { files } = (await res.json()) as { files: { id: string }[] };
  return files[0]?.id ?? null;
}

// 폴더 만들기
export async function createFolder(accessToken: string, parentId: string, name: string): Promise<string> {
  const res = await fetch("https://www.googleapis.com/drive/v3/files?fields=id", {
    method: "POST",
    headers: { Authorization: `Bearer ${accessToken}`, "Content-Type": "application/json" },
    body: JSON.stringify({ name, parents: [parentId], mimeType: "application/vnd.google-apps.folder" }),
  });
  if (!res.ok) throw await driveError(res, "드라이브 폴더 만들기");
  return ((await res.json()) as { id: string }).id;
}

// 파일 올리기: 창고에서 읽는 대로 바로 드라이브로 흘려보낸다 (큰 동영상도 메모리에 다 올리지 않음)
// 항상 새 파일로 만든다 → 드라이브의 기존 파일을 덮어쓰지 않는다
export async function uploadToDrive(
  accessToken: string,
  parentId: string,
  name: string,
  contentType: string,
  size: number,
  body: ReadableStream<Uint8Array>,
): Promise<string> {
  const start = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=resumable&fields=id", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json; charset=UTF-8",
      "X-Upload-Content-Type": contentType,
      "X-Upload-Content-Length": String(size),
    },
    body: JSON.stringify({ name, parents: [parentId] }),
  });
  if (!start.ok) throw await driveError(start, "드라이브 올리기 준비");
  const location = start.headers.get("location");
  if (!location) throw new Error("드라이브 올리기 주소를 받지 못함");
  const put = await fetch(location, {
    method: "PUT",
    headers: { "Content-Type": contentType, "Content-Length": String(size) },
    body,
    duplex: "half",
  } as RequestInit & { duplex: "half" });
  if (!put.ok) throw await driveError(put, "드라이브 올리기");
  return ((await put.json()) as { id: string }).id;
}

// 드라이브 남은 용량 (바이트). 무제한이면 null
export async function driveFreeBytes(accessToken: string): Promise<number | null> {
  const res = await fetch("https://www.googleapis.com/drive/v3/about?fields=storageQuota", {
    headers: { Authorization: `Bearer ${accessToken}` },
  });
  if (!res.ok) throw await driveError(res, "드라이브 용량 확인");
  const { storageQuota } = (await res.json()) as { storageQuota: { limit?: string; usage: string } };
  return storageQuota.limit ? Number(storageQuota.limit) - Number(storageQuota.usage) : null;
}
