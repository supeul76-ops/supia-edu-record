import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { db } from "./db";
import { getProjectByToken, type Project } from "./projects";
import {
  afterWrongCode,
  isExpired,
  isLocked,
  lockMinutesLeft,
  todayInKorea,
  CODE_MAX_FAILS,
  type AttemptState,
} from "./rules";

/*
 * 강사·학교 링크의 입장 코드 확인과 잠금 (PLAN 작업 5, PRD 5번 must 1 규칙 3·4).
 * - 틀린 횟수는 링크마다 장부(code_attempts)에 센다. 사람·기기 정보는 적지 않는다.
 * - 맞히면 그 링크에서만 쓰는 입장 표(서명된 쿠키)를 준다.
 *   표에는 그때의 코드가 들어 있어서, 대표가 코드를 재발급하면 예전 표는 바로 못 쓴다.
 */

export type LinkKind = "teacher" | "school";
export type CodeResult =
  | { ok: true }
  | { ok: false; locked: true; minutesLeft: number }
  | { ok: false; locked: false; triesLeft: number };

const PASS_COOKIE = "supia_pass";
const PASS_HOURS = 12;

// 링크 첫 화면(코드 입력)과, 들어간 뒤 화면 주소
export const linkPath = (kind: LinkKind, token: string) => `${kind === "teacher" ? "/u" : "/d"}/${token}`;
export const insidePath = (kind: LinkKind, token: string) =>
  `${linkPath(kind, token)}/${kind === "teacher" ? "upload" : "files"}`;
const currentCode = (p: Project, kind: LinkKind) => (kind === "teacher" ? p.teacherCode : p.schoolCode);

function key(): Uint8Array {
  const secret = process.env.SESSION_SECRET?.trim();
  if (!secret) throw new Error(".env에 SESSION_SECRET 항목이 없습니다.");
  return new TextEncoder().encode(secret);
}

// 입력한 코드 확인. 틀린 횟수 세기와 잠금을 한 번에 처리한다 (동시에 눌러도 꼬이지 않게 줄을 잠그고 처리)
export async function checkCode(project: Project, kind: LinkKind, input: string): Promise<CodeResult> {
  const now = Date.now();
  return db().begin(async (sql) => {
    await sql`insert into code_attempts (project_id, kind) values (${project.id}, ${kind}) on conflict do nothing`;
    const [row] = await sql<{ fail_count: number; locked_until: Date | null }[]>`
      select fail_count, locked_until from code_attempts
      where project_id = ${project.id} and kind = ${kind} for update`;
    const state: AttemptState = { failCount: row.fail_count, lockedUntil: row.locked_until?.getTime() ?? null };

    // 막혀 있는 동안은 맞는 코드여도 들여보내지 않는다
    if (isLocked(state, now)) return { ok: false, locked: true, minutesLeft: lockMinutesLeft(state, now) };

    if (input === currentCode(project, kind)) {
      await sql`delete from code_attempts where project_id = ${project.id} and kind = ${kind}`;
      return { ok: true };
    }

    const next = afterWrongCode(state, now);
    await sql`update code_attempts set fail_count = ${next.failCount},
      locked_until = ${next.lockedUntil === null ? null : new Date(next.lockedUntil)}
      where project_id = ${project.id} and kind = ${kind}`;
    if (isLocked(next, now)) return { ok: false, locked: true, minutesLeft: lockMinutesLeft(next, now) };
    return { ok: false, locked: false, triesLeft: CODE_MAX_FAILS - next.failCount };
  }) as Promise<CodeResult>;
}

// 맞힌 사람에게 입장 표 주기 (그 링크 주소 아래에서만 쓰인다)
export async function grantPass(project: Project, kind: LinkKind, token: string): Promise<void> {
  const pass = await new SignJWT({ typ: "pass", pid: project.id, kind, code: currentCode(project, kind) })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${PASS_HOURS}h`)
    .sign(key());
  (await cookies()).set(PASS_COOKIE, pass, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: linkPath(kind, token),
    maxAge: PASS_HOURS * 60 * 60,
  });
}

// 링크 주소 + 만료 안 됨 + 입장 표까지 모두 맞을 때만 프로젝트를 돌려준다 (서버 처리 입구에서 매번 확인)
export async function projectWithPass(kind: LinkKind, token: string): Promise<Project | null> {
  const project = await getProjectByToken(kind, token);
  if (!project || isExpired(project.deleteDate, todayInKorea())) return null;
  return (await hasPass(project, kind)) ? project : null;
}

// 입장 표가 있고, 지금 코드와 맞는지
export async function hasPass(project: Project, kind: LinkKind): Promise<boolean> {
  const value = (await cookies()).get(PASS_COOKIE)?.value;
  if (!value) return false;
  try {
    const { payload } = await jwtVerify(value, key());
    return (
      payload.typ === "pass" &&
      payload.pid === project.id &&
      payload.kind === kind &&
      payload.code === currentCode(project, kind)
    );
  } catch {
    return false;
  }
}
