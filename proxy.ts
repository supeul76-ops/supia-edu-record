import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "./lib/session";

// 대표 화면(/admin)은 로그인한 경우에만 열린다. 아니면 로그인 화면으로 보낸다.
// (화면 안과 저장 버튼에서도 한 번 더 확인한다: lib/auth.ts)
export async function proxy(request: NextRequest) {
  let ok = false;
  try {
    ok = (await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value)) !== null;
  } catch {
    ok = false; // SESSION_SECRET이 아직 없을 때
  }
  if (!ok) return NextResponse.redirect(new URL("/", request.url));
  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*"],
};
