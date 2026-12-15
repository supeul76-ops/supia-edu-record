import { Card, DisabledButton, Pending, SecondaryLink } from "../../../_components/ui";

export const metadata = { title: "프로젝트 상세" };

// 링크·코드 한 묶음 (강사용 또는 학교용)
function LinkBox({ title, role, link, code }: { title: string; role: string; link: string; code: string }) {
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{role}</p>
      </div>
      <p className="break-all rounded bg-background px-3 py-2 font-mono text-sm">{link}</p>
      <p className="text-sm">
        입장 코드 <span className="ml-1 font-mono text-lg font-bold tracking-widest">{code}</span>
      </p>
      <div className="flex flex-wrap gap-2">
        <DisabledButton>안내 문구 복사</DisabledButton>
        <DisabledButton>코드 재발급</DisabledButton>
      </div>
    </div>
  );
}

// 프로젝트 상세 (화면 틀). 실제 프로젝트 자료는 작업 4부터 연결한다.
export default function ProjectDetailPage() {
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-sm text-muted">수업일 2026-12-15 · 삭제일 2026-12-22 (23:59까지)</p>
          <h1 className="mt-1 text-2xl font-bold">20261215_천안○○초_4학년_1반_숲해설</h1>
        </div>
        <div className="flex gap-2">
          <SecondaryLink href="/admin">목록으로</SecondaryLink>
          <DisabledButton>정보 수정</DisabledButton>
        </div>
      </div>
      <p className="-mt-4 text-xs text-muted">
        정보 수정은 첫 자료가 올라오기 전까지만 할 수 있습니다.
        <Pending step={4} />
      </p>

      <Card>
        <h2 className="mb-4 font-semibold">
          링크와 입장 코드 <Pending step={4} />
        </h2>
        <div className="grid gap-4 md:grid-cols-2">
          <LinkBox
            title="강사용 링크"
            role="올리기 + 내려받기"
            link="https://…/u/예시주소"
            code="4827"
          />
          <LinkBox title="학교용 링크" role="내려받기만" link="https://…/d/예시주소" code="7391" />
        </div>
      </Card>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <h2 className="mb-3 font-semibold">
            업로드 기록 <Pending step={6} />
          </h2>
          <ul className="flex flex-col gap-2 text-sm">
            <li className="rounded bg-background px-3 py-2">2026-12-15 14:32 · 사진 10장 · 동영상 1개</li>
            <li className="rounded bg-background px-3 py-2">2026-12-15 15:05 · 사진 4장</li>
          </ul>
        </Card>
        <Card>
          <h2 className="mb-3 font-semibold">
            파일 목록 <Pending step={9} />
          </h2>
          <ul className="flex flex-col gap-2 text-sm">
            {["20261215_143205_01.jpg", "20261215_143205_02.jpg", "20261215_143205_11.mp4"].map((f) => (
              <li key={f} className="flex items-center justify-between rounded bg-background px-3 py-2">
                <span className="font-mono">{f}</span>
                <span className="text-xs text-muted">[삭제]</span>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm">
            <span className="rounded-full bg-brand-soft px-3 py-1 text-brand">앱 15 / 드라이브 15</span>
          </p>
        </Card>
      </div>
    </div>
  );
}
