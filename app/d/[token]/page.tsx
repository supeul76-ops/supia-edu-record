import { Suspense } from "react";
import { LinkEntry, LinkLoading } from "../../_components/link-pages";

export const metadata = { title: "학교 담당자 입장" };

// 학교용 링크로 들어오면 처음 보는 화면: 입장 코드 입력 (주소의 링크 번호를 읽어야 해서 따로 기다린다)
export default function SchoolEntryPage({ params }: PageProps<"/d/[token]">) {
  return (
    <Suspense fallback={<LinkLoading />}>
      {params.then(({ token }) => (
        <LinkEntry kind="school" token={token} />
      ))}
    </Suspense>
  );
}
