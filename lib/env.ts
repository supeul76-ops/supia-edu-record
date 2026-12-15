import "server-only";

/*
 * .env에서 서버가 쓰는 값을 읽는다. 값 자체는 어디에도 출력하지 않는다.
 * 필요한 항목이 없으면 "어떤 이름이 빠졌는지"만 알려 준다.
 */

export const REQUIRED_FOR_LOGIN = [
  "GOOGLE_CLIENT_ID",
  "GOOGLE_CLIENT_SECRET",
  "ADMIN_EMAIL",
  "SESSION_SECRET",
] as const;

type EnvName =
  | (typeof REQUIRED_FOR_LOGIN)[number]
  | "SUPABASE_DB_PASSWORD"
  | "NEXT_PUBLIC_SUPABASE_URL";

export function readEnv(name: EnvName): string {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`.env에 ${name} 항목이 없습니다.`);
  return value;
}

// 로그인에 필요한 항목 중 빠진 이름 목록 (값은 돌려주지 않음)
export function missingLoginEnv(): string[] {
  return REQUIRED_FOR_LOGIN.filter((name) => !process.env[name]?.trim());
}
