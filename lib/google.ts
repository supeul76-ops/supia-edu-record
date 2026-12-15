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
