-- 숲이야 교육활동 기록: 입장 코드 틀린 횟수와 잠금 (작업 5)
-- 링크(강사용/학교용)마다 한 줄. 올린 사람·기기 정보는 적지 않는다.
-- 5번 연속 틀리면 10분 동안 막는다 (PRD 5번 must 1 규칙 4). 맞히면 줄을 지운다.

create table if not exists public.code_attempts (
  project_id uuid not null references public.projects (id) on delete cascade,
  kind text not null check (kind in ('teacher', 'school')),  -- 강사용 / 학교용
  fail_count int not null default 0,                         -- 연속으로 틀린 횟수
  locked_until timestamptz,                                  -- 이 시각까지 입장 막힘
  primary key (project_id, kind)
);
alter table public.code_attempts enable row level security;
