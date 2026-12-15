import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { missingLoginEnv } from "@/lib/env";
import { googleAuthUrl } from "@/lib/google";

// [Google로 로그인]을 누르면 오는 곳: 구글 로그인 화면으로 보낸다.
export async function GET(request: NextRequest) {
  const origin = request.nextUrl.origin;

  // 구글 연결 설정(.env)이 아직 없으면 로그인 화면에 안내를 띄운다.
  if (missingLoginEnv().length > 0) {
    return NextResponse.redirect(new URL("/?error=setup", origin));
  }

  // 다른 사이트가 로그인 과정을 가로채지 못하도록 일회용 확인 번호를 함께 보낸다.
  const state = randomBytes(24).toString("base64url");
  const response = NextResponse.redirect(googleAuthUrl(`${origin}/api/auth/callback`, state));
  response.cookies.set("soopiya_oauth_state", state, {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/api/auth",
    maxAge: 600,
  });
  return response;
}
