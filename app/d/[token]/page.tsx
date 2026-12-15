import { CodeEntry, LinkShell } from "../../_components/link-pages";

export const metadata = { title: "학교 담당자 입장" };

// 학교용 링크로 들어오면 처음 보는 화면: 입장 코드 입력
export default function SchoolEntryPage() {
  return (
    <LinkShell who="학교 담당자용">
      <CodeEntry nextHref="/d/sample/files" />
    </LinkShell>
  );
}
