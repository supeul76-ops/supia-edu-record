import "server-only";
import { randomBytes, randomInt } from "node:crypto";
import { db } from "./db";
import {
  buildProjectName,
  cleanPart,
  computeDeleteDate,
  generateCode,
  refreshCodesForDate,
  todayInKorea,
  type ProjectInput,
} from "./rules";

/*
 * 프로젝트 장부 읽기·쓰기. 대표 로그인 확인(requireAdmin)을 마친 곳에서만 부른다.
 */

export type Project = {
  id: string;
  classDate: string;
  school: string;
  grade: string;
  section: string;
  program: string;
  name: string;
  teacherToken: string;
  schoolToken: string;
  teacherCode: string;
  schoolCode: string;
  deleteDate: string;
  createdDate: string;
  locked: boolean; // 첫 자료가 올라와 정보 수정이 잠겼는지
};

type Row = {
  id: string;
  class_date: string;
  school: string;
  grade: string;
  section: string | null;
  program: string;
  name: string;
  teacher_token: string;
  school_token: string;
  teacher_code: string;
  school_code: string;
  delete_date: string;
  created_date: string;
  first_upload_at: Date | null;
};

// 날짜는 글자('YYYY-MM-DD')로, 생성일은 한국 시간 기준 날짜로 꺼낸다
const COLUMNS = `id, to_char(class_date, 'YYYY-MM-DD') as class_date, school, grade, section, program, name,
  teacher_token, school_token, teacher_code, school_code,
  to_char(delete_date, 'YYYY-MM-DD') as delete_date,
  to_char(created_at at time zone 'Asia/Seoul', 'YYYY-MM-DD') as created_date, first_upload_at`;

function toProject(r: Row): Project {
  return {
    id: r.id,
    classDate: r.class_date,
    school: r.school,
    grade: r.grade,
    section: r.section ?? "",
    program: r.program,
    name: r.name,
    teacherToken: r.teacher_token,
    schoolToken: r.school_token,
    teacherCode: r.teacher_code,
    schoolCode: r.school_code,
    deleteDate: r.delete_date,
    createdDate: r.created_date,
    locked: r.first_upload_at !== null,
  };
}

// 링크 주소용 긴 무작위 문자 (32자, 짐작 불가)
function newToken(): string {
  return randomBytes(24).toString("base64url");
}

function cleaned(input: ProjectInput): ProjectInput {
  return {
    classDate: input.classDate,
    school: cleanPart(input.school),
    grade: cleanPart(input.grade),
    section: cleanPart(input.section),
    program: cleanPart(input.program),
  };
}

const isUuid = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function listProjects(): Promise<Project[]> {
  const rows = await db().unsafe<Row[]>(
    `select ${COLUMNS} from projects order by class_date desc, created_at desc limit 200`,
  );
  return rows.map(toProject);
}

export async function getProject(id: string): Promise<Project | null> {
  if (!isUuid(id)) return null;
  const rows = await db().unsafe<Row[]>(`select ${COLUMNS} from projects where id = $1`, [id]);
  return rows[0] ? toProject(rows[0]) : null;
}

// 새 프로젝트: 이름, 삭제일, 링크 2개, 코드 2개를 함께 만든다
export async function createProject(raw: ProjectInput): Promise<string> {
  const input = cleaned(raw);
  const teacherCode = generateCode(input.classDate, randomInt);
  const schoolCode = generateCode(input.classDate, randomInt, [teacherCode]);
  const deleteDate = computeDeleteDate(input.classDate, todayInKorea());
  const [row] = await db()<{ id: string }[]>`
    insert into projects (class_date, school, grade, section, program, name,
      teacher_token, school_token, teacher_code, school_code, delete_date)
    values (${input.classDate}, ${input.school}, ${input.grade}, ${input.section || null}, ${input.program},
      ${buildProjectName(input)}, ${newToken()}, ${newToken()}, ${teacherCode}, ${schoolCode}, ${deleteDate})
    returning id`;
  return row.id;
}

// 정보 수정: 첫 자료가 올라오기 전까지만 (질문 4 결정). 잠겨 있으면 false
export async function updateProject(id: string, raw: ProjectInput): Promise<boolean> {
  const current = await getProject(id);
  if (!current || current.locked) return false;
  const input = cleaned(raw);
  const deleteDate = computeDeleteDate(input.classDate, current.createdDate);
  // 수업일이 바뀌면 코드가 새 수업일(MMDD)과 같아질 수 있어 다시 점검한다 (PRD must 1 규칙 2)
  const codes = refreshCodesForDate(input.classDate, current, randomInt);
  const result = await db()`
    update projects set class_date = ${input.classDate}, school = ${input.school}, grade = ${input.grade},
      section = ${input.section || null}, program = ${input.program}, name = ${buildProjectName(input)},
      delete_date = ${deleteDate}, teacher_code = ${codes.teacherCode}, school_code = ${codes.schoolCode}
    where id = ${id} and first_upload_at is null`;
  return result.count === 1;
}

// 코드 재발급: 새 코드로 바꾸면 이전 코드는 바로 쓸 수 없다
export async function reissueCode(id: string, kind: "teacher" | "school"): Promise<void> {
  const current = await getProject(id);
  if (!current) return;
  const other = kind === "teacher" ? current.schoolCode : current.teacherCode;
  const old = kind === "teacher" ? current.teacherCode : current.schoolCode;
  const code = generateCode(current.classDate, randomInt, [other, old]);
  if (kind === "teacher") await db()`update projects set teacher_code = ${code} where id = ${id}`;
  else await db()`update projects set school_code = ${code} where id = ${id}`;
  // 새 코드를 받았으니 그 링크의 틀린 기록과 잠금도 지운다
  await db()`delete from code_attempts where project_id = ${id} and kind = ${kind}`;
}

// 강사용/학교용 링크 주소로 프로젝트 찾기. 없으면 null
export async function getProjectByToken(kind: "teacher" | "school", token: string): Promise<Project | null> {
  if (!/^[A-Za-z0-9_-]{20,64}$/.test(token)) return null;
  const column = kind === "teacher" ? "teacher_token" : "school_token";
  const rows = await db().unsafe<Row[]>(`select ${COLUMNS} from projects where ${column} = $1`, [token]);
  return rows[0] ? toProject(rows[0]) : null;
}

// 대표 홈 위쪽에 보여 줄 드라이브 연결 상태
export async function getDriveStatus(): Promise<{ connected: boolean; email?: string }> {
  const [row] = await db()<{ email: string; root_folder_id: string | null }[]>`
    select email, root_folder_id from drive_connection where id = 1`;
  return row?.root_folder_id ? { connected: true, email: row.email } : { connected: false };
}
