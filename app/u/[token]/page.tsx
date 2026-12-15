import { CodeEntry, LinkShell } from "../../_components/link-pages";

export const metadata = { title: "강사 입장" };

// 강사용 링크로 들어오면 처음 보는 화면: 입장 코드 입력
export default function TeacherEntryPage() {
  return (
    <LinkShell who="강사용">
      <CodeEntry nextHref="/u/sample/upload" />
    </LinkShell>
  );
}
