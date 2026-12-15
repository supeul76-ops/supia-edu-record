import { Suspense } from "react";
import { FileList, LinkGate, LinkLoading, koreanDate } from "../../../_components/link-pages";
import { Card } from "../../../_components/ui";

export const metadata = { title: "자료 내려받기" };

// 학교 담당자 내려받기 화면 (PLAN 작업 8). 입장 코드를 맞힌 사람만 들어온다.
// 올리기 버튼은 두지 않고, 서버에도 학교용 올리기 통로가 없다 (PRD must 1 규칙 10).
export default function SchoolFilesPage({ params }: PageProps<"/d/[token]/files">) {
  return (
    <Suspense fallback={<LinkLoading />}>
      {params.then(({ token }) => (
        <LinkGate kind="school" token={token}>
          {(project) => (
            <>
              <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand">
                <b>{koreanDate(project.deleteDate)} 23:59까지</b> 내려받을 수 있습니다. 횟수 제한은 없습니다.
              </div>
              <Suspense fallback={<Card className="text-muted">불러오는 중…</Card>}>
                <FileList kind="school" token={token} projectId={project.id} />
              </Suspense>
            </>
          )}
        </LinkGate>
      ))}
    </Suspense>
  );
}
