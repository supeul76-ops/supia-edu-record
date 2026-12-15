-- 숲이야 교육활동 기록: 매일 자동 정리 (작업 10)
-- 삭제일이 지난 프로젝트의 앱 창고를 비운 시각. 드라이브에 복사되지 않은 파일이 남아 있으면 비워 둔다.
alter table public.projects add column if not exists cleaned_at timestamptz;

-- 창고에서 정리한 파일은 status = 'expired'로 남긴다 (대표가 지운 'deleted'와 구분)
alter table public.files drop constraint if exists files_status_check;
alter table public.files add constraint files_status_check
  check (status in ('pending', 'stored', 'deleted', 'expired'));
