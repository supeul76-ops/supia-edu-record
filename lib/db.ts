import "server-only";
import postgres from "postgres";
import { readEnv } from "./env";

/*
 * Supabase 장부에 서버만 연결한다.
 * 장부의 표는 접근 규칙(RLS)이 켜져 있어 공개용 키로는 아무것도 못 보며,
 * 여기서는 .env의 DB 비밀번호로 직접 연결해 서버 안에서만 읽고 쓴다.
 */

// 서울 지역 Supabase 연결 통로 주소 (비밀 값 아님)
const POOLER_HOST = "aws-1-ap-northeast-2.pooler.supabase.com";
const POOLER_PORT = 6543;

function projectRef(): string {
  // 예) https://abcd.supabase.co → abcd
  return new URL(readEnv("NEXT_PUBLIC_SUPABASE_URL")).hostname.split(".")[0];
}

function createClient() {
  return postgres({
    host: POOLER_HOST,
    port: POOLER_PORT,
    database: "postgres",
    username: `postgres.${projectRef()}`,
    password: readEnv("SUPABASE_DB_PASSWORD"),
    ssl: "require",
    prepare: false, // Supabase 연결 통로(트랜잭션 방식)에서 필요한 설정
    max: 5,
  });
}

// 개발 중 화면을 고칠 때마다 연결이 새로 쌓이지 않도록 하나만 만들어 재사용한다.
const globalForDb = globalThis as unknown as { sql?: ReturnType<typeof createClient> };

export function db() {
  if (!globalForDb.sql) globalForDb.sql = createClient();
  return globalForDb.sql;
}
