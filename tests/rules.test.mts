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
