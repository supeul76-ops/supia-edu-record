import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { keptAfterExpiry } from "@/lib/cleanup";
import { copyPendingToDrive, driveCounts, driveWarning } from "@/lib/drive-copy";
import { isExpired, todayInKorea } from "@/lib/rules";
import { getDriveStatus, listProjects } from "@/lib/projects";
import { Card, PrimaryLink } from "../_components/ui";
import { DriveBadge } from "./_components/drive-badge";

export const metadata = { title: "대표 홈" };

// 대표 홈: 위 드라이브 상태·경고, 가운데 프로젝트 목록, 오른쪽 위 [새 프로젝트]
export default function AdminHomePage() {
  return (
    <div className="flex flex-col gap-6">
      <Suspense fallback={<div className="h-12 rounded-xl bg-surface" />}>
        <DriveStatus />
      </Suspense>

      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">프로젝트</h1>
        <PrimaryLink href="/admin/new">+ 새 프로젝트</PrimaryLink>
      </div>

      <Suspense fallback={<Card className="text-muted">프로젝트 목록을 불러오는 중…</Card>}>
        <ProjectList />
      </Suspense>
    </div>
  );
}

const warnBox = "rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn";

// 드라이브 연결 상태와 경고 (연결 끊김·용량 부족·저장 실패 n건, PLAN 작업 7)
async function DriveStatus() {
  await requireAdmin();
  const drive = await getDriveStatus();
  if (!drive.connected) {
    return <div className={warnBox}>구글 드라이브가 연결되어 있지 않습니다. 로그아웃 후 다시 로그인해 드라이브 사용을 허락해 주세요.</div>;
  }
  // 아직 드라이브에 못 간 파일이 있으면 화면을 보여 준 뒤 뒤에서 다시 복사한다 (안전망)
  after(() => copyPendingToDrive().catch(() => undefined));

  const [warning, counts, kept] = await Promise.all([driveWarning(), driveCounts(), keptAfterExpiry()]);
  const failed = [...counts.values()].reduce((sum, c) => sum + c.failed, 0);
  return (
    <div className="flex flex-col gap-2">
      {warning && <div className={warnBox}>{warning}</div>}
      {failed > 0 && (
        <div className={warnBox}>
          <b>드라이브 저장 실패 {failed}건</b> · 앱 창고에는 안전하게 남아 있습니다. 로그아웃 후 다시 로그인하면 다시 복사를 시도합니다.
        </div>
      )}
      {kept > 0 && (
        <div className={warnBox}>
          <b>삭제일이 지났지만 드라이브에 복사되지 않은 파일 {kept}건</b> · 앱 창고에 남겨 두었습니다. 드라이브 연결을 확인하면 매일 0시에 다시 정리합니다.
        </div>
      )}
      {!warning && (
        <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand">
          구글 드라이브 연결됨 · {drive.email} · &lsquo;숲이야 교육활동 기록 / 연도 / 프로젝트명&rsquo; 폴더에 자동 저장됩니다.
        </div>
      )}
    </div>
  );
}

async function ProjectList() {
  await requireAdmin();
  const [projects, counts] = await Promise.all([listProjects(), driveCounts()]);

  if (projects.length === 0) {
    return (
      <Card className="text-center text-muted">
        아직 프로젝트가 없습니다. 오른쪽 위 [+ 새 프로젝트]로 첫 프로젝트를 만들어 보세요.
      </Card>
    );
  }

  return (
    <Card className="overflow-hidden p-0">
      <ul className="divide-y divide-line">
        {projects.map((p) => (
          <li key={p.id}>
            <Link
              href={`/admin/projects/${p.id}`}
              className="flex flex-col gap-2 px-5 py-4 hover:bg-background sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <p className="break-all font-medium">{p.name}</p>
                <p className="mt-1 text-sm text-muted">
                  수업일 {p.classDate} · 삭제일 {p.deleteDate} (23:59까지)
                </p>
              </div>
              <DriveBadge counts={counts.get(p.id)} expired={isExpired(p.deleteDate, todayInKorea())} />
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
