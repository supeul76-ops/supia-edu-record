-- 숲이야 교육활동 기록: 첫 장부 표 (작업 2~4)
-- 모든 표는 접근 규칙(RLS)을 켜고 허용 규칙을 하나도 두지 않는다.
-- → 휴대폰 화면(공개용 키)은 아무것도 읽거나 쓸 수 없고, 앱의 서버만 다룬다.

-- 대표 구글 드라이브 연결 정보 (한 줄만 존재)
create table if not exists public.drive_connection (
  id smallint primary key default 1 check (id = 1),
  email text not null,                 -- 연결한 대표 구글 이메일
  refresh_token_enc text not null,     -- 드라이브 접근 열쇠 (암호화해서 저장)
  root_folder_id text,                 -- '숲이야 교육활동 기록' 폴더 번호
  updated_at timestamptz not null default now()
);
alter table public.drive_connection enable row level security;

-- 프로젝트 (프로그램 일정 하나 = 프로젝트 하나)
create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  class_date date not null,            -- 수업일
  school text not null,                -- 학교명
  grade text not null,                 -- 학년
  section text,                        -- 반 또는 회차 (선택)
  program text not null,               -- 프로그램명
  name text not null,                  -- 일자_학교명_학년_(반)_프로그램명
  teacher_token text not null unique,  -- 강사용 링크 주소 (긴 무작위 문자)
  school_token text not null unique,   -- 학교용 링크 주소 (긴 무작위 문자)
  teacher_code char(4) not null,       -- 강사용 입장 코드
  school_code char(4) not null,        -- 학교용 입장 코드
  delete_date date not null,           -- 삭제일 (이날 23:59까지 이용)
  first_upload_at timestamptz,         -- 첫 자료가 올라온 시각 (이후 정보 수정 잠금)
  created_at timestamptz not null default now(),
  check (teacher_code <> school_code)
);
alter table public.projects enable row level security;

create index if not exists projects_class_date_idx on public.projects (class_date desc);
