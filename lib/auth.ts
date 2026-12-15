import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, verifySessionToken } from "./session";

/*
 * "지금 대표가 로그인해 있는가"를 확인하는 한 곳.
 * 화면과 저장 버튼(서버 동작) 모두 이 함수를 거쳐야 장부에 접근할 수 있다.
 */
export async function requireAdmin(): Promise<{ email: string }> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const session = await verifySessionToken(token);
  const admin = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  if (!session || !admin || session.email.toLowerCase() !== admin) redirect("/");
  return session;
}
