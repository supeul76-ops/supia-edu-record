import { Suspense } from "react";
import { DownloadList, LinkGate, LinkLoading } from "../../../_components/link-pages";
import { Card, DisabledButton, Pending } from "../../../_components/ui";

export const metadata = { title: "자료 올리기" };

// 강사 업로드 화면. 입장 코드를 맞힌 사람만 들어온다. 실제 올리기는 작업 6에서 연결한다 (지금은 화면 틀).
export default function TeacherUploadPage({ params }: PageProps<"/u/[token]/upload">) {
  return (
    <Suspense fallback={<LinkLoading />}>
      {params.then(({ token }) => (
        <LinkGate kind="teacher" token={token} preview>
          {() => (
    <>
      <Card className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl font-bold">수업 사진·동영상 올리기</h1>
          <p className="mt-1 text-sm text-muted">
            한 번에 최대 30개 · 사진 1장 30MB · 동영상 1개 300MB까지 (고화질은 1분 안팎)
          </p>
        </div>
        <DisabledButton wide>사진·동영상 고르기</DisabledButton>

        {/* 진행 막대 자리 */}
        <div>
          <div className="mb-1 flex justify-between text-xs text-muted">
            <span>올리는 중 (예시)</span>
            <span>7 / 11</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-background">
            <div className="h-full w-[64%] rounded-full bg-brand" />
          </div>
        </div>

        {/* 결과 요약 자리 */}
        <ul className="grid grid-cols-3 gap-2 text-center text-sm">
          <li className="rounded-lg bg-brand-soft py-2 text-brand">
            올림<br />
            <b>10</b>
          </li>
          <li className="rounded-lg bg-background py-2 text-muted">
            제외(중복)<br />
            <b>1</b>
          </li>
          <li className="rounded-lg bg-warn-soft py-2 text-warn">
            실패<br />
            <b>0</b>
          </li>
        </ul>
        <p className="text-xs text-muted">
          실패하면 [실패한 것만 다시 올리기] 버튼이 나타납니다.
          <Pending step={6} />
        </p>
      </Card>

      <Card>
        <h2 className="mb-3 font-semibold">업로드 기록</h2>
        <ul className="flex flex-col gap-2 text-sm">
          <li className="rounded bg-background px-3 py-2">2026-12-15 14:32 · 사진 10장 · 동영상 1개</li>
          <li className="rounded bg-background px-3 py-2">2026-12-15 15:05 · 사진 4장</li>
        </ul>
      </Card>

      <DownloadList step={6} />
    </>
          )}
        </LinkGate>
      ))}
    </Suspense>
  );
}
