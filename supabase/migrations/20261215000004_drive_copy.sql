-- 숲이야 교육활동 기록: 구글 드라이브 자동 복사 (작업 7)
-- 드라이브 파일은 어떤 경우에도 지우거나 덮어쓰지 않는다 (PRD 5번 must 2 규칙 7).

-- 파일마다 드라이브 복사 상태
alter table public.files
  add column if not exists drive_file_id text,          -- 드라이브에 저장된 파일 번호 (있으면 복사 끝)
  add column if not exists drive_copied_at timestamptz,
  add column if not exists drive_attempts int not null default 0,  -- 복사 시도 횟수 (3번 넘게 실패하면 '실패'로 표시)
  add column if not exists drive_claimed_at timestamptz,  -- 지금 복사 중 표시 (두 곳에서 동시에 복사하지 않게)
  add column if not exists drive_error text;              -- 마지막 실패 이유 (쉬운 말)

-- 프로젝트 폴더 번호 (숲이야 교육활동 기록/연도/프로젝트명)
alter table public.projects add column if not exists drive_folder_id text;

-- 연도 폴더 번호 (수업일 기준 연도)
create table if not exists public.drive_year_folders (
  year text primary key,
  folder_id text not null
);
alter table public.drive_year_folders enable row level security;

-- 드라이브 연결 끊김 표시
alter table public.drive_connection
  add column if not exists broken_at timestamptz,
  add column if not exists last_error text;
