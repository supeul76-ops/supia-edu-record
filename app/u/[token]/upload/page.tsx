import { Suspense } from "react";
import { listUploadLogs } from "@/lib/uploads";
import { uploadSummary } from "@/lib/rules";
import { FileList, LinkGate, LinkLoading } from "../../../_components/link-pages";
import { Card } from "../../../_components/ui";
import { UploadPanel } from "./upload-panel";

export const metadata = { title: "자료 올리기" };

// 강사 업로드 화면: 입장 코드를 맞힌 사람만 들어온다 (PLAN 작업 6)
export default function TeacherUploadPage({ params }: PageProps<"/u/[token]/upload">) {
  return (
    <Suspense fallback={<LinkLoading />}>
      {params.then(({ token }) => (
        <LinkGate kind="teacher" token={token}>
          {(project) => (
            <>
              <Card className="flex flex-col gap-4">
                <div>
                  <h1 className="text-xl font-bold">수업 사진·동영상 올리기</h1>
                  <p className="mt-1 text-sm text-muted">
                    한 번에 최대 30개 · 사진 1장 30MB · 동영상 1개 300MB까지 (고화질은 1분 안팎)
                    <br />
                    jpg·png·heic·mp4·mov만 올릴 수 있고, 이미 올라온 똑같은 파일은 건너뜁니다.
                  </p>
                </div>
                <UploadPanel token={token} />
              </Card>
              <Suspense fallback={<Card className="text-muted">불러오는 중…</Card>}>
                <UploadHistory projectId={project.id} />
                <FileList kind="teacher" token={token} projectId={project.id} />
              </Suspense>
            </>
          )}
        </LinkGate>
      ))}
    </Suspense>
  );
}

// 업로드 기록: 일시와 개수만 (PRD must 1 규칙 9)
async function UploadHistory({ projectId }: { projectId: string }) {
  const logs = await listUploadLogs(projectId);
  return (
    <Card>
      <h2 className="mb-3 font-semibold">업로드 기록</h2>
      {logs.length === 0 ? (
        <p className="text-sm text-muted">아직 올라온 자료가 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-2 text-sm">
          {logs.map((log, i) => (
            <li key={i} className="rounded bg-background px-3 py-2">
              {log.at} · {uploadSummary(log.photos, log.videos)}
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
