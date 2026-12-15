// 규칙 계산 테스트 (Node.js에 들어 있는 테스트 기능 사용, 따로 설치한 것 없음)
// 실행: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  buildGuideText,
  buildProjectName,
  computeDeleteDate,
  generateCode,
  isWeakCode,
  todayInKorea,
  validateProjectInput,
  refreshCodesForDate,
  afterWrongCode,
  isLocked,
  lockMinutesLeft,
  isExpired,
  type AttemptState,
  checkFile,
  checkFileCount,
  fileStamp,
  buildFileName,
  storedExtension,
  uploadSummary,
} from "../lib/rules.ts";

test("프로젝트 이름: 반 또는 회차가 있으면 넣고, 없으면 뺀다", () => {
  const base = { classDate: "2026-12-15", school: "천안○○초", grade: "4학년", program: "숲해설" };
  assert.equal(buildProjectName({ ...base, section: "1반" }), "20261215_천안○○초_4학년_1반_숲해설");
  assert.equal(buildProjectName({ ...base, section: "  " }), "20261215_천안○○초_4학년_숲해설");
});

test("프로젝트 이름: 폴더 이름에 못 쓰는 글자와 밑줄은 '-'로 바꾼다", () => {
  const name = buildProjectName({
    classDate: "2026-12-15",
    school: "천안/○○초",
    grade: "4_학년",
    section: "",
    program: "숲:해설",
  });
  assert.equal(name, "20261215_천안-○○초_4-학년_숲-해설");
});

test("입력 검사: 빈 칸과 잘못된 날짜를 알려 준다", () => {
  const errors = validateProjectInput({ classDate: "2026-02-30", school: "", grade: "4학년", section: "", program: "" });
  assert.ok(errors.classDate);
  assert.ok(errors.school);
  assert.ok(errors.program);
  assert.equal(errors.grade, undefined);
});

test("삭제일: 수업일과 생성일 중 늦은 날 + 7일 (PRD 4번 예시)", () => {
  assert.equal(computeDeleteDate("2026-12-15", "2026-12-10"), "2026-12-22"); // 미리 만든 폴더
  assert.equal(computeDeleteDate("2026-12-15", "2026-12-18"), "2026-12-25"); // 수업 뒤에 만든 폴더
  assert.equal(computeDeleteDate("2026-12-28", "2026-12-28"), "2027-01-04"); // 해 넘김
});

test("한국 시간 오늘: 한국 자정이 넘으면 다음 날", () => {
  assert.equal(todayInKorea(new Date("2026-12-15T14:59:00Z")), "2026-12-15"); // 한국 23:59
  assert.equal(todayInKorea(new Date("2026-12-15T15:00:00Z")), "2026-12-16"); // 한국 00:00
});

test("쉬운 코드 거르기: 같은 숫자, 연속 숫자, 수업 일자", () => {
  for (const c of ["0000", "7777", "1234", "6789", "4321", "1215"]) {
    assert.equal(isWeakCode(c, "2026-12-15"), true, c);
  }
  for (const c of ["4827", "7391", "1216"]) {
    assert.equal(isWeakCode(c, "2026-12-15"), false, c);
  }
});

test("코드 만들기: 쉬운 코드와 피할 코드를 건너뛴다", () => {
  const seq = [0, 1234, 1215, 4827, 4827, 7391];
  let i = 0;
  const fakeRandom = () => seq[i++];
  const teacher = generateCode("2026-12-15", fakeRandom);
  const school = generateCode("2026-12-15", fakeRandom, [teacher]);
  assert.equal(teacher, "4827");
  assert.equal(school, "7391");
});

test("안내 문구: 학교·학년·반·프로그램, 링크, 코드가 들어간다", () => {
  const text = buildGuideText(
    "teacher",
    { school: "천안○○초", grade: "4학년", section: "", program: "숲해설" },
    "https://example.com/u/abc",
    "4827",
  );
  assert.equal(text, "천안○○초 4학년 숲해설 사진 올리기: https://example.com/u/abc / 입장 코드 4827");
});

test("수업일 수정: 새 수업일과 같아진 코드만 새로 만든다", () => {
  const seq = [1220, 5555, 3071]; // 1220은 새 수업일(12/20), 5555는 같은 숫자 반복이라 건너뛴다
  let i = 0;
  const pick = () => seq[i++ % seq.length];
  const result = refreshCodesForDate("2026-12-20", { teacherCode: "1220", schoolCode: "4827" }, pick);
  assert.equal(result.teacherCode, "3071");
  assert.equal(result.schoolCode, "4827"); // 문제없는 코드는 그대로
});

test("입장 코드 잠금: 5번 연속 틀리면 10분 막히고, 10분 뒤 다시 센다", () => {
  const t0 = Date.UTC(2026, 11, 15, 5, 0, 0);
  let s: AttemptState = { failCount: 0, lockedUntil: null };
  for (let i = 1; i <= 4; i++) {
    s = afterWrongCode(s, t0);
    assert.equal(isLocked(s, t0), false, `${i}번째까지는 안 막힌다`);
  }
  s = afterWrongCode(s, t0);
  assert.equal(isLocked(s, t0), true, "5번째에 막힌다");
  assert.equal(lockMinutesLeft(s, t0), 10);
  assert.equal(isLocked(s, t0 + 9 * 60000 + 59000), true, "9분 59초 뒤에도 막혀 있다");
  assert.equal(isLocked(s, t0 + 10 * 60000), false, "10분 뒤 풀린다");
  s = afterWrongCode(s, t0 + 11 * 60000);
  assert.deepEqual(s, { failCount: 1, lockedUntil: null }, "풀린 뒤 틀리면 1번째부터 다시 센다");
});

test("만료: 삭제일 당일까지는 열리고, 다음 날부터 닫힌다", () => {
  assert.equal(isExpired("2026-12-22", "2026-12-22"), false);
  assert.equal(isExpired("2026-12-22", "2026-12-23"), true);
});

test("파일 검사: 형식 6가지만, 사진 30MB·동영상 300MB까지", () => {
  const MB = 1024 * 1024;
  assert.equal(checkFile("a.JPG", 5 * MB).ok, true);
  assert.equal(checkFile("a.heic", 5 * MB).ok, true);
  assert.equal(checkFile("a.mov", 299 * MB).ok, true);
  assert.equal(checkFile("a.gif", 1 * MB).ok, false);
  assert.equal(checkFile("문서.pdf", 1 * MB).ok, false);
  assert.equal(checkFile("a.jpg", 30 * MB).ok, true);
  assert.equal(checkFile("a.jpg", 30 * MB + 1).ok, false);
  assert.equal(checkFile("a.mp4", 300 * MB + 1).ok, false);
});

test("파일명: 한국 시간 YYYYMMDD_HHMMSS_순번2자리, jpeg·heic는 jpg로", () => {
  const stamp = fileStamp(new Date("2026-12-15T05:32:05Z")); // 한국 14:32:05
  assert.equal(stamp, "20261215_143205");
  assert.equal(buildFileName(stamp, 1, storedExtension("jpeg")), "20261215_143205_01.jpg");
  assert.equal(buildFileName(stamp, 12, storedExtension("heic")), "20261215_143205_12.jpg");
  assert.equal(buildFileName(stamp, 3, storedExtension("mov")), "20261215_143205_03.mov");
  assert.equal(fileStamp(new Date("2026-12-31T15:00:00Z")), "20270101_000000", "한국 자정이 지나면 다음 날");
});

test("업로드 기록 문구", () => {
  assert.equal(uploadSummary(12, 1), "사진 12장 · 동영상 1개");
  assert.equal(uploadSummary(4, 0), "사진 4장");
  assert.equal(uploadSummary(0, 2), "동영상 2개");
});

test("개수 검사: 한 번에 30개까지, 넘으면 고른 개수와 함께 안내", () => {
  assert.equal(checkFileCount(1), null);
  assert.equal(checkFileCount(30), null);
  assert.match(checkFileCount(31) ?? "", /최대 30개.*31개를 고르셨어요/);
});

test("매일 정리 시각: vercel.json 일정이 한국 시간 0시다", async () => {
  const { readFile } = await import("node:fs/promises");
  const config = JSON.parse(await readFile(new URL("../vercel.json", import.meta.url), "utf8"));
  const cron = config.crons.find((c: { path: string }) => c.path === "/api/cron/cleanup");
  const [minute, hourUtc] = cron.schedule.split(" ").map(Number);
  assert.equal(minute, 0);
  assert.equal((hourUtc + 9) % 24, 0); // Vercel 일정은 세계 표준시(UTC) 기준 → +9시간이 한국 시간
});