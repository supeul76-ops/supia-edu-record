import { Suspense } from "react";
import { listStoredFiles, listUploadLogs } from "@/lib/uploads";
import { uploadSummary } from "@/lib/rules";
import { LinkGate, LinkLoading } from "../../../_components/link-pages";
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
                <FileList projectId={project.id} token={token} />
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

// 올라온 자료 목록과 [내려받기] (강사도 내려받을 수 있다)
async function FileList({ projectId, token }: { projectId: string; token: string }) {
  const files = await listStoredFiles(projectId);
  return (
    <Card>
      <h2 className="mb-3 font-semibold">
        올라온 자료 {files.length > 0 && <span className="text-muted">({files.length}개)</span>}
      </h2>
      {files.length === 0 ? (
        <p className="text-sm text-muted">아직 올라온 자료가 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm">
              <span className="truncate font-mono">{f.fileName}</span>
              <span className="flex shrink-0 items-center gap-2">
                <span className="text-xs text-muted">{(f.sizeBytes / 1024 / 1024).toFixed(1)}MB</span>
                {/* 누르면 서버가 입장을 확인하고 5분짜리 임시 주소로 보낸다 */}
                <a
                  href={`/u/${token}/download/${f.id}`}
                  className="rounded-md border border-line bg-surface px-3 py-1 text-xs hover:bg-background"
                >
                  내려받기
                </a>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
