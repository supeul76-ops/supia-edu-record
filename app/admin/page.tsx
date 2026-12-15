import Link from "next/link";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getDriveStatus, listProjects } from "@/lib/projects";
import { Card, PrimaryLink } from "../_components/ui";

export const metadata = { title: "대표 홈" };

// 대표 홈: 위 드라이브 상태, 가운데 프로젝트 목록, 오른쪽 위 [새 프로젝트]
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

// 드라이브 연결 상태 (용량 경고는 작업 7)
async function DriveStatus() {
  await requireAdmin();
  const drive = await getDriveStatus();
  if (!drive.connected) {
    return (
      <div className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
        구글 드라이브가 연결되어 있지 않습니다. 로그아웃 후 다시 로그인해 드라이브 사용을 허락해 주세요.
      </div>
    );
  }
  return (
    <div className="rounded-xl border border-brand/20 bg-brand-soft px-4 py-3 text-sm text-brand">
      구글 드라이브 연결됨 · {drive.email} · &lsquo;숲이야 교육활동 기록&rsquo; 폴더에 저장됩니다.
      {/* 연결은 끝났고, 남은 용량 표시만 작업 7에서 붙는다 */}
      <span className="ml-2 inline-block rounded-full bg-surface px-2 py-0.5 align-middle text-xs text-muted">
        남은 용량 표시는 작업 7에서
      </span>
    </div>
  );
}

async function ProjectList() {
  await requireAdmin();
  const projects = await listProjects();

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
              {/* 앱·드라이브 개수는 작업 6·7에서 실제 값으로 바뀐다 */}
              <span className="shrink-0 rounded-full bg-background px-3 py-1 text-sm text-muted">
                앱 0 / 드라이브 0
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}
