import type { DriveCounts } from "@/lib/drive-copy";

// 프로젝트마다 "앱 n / 드라이브 n"과 실패 건수 (PRD must 2 규칙 4·5)
export function DriveBadge({ counts }: { counts?: DriveCounts }) {
  const c = counts ?? { app: 0, drive: 0, failed: 0 };
  const done = c.app > 0 && c.app === c.drive;
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-2">
      <span
        className={`rounded-full px-3 py-1 text-sm ${done ? "bg-brand-soft text-brand" : "bg-background text-muted"}`}
        title="앱 창고에 있는 파일 수 / 구글 드라이브에 저장된 파일 수"
      >
        앱 {c.app} / 드라이브 {c.drive}
      </span>
      {c.failed > 0 && <span className="rounded-full bg-warn-soft px-3 py-1 text-sm text-warn">실패 {c.failed}</span>}
      {c.app > c.drive + c.failed && <span className="text-xs text-muted">복사 중…</span>}
    </span>
  );
}
