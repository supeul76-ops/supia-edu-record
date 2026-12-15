import Link from "next/link";
import { Card, Pending, PrimaryLink } from "../_components/ui";

export const metadata = { title: "대표 홈" };

// 화면 틀용 예시 자료 (작업 4·7에서 장부의 실제 자료로 바뀐다)
const sampleProjects = [
  {
    id: "sample",
    name: "20261215_천안○○초_4학년_1반_숲해설",
    classDate: "2026-12-15",
    deleteDate: "2026-12-22",
    appCount: 11,
    driveCount: 11,
    failed: 0,
  },
  {
    id: "sample",
    name: "20261218_아산△△초_5학년_생태탐사",
    classDate: "2026-12-18",
    deleteDate: "2026-12-25",
    appCount: 6,
    driveCount: 4,
    failed: 2,
  },
];

// 대표 홈: 위 경고 자리, 가운데 프로젝트 목록, 오른쪽 위 [새 프로젝트]
export default function AdminHomePage() {
  return (
    <div className="flex flex-col gap-6">
      {/* 드라이브 연결·용량 경고 자리 (작업 7) */}
      <div className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">
        구글 드라이브 연결 상태와 남은 용량이 여기에 표시됩니다.
        <Pending step={7} />
      </div>

      <div className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-bold">프로젝트</h1>
        <PrimaryLink href="/admin/new">+ 새 프로젝트</PrimaryLink>
      </div>

      <Card className="p-0 overflow-hidden">
        <div className="flex items-center justify-between border-b border-line px-5 py-3 text-sm text-muted">
          <span>예시 목록</span>
          <Pending step={4} />
        </div>
        <ul className="divide-y divide-line">
          {sampleProjects.map((p) => (
            <li key={p.name}>
              <Link
                href={`/admin/projects/${p.id}`}
                className="flex flex-col gap-2 px-5 py-4 hover:bg-background sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="font-medium">{p.name}</p>
                  <p className="mt-1 text-sm text-muted">
                    수업일 {p.classDate} · 삭제일 {p.deleteDate}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-sm">
                  <span className="rounded-full bg-brand-soft px-3 py-1 text-brand">
                    앱 {p.appCount} / 드라이브 {p.driveCount}
                  </span>
                  {p.failed > 0 && (
                    <span className="rounded-full bg-warn-soft px-3 py-1 text-warn">
                      드라이브 저장 실패 {p.failed}건
                    </span>
                  )}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
