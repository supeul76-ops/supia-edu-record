-- 숲이야 교육활동 기록: 업로드 기록과 파일 장부 (작업 6)
-- 업로드 기록은 일시와 개수만 남긴다. 올린 사람의 이름·기기 정보는 적지 않는다 (PRD 5번 must 1 규칙 9).
-- 모든 표는 접근 규칙(RLS)을 켜고 허용 규칙을 두지 않는다 (서버만 다룬다).

-- 업로드 한 번 = 한 줄 (일시만. 개수는 아래 files에서 센다)
create table if not exists public.uploads (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.uploads enable row level security;
create index if not exists uploads_project_idx on public.uploads (project_id, created_at desc);

-- 파일 하나 = 한 줄
create table if not exists public.files (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects (id) on delete cascade,
  upload_id uuid not null references public.uploads (id) on delete cascade,
  file_name text not null,                 -- YYYYMMDD_HHMMSS_NN.확장자 (한국 시간)
  pathname text not null unique,           -- 창고 안 위치: 프로젝트번호/파일이름
  media text not null check (media in ('photo', 'video')),
  size_bytes bigint not null,
  fingerprint text not null,               -- 똑같은 파일을 알아보는 지문
  status text not null default 'pending'   -- pending: 올리는 중 / stored: 창고에 있음 / deleted: 지움
    check (status in ('pending', 'stored', 'deleted')),
  created_at timestamptz not null default now(),
  stored_at timestamptz,
  unique (project_id, file_name)
);
alter table public.files enable row level security;
create index if not exists files_project_idx on public.files (project_id, status);
-- 같은 프로젝트에 똑같은 파일이 두 번 저장되지 않게 막는다 (PLAN B3)
create unique index if not exists files_same_file_once on public.files (project_id, fingerprint) where status = 'stored';
