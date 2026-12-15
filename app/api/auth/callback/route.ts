import { NextResponse, after, type NextRequest } from "next/server";
import { db } from "@/lib/db";
import { copyPendingToDrive, resetFailedCopies } from "@/lib/drive-copy";
import { readEnv } from "@/lib/env";
import { createRootFolder, exchangeCode, fetchEmail, folderExists } from "@/lib/google";
import { decryptSecret, encryptSecret } from "@/lib/secret-box";
import { SESSION_COOKIE, SESSION_HOURS, createSessionToken } from "@/lib/session";

// 구글 로그인을 마치면 돌아오는 곳: 대표인지 확인하고, 드라이브를 연결한 뒤 대표 홈으로 보낸다.
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;
  const fail = (reason: string) => {
    const res = NextResponse.redirect(new URL(`/?error=${reason}`, origin));
    res.cookies.delete({ name: "soopiya_oauth_state", path: "/api/auth" });
    return res;
  };

  const code = request.nextUrl.searchParams.get("code");
  const state = request.nextUrl.searchParams.get("state");
  const savedState = request.cookies.get("soopiya_oauth_state")?.value;
  if (!code || !state || !savedState || state !== savedState) return fail("retry");

  try {
    const tokens = await exchangeCode(code, `${origin}/api/auth/callback`);

    // 1) 등록된 대표 이메일인지 확인
    const { email, verified } = await fetchEmail(tokens.access_token);
    if (!verified || email.toLowerCase() !== readEnv("ADMIN_EMAIL").toLowerCase()) return fail("denied");

    // 2) 드라이브 권한을 허락했는지 확인
    if (!tokens.scope?.includes("https://www.googleapis.com/auth/drive.file")) return fail("drive");

    // 3) 드라이브 연결 정보 저장 + '숲이야 교육활동 기록' 폴더 준비
    const sql = db();
    const [saved] = await sql<{ refresh_token_enc: string; root_folder_id: string | null }[]>`
      select refresh_token_enc, root_folder_id from drive_connection where id = 1`;
    let folderId = saved?.root_folder_id ?? null;
    if (!folderId || !(await folderExists(tokens.access_token, folderId))) {
      folderId = await createRootFolder(tokens.access_token);
    }
    const refreshEnc = tokens.refresh_token
      ? encryptSecret(tokens.refresh_token)
      : saved
        ? encryptSecret(decryptSecret(saved.refresh_token_enc))
        : null;
    if (!refreshEnc) return fail("drive");
    await sql`
      insert into drive_connection (id, email, refresh_token_enc, root_folder_id, updated_at)
      values (1, ${email}, ${refreshEnc}, ${folderId}, now())
      on conflict (id) do update set
        email = excluded.email,
        refresh_token_enc = excluded.refresh_token_enc,
        root_folder_id = excluded.root_folder_id,
        updated_at = now()`;

    // 다시 연결됐으니 실패했던 복사에 기회를 다시 주고, 뒤에서 복사를 시작한다 (PLAN 작업 7)
    await resetFailedCopies();
    after(() => copyPendingToDrive().catch(() => undefined));

    // 4) 로그인 표를 쿠키로 남기고 대표 홈으로
    const response = NextResponse.redirect(new URL("/admin", origin));
    response.cookies.delete({ name: "soopiya_oauth_state", path: "/api/auth" });
    response.cookies.set(SESSION_COOKIE, await createSessionToken(email), {
      httpOnly: true,
      sameSite: "lax",
      secure: origin.startsWith("https://"),
      path: "/",
      maxAge: SESSION_HOURS * 60 * 60,
    });
    return response;
  } catch (error) {
    // 비밀 값이 섞이지 않도록 오류 내용만 짧게 남긴다
    console.error("로그인 처리 실패:", error instanceof Error ? error.message : "알 수 없는 오류");
    return fail("server");
  }
}
