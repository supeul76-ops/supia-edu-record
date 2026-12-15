import { DownloadList, LinkShell } from "../../../_components/link-pages";

export const metadata = { title: "자료 내려받기" };

// 학교 담당자 내려받기 화면 (화면 틀). 올리기 버튼은 두지 않는다 (PRD must 1 규칙 10).
export default function SchoolFilesPage() {
  return (
    <LinkShell who="학교 담당자용">
      <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand">
        <b>2026년 12월 22일 23:59까지</b> 내려받을 수 있습니다. 횟수 제한은 없습니다.
      </div>
      <DownloadList step={8} />
    </LinkShell>
  );
}
