import { SignJWT, jwtVerify } from "jose";

/*
 * 대표 로그인 상태를 쿠키(브라우저에 남기는 작은 표)로 기억한다.
 * 표에는 서명을 붙여서 위조할 수 없고, 12시간이 지나면 다시 로그인해야 한다.
 * (proxy.ts에서도 쓰므로 server-only 표시는 하지 않는다)
 */

export const SESSION_COOKIE = "soopiya_admin";
export const SESSION_HOURS = 12;

function key(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) throw new Error(".env에 SESSION_SECRET 항목이 없습니다.");
  return new TextEncoder().encode(secret);
}

// 로그인 표 만들기
export async function createSessionToken(email: string): Promise<string> {
  return new SignJWT({ email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_HOURS}h`)
    .sign(key());
}

// 로그인 표 확인. 문제가 있으면 null
export async function verifySessionToken(token: string | undefined): Promise<{ email: string } | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return typeof payload.email === "string" ? { email: payload.email } : null;
  } catch {
    return null;
  }
}
