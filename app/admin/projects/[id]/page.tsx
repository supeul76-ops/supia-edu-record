import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getProject } from "@/lib/projects";
import { isExpired, todayInKorea, uploadSummary } from "@/lib/rules";
import { listAdminFiles, listUploadLogs } from "@/lib/uploads";
import { driveCounts } from "@/lib/drive-copy";
import { DriveBadge } from "../../_components/drive-badge";
import { Card, SecondaryLink } from "../../../_components/ui";
import { AdminFileList } from "../../_components/admin-file-list";
import { LinkBox } from "../../_components/link-box";
import { deleteFileAction, reissueCodeAction } from "../../actions";

export const metadata = { title: "프로젝트 상세" };

// 프로젝트 상세: 주소의 프로젝트 번호를 읽어야 해서 내용은 따로 기다린다
export default function ProjectDetailPage({ params }: PageProps<"/admin/projects/[id]">) {
  return (
    <Suspense fallback={<Card className="text-muted">프로젝트를 불러오는 중…</Card>}>
      {params.then(({ id }) => (
        <Detail id={id} />
      ))}
    </Suspense>
  );
}

async function Detail({ id }: { id: string }) {
  await requireAdmin();
  const p = await getProject(id);
  if (!p) notFound();
  const [logs, counts, files] = await Promise.all([listUploadLogs(p.id), driveCounts(), listAdminFiles(p.id)]);
  const parts = { school: p.school, grade: p.grade, section: p.section, program: p.program };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">
            수업일 {p.classDate} · 삭제일 {p.deleteDate} (23:59까지)
          </p>
          <h1 className="mt-1 break-all text-2xl font-bold">{p.name}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <DriveBadge counts={counts.get(p.id)} expired={isExpired(p.deleteDate, todayInKorea())} />
          <SecondaryLink href="/admin">목록으로</SecondaryLink>
          {p.locked ? (
            <span className="inline-flex h-11 items-center rounded-lg bg-background px-4 text-sm text-muted">
              정보 수정 잠김
            </span>
          ) : (
            <Link
              href={`/admin/projects/${p.id}/edit`}
              className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface px-5 font-medium hover:bg-background"
            >
              정보 수정
            </Link>
          )}
        </div>
      </div>
      <p className="-mt-4 text-xs text-muted">
        {p.locked
          ? "첫 자료가 올라와 정보를 고칠 수 없습니다. 드라이브 폴더 이름은 드라이브에서 직접 고쳐 주세요."
          : "정보 수정은 첫 자료가 올라오기 전까지만 할 수 있습니다."}
      </p>

      <Card>
        <h2 className="mb-1 font-semibold">링크와 입장 코드</h2>
        <p className="mb-4 text-sm text-muted">
          [안내 문구 복사]를 눌러 강사 단체방이나 학교 담당자에게 그대로 붙여 보내세요.
        </p>
        <div className="grid gap-4 md:grid-cols-2">
          <LinkBox kind="teacher" token={p.teacherToken} code={p.teacherCode} parts={parts}
            onReissue={reissueCodeAction.bind(null, p.id, "teacher")} />
          <LinkBox kind="school" token={p.schoolToken} code={p.schoolCode} parts={parts}
            onReissue={reissueCodeAction.bind(null, p.id, "school")} />
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">
            업로드 기록
          </h2>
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
        <Card>
          <h2 className="mb-1 font-semibold">
            파일 목록 {files.length > 0 && <span className="text-muted">({files.length}개)</span>}
          </h2>
          <p className="mb-3 text-xs text-muted">
            잘못 올라온 파일은 [삭제]로 앱에서만 지웁니다. 드라이브 파일은 지워지지 않으니, 안내되는 이름으로 드라이브에서 직접 지워 주세요.
          </p>
          <AdminFileList
            files={files}
            action={deleteFileAction.bind(null, p.id, `숲이야 교육활동 기록/${p.classDate.slice(0, 4)}/${p.name}`)}
          />
        </Card>
      </div>
    </div>
  );
}
