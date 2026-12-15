/*
 * 숲이야 교육활동 기록 — 규칙 계산 모음 (PRD 4·5번)
 * 화면·서버 어디서든 쓸 수 있도록 다른 파일을 불러오지 않는 순수 계산만 둔다.
 * (테스트: tests/rules.test.ts)
 */

export type ProjectInput = {
  classDate: string; // 수업일 'YYYY-MM-DD'
  school: string;
  grade: string;
  section: string; // 반 또는 회차 (비어 있어도 됨)
  program: string;
};

// 입력 칸마다 허용하는 최대 글자 수
export const MAX_LENGTH = { school: 30, grade: 10, section: 10, program: 30 } as const;

// 날짜 글자가 'YYYY-MM-DD' 형식이고 실제로 있는 날짜인지 확인
export function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

// 폴더·파일 이름에 쓸 수 없는 글자(/ \ : * ? " < > |)와 밑줄을 '-'로 바꾸고 앞뒤 빈칸을 지운다.
// 밑줄(_)은 이름의 칸 구분에 쓰므로 입력 안에서는 쓰지 않는다.
export function cleanPart(value: string): string {
  return value
    .replace(/[\/\\:*?"<>|_]/g, "-")
    .replace(/\s+/g, " ")
    .trim();
}

// 프로젝트 이름: 일자_학교명_학년_(반 또는 회차)_프로그램명  예) 20261215_천안○○초_4학년_1반_숲해설
export function buildProjectName(input: ProjectInput): string {
  const parts = [
    input.classDate.replaceAll("-", ""),
    cleanPart(input.school),
    cleanPart(input.grade),
    cleanPart(input.section),
    cleanPart(input.program),
  ].filter((p) => p.length > 0);
  return parts.join("_");
}

// 입력값 검사. 문제가 있으면 칸 이름별 한국어 안내를 돌려준다.
export function validateProjectInput(input: ProjectInput): Partial<Record<keyof ProjectInput, string>> {
  const errors: Partial<Record<keyof ProjectInput, string>> = {};
  if (!isValidDate(input.classDate)) errors.classDate = "수업일을 골라 주세요.";
  const required: Array<["school" | "grade" | "program", string]> = [
    ["school", "학교명"],
    ["grade", "학년"],
    ["program", "프로그램명"],
  ];
  for (const [key, label] of required) {
    const v = cleanPart(input[key]);
    if (!v) errors[key] = `${label}을(를) 적어 주세요.`;
    else if (v.length > MAX_LENGTH[key]) errors[key] = `${label}은(는) ${MAX_LENGTH[key]}자까지 적을 수 있어요.`;
  }
  if (cleanPart(input.section).length > MAX_LENGTH.section) {
    errors.section = `반 또는 회차는 ${MAX_LENGTH.section}자까지 적을 수 있어요.`;
  }
  return errors;
}

// 한국 시간 기준 오늘 날짜 'YYYY-MM-DD'
export function todayInKorea(now: Date = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

// 날짜에 일수를 더한다
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

// 삭제일 = 수업일과 폴더 생성일 중 늦은 날 + 7일 (PRD 4번). 이날 23:59까지 이용할 수 있다.
export function computeDeleteDate(classDate: string, createdDate: string): string {
  const later = classDate > createdDate ? classDate : createdDate;
  return addDays(later, 7);
}

// 쓰면 안 되는 쉬운 입장 코드인지 확인 (PRD must 1 규칙 2)
// - 같은 숫자 반복(0000), 1씩 늘거나 주는 연속 숫자(1234, 4321), 수업 일자(1215)
export function isWeakCode(code: string, classDate: string): boolean {
  if (!/^\d{4}$/.test(code)) return true;
  const d = code.split("").map(Number);
  if (d.every((x) => x === d[0])) return true;
  const up = d.every((x, i) => i === 0 || x === d[i - 1] + 1);
  const down = d.every((x, i) => i === 0 || x === d[i - 1] - 1);
  if (up || down) return true;
  if (isValidDate(classDate) && code === classDate.slice(5).replace("-", "")) return true;
  return false;
}

// 입장 코드 만들기. randomInt(최대값)는 0 이상 최대값 미만의 무작위 정수를 돌려주는 함수.
// avoid에 준 코드(예: 다른 쪽 링크의 코드)와는 겹치지 않게 만든다.
export function generateCode(
  classDate: string,
  randomInt: (max: number) => number,
  avoid: string[] = [],
): string {
  for (let i = 0; i < 1000; i++) {
    const code = String(randomInt(10000)).padStart(4, "0");
    if (!isWeakCode(code, classDate) && !avoid.includes(code)) return code;
  }
  throw new Error("입장 코드를 만들지 못했습니다.");
}

// 수업일을 고친 뒤 코드 점검: 새 수업일 기준으로 쉬운 코드가 된 것만 새로 만든다.
// 문제없는 코드는 그대로 둬서, 이미 보낸 안내 문구가 괜히 바뀌지 않게 한다.
export function refreshCodesForDate(
  classDate: string,
  codes: { teacherCode: string; schoolCode: string },
  randomInt: (max: number) => number,
): { teacherCode: string; schoolCode: string } {
  let { teacherCode, schoolCode } = codes;
  if (isWeakCode(teacherCode, classDate)) {
    teacherCode = generateCode(classDate, randomInt, [schoolCode, teacherCode]);
  }
  if (isWeakCode(schoolCode, classDate)) {
    schoolCode = generateCode(classDate, randomInt, [teacherCode, schoolCode]);
  }
  return { teacherCode, schoolCode };
}

// 링크와 함께 붙여 보낼 안내 문구 (PRD must 1 규칙 5)
export function buildGuideText(
  kind: "teacher" | "school",
  input: Pick<ProjectInput, "school" | "grade" | "section" | "program">,
  url: string,
  code: string,
): string {
  const title = [input.school, input.grade, input.section, input.program]
    .map((p) => p.trim())
    .filter(Boolean)
    .join(" ");
  const action = kind === "teacher" ? "사진 올리기" : "사진 내려받기";
  return `${title} ${action}: ${url} / 입장 코드 ${code}`;
}

// ── 입장 코드 잠금 (PRD 5번 must 1 규칙 4: 5회 연속 틀리면 10분 동안 막는다) ──
export const CODE_MAX_FAILS = 5;
export const CODE_LOCK_MINUTES = 10;

// 링크 하나의 틀린 기록. 시각은 밀리초 숫자
export type AttemptState = { failCount: number; lockedUntil: number | null };

// 지금 막혀 있는지
export function isLocked(state: AttemptState, now: number): boolean {
  return state.lockedUntil !== null && now < state.lockedUntil;
}

// 막힌 시간이 몇 분 남았는지 (올림)
export function lockMinutesLeft(state: AttemptState, now: number): number {
  if (!isLocked(state, now)) return 0;
  return Math.ceil((state.lockedUntil! - now) / 60000);
}

// 틀렸을 때 다음 기록. 잠금이 풀린 뒤에는 처음부터 다시 센다.
export function afterWrongCode(state: AttemptState, now: number): AttemptState {
  const lockOver = state.lockedUntil !== null && now >= state.lockedUntil;
  const failCount = (lockOver ? 0 : state.failCount) + 1;
  if (failCount >= CODE_MAX_FAILS) {
    return { failCount, lockedUntil: now + CODE_LOCK_MINUTES * 60000 };
  }
  return { failCount, lockedUntil: null };
}

// 삭제일(이날 23:59까지 이용)이 지났는지. 날짜는 'YYYY-MM-DD'
export function isExpired(deleteDate: string, todayKorea: string): boolean {
  return todayKorea > deleteDate;
}

// ── 업로드 규칙 (PRD 5번 must 1 규칙 6·7·8) ──
export const MAX_FILES_PER_UPLOAD = 30;

// 한 번에 고른 개수 검사: 넘으면 한국어 안내, 괜찮으면 null (휴대폰 화면과 서버가 함께 씀)
export function checkFileCount(count: number): string | null {
  if (count <= MAX_FILES_PER_UPLOAD) return null;
  return `한 번에 최대 ${MAX_FILES_PER_UPLOAD}개까지 올릴 수 있습니다. ${count}개를 고르셨어요. 나눠서 올려 주세요.`;
}
const MB = 1024 * 1024;
export const MAX_PHOTO_BYTES = 30 * MB;
export const MAX_VIDEO_BYTES = 300 * MB;

export type Media = "photo" | "video";

// 허용 형식 6가지. heic는 휴대폰에서 jpg로 바꾼 뒤 올린다.
const ALLOWED: Record<string, Media> = { jpg: "photo", jpeg: "photo", png: "photo", heic: "photo", mp4: "video", mov: "video" };

// 창고에 저장할 때의 확장자와 형식 (jpeg·heic → jpg로 통일)
export const STORED_TYPES: Record<string, { media: Media; contentType: string }> = {
  jpg: { media: "photo", contentType: "image/jpeg" },
  png: { media: "photo", contentType: "image/png" },
  mp4: { media: "video", contentType: "video/mp4" },
  mov: { media: "video", contentType: "video/quicktime" },
};

export function extensionOf(fileName: string): string {
  const dot = fileName.lastIndexOf(".");
  return dot < 0 ? "" : fileName.slice(dot + 1).toLowerCase();
}

export function storedExtension(ext: string): string {
  return ext === "jpeg" || ext === "heic" ? "jpg" : ext;
}

export const sizeLimit = (media: Media) => (media === "photo" ? MAX_PHOTO_BYTES : MAX_VIDEO_BYTES);

// 파일 하나 검사. 안 되면 이유를 쉬운 말로 돌려준다.
export function checkFile(fileName: string, sizeBytes: number): { ok: true; media: Media; ext: string } | { ok: false; reason: string } {
  const ext = extensionOf(fileName);
  const media = ALLOWED[ext];
  if (!media) return { ok: false, reason: "올릴 수 없는 형식입니다 (jpg·jpeg·png·heic·mp4·mov만 가능)" };
  if (sizeBytes <= 0) return { ok: false, reason: "빈 파일입니다" };
  if (sizeBytes > sizeLimit(media)) {
    return { ok: false, reason: media === "photo" ? "사진은 1장당 30MB까지입니다" : "동영상은 1개당 300MB까지입니다 (고화질은 1분 안팎)" };
  }
  return { ok: true, media, ext };
}

// 파일명: 한국 시간 YYYYMMDD_HHMMSS_순번2자리.확장자 (예: 20261215_143205_01.jpg)
export function fileStamp(now: Date): string {
  const k = new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString(); // 2026-12-15T14:32:05.000Z 모양
  return `${k.slice(0, 10).replaceAll("-", "")}_${k.slice(11, 19).replaceAll(":", "")}`;
}

export function buildFileName(stamp: string, seq: number, ext: string): string {
  return `${stamp}_${String(seq).padStart(2, "0")}.${ext}`;
}

// 업로드 기록 문구: '사진 12장 · 동영상 1개' (없는 쪽은 뺀다)
export function uploadSummary(photos: number, videos: number): string {
  const parts = [];
  if (photos > 0) parts.push(`사진 ${photos}장`);
  if (videos > 0) parts.push(`동영상 ${videos}개`);
  return parts.join(" · ");
}
