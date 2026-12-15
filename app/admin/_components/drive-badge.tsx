import type { DriveCounts } from "@/lib/drive-copy";

// 프로젝트마다 "앱 n / 드라이브 n"과 실패 건수 (PRD must 2 규칙 4·5)
// 삭제일이 지난 프로젝트는 "보관 기간 끝"과 창고 정리 여부를 함께 보여 준다 (PLAN 작업 10)
export function DriveBadge({ counts, expired = false }: { counts?: DriveCounts; expired?: boolean }) {
  const c = counts ?? { app: 0, drive: 0, failed: 0 };
  const done = !expired && c.app > 0 && c.app === c.drive;
  return (
    <span className="flex shrink-0 flex-wrap items-center gap-2">
      <span
        className={`rounded-full px-3 py-1 text-sm ${done ? "bg-brand-soft text-brand" : "bg-background text-muted"}`}
        title="앱 창고에 있는 파일 수 / 구글 드라이브에 저장된 파일 수"
      >
        앱 {c.app} / 드라이브 {c.drive}
      </span>
      {c.failed > 0 && <span className="rounded-full bg-warn-soft px-3 py-1 text-sm text-warn">실패 {c.failed}</span>}
      {expired ? (
        <span className={`text-xs ${c.app > 0 ? "text-warn" : "text-muted"}`}>
          {c.app > 0 ? "보관 기간 끝 · 드라이브에 없는 파일이라 창고에 남김" : "보관 기간 끝 · 앱 창고 비움"}
        </span>
      ) : (
        c.app > c.drive + c.failed && <span className="text-xs text-muted">복사 중…</span>
      )}
    </span>
  );
}
