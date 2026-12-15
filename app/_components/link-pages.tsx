import { notFound, redirect } from "next/navigation";
import type { ReactNode } from "react";
import { hasPass, insidePath, linkPath, type LinkKind } from "@/lib/access";
import { getProjectByToken, type Project } from "@/lib/projects";
import { isExpired, todayInKorea } from "@/lib/rules";
import { listStoredFiles } from "@/lib/uploads";
import { enterWithCodeAction } from "../link-actions";
import { CodeForm } from "./code-form";
import { Card, PreviewBanner } from "./ui";

/*
 * 강사·학교 담당자가 링크로 들어오는 화면들의 공통 조각.
 * 휴대폰에서 주로 보므로 폭을 좁게 잡는다.
 */

const WHO: Record<LinkKind, string> = { teacher: "강사용", school: "학교 담당자용" };

// '2026-12-22' → '2026년 12월 22일'
export function koreanDate(date: string): string {
  const [y, m, d] = date.split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

// 링크 화면 공통 틀: 맨 위 서비스 이름 + 프로젝트 이름 + 본문
export function LinkShell({
  kind,
  name,
  preview = false,
  children,
}: {
  kind: LinkKind;
  name: string;
  preview?: boolean; // 아직 화면 틀인 곳이면 위에 미리보기 띠를 보여 준다
  children: ReactNode;
}) {
  return (
    <>
      {preview && <PreviewBanner />}
      <header className="bg-brand text-white">
        <div className="mx-auto max-w-md px-4 py-4">
          <p className="text-xs opacity-80">숲이야 교육활동 기록 · {WHO[kind]}</p>
          <p className="mt-1 break-all font-semibold">{name}</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">{children}</main>
    </>
  );
}

// 삭제일이 지난 링크 안내 (PRD 5번 must 2 규칙 8)
export function ExpiredCard({ deleteDate }: { deleteDate: string }) {
  const [, m, d] = deleteDate.split("-").map(Number);
  return (
    <Card className="text-center">
      <p className="text-4xl" aria-hidden>
        ⏱
      </p>
      <h1 className="mt-3 text-xl font-bold">보관 기간이 끝났습니다</h1>
      <p className="mt-2 text-muted">
        보관 기간({m}월 {d}일까지)이 끝났습니다.
        <br />
        자료가 필요하시면 숲이야로 문의해 주세요.
      </p>
    </Card>
  );
}

// 링크 첫 화면: 만료 안내, 또는 입장 코드 입력. 이미 맞힌 사람은 바로 안으로 보낸다.
export async function LinkEntry({ kind, token }: { kind: LinkKind; token: string }) {
  const project = await getProjectByToken(kind, token);
  if (!project) notFound();
  if (isExpired(project.deleteDate, todayInKorea())) {
    return (
      <LinkShell kind={kind} name={project.name}>
        <ExpiredCard deleteDate={project.deleteDate} />
      </LinkShell>
    );
  }
  if (await hasPass(project, kind)) redirect(insidePath(kind, token));
  return (
    <LinkShell kind={kind} name={project.name}>
      <CodeForm action={enterWithCodeAction.bind(null, kind, token)} />
    </LinkShell>
  );
}

// 링크 안쪽 화면의 문지기: 입장 표가 없거나 코드가 바뀌었으면 코드 입력 화면으로 돌려보낸다.
export async function LinkGate({
  kind,
  token,
  preview = false,
  children,
}: {
  kind: LinkKind;
  token: string;
  preview?: boolean;
  children: (project: Project) => ReactNode;
}) {
  const project = await getProjectByToken(kind, token);
  if (!project) notFound();
  if (isExpired(project.deleteDate, todayInKorea())) {
    return (
      <LinkShell kind={kind} name={project.name}>
        <ExpiredCard deleteDate={project.deleteDate} />
      </LinkShell>
    );
  }
  if (!(await hasPass(project, kind))) redirect(linkPath(kind, token));
  return (
    <LinkShell kind={kind} name={project.name} preview={preview}>
      {children(project)}
    </LinkShell>
  );
}

// 링크 화면을 불러오는 동안 보이는 자리
export function LinkLoading() {
  return (
    <>
      <header className="h-[72px] bg-brand" />
      <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
        <Card className="text-muted">불러오는 중…</Card>
      </main>
    </>
  );
}

// 올라온 자료 목록과 [내려받기] (강사·학교 공통, PLAN 작업 6·8)
// 누르면 서버가 입장 표를 다시 확인하고 5분짜리 임시 주소로 보낸다
export async function FileList({ kind, token, projectId }: { kind: LinkKind; token: string; projectId: string }) {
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
                <a
                  href={`${linkPath(kind, token)}/download/${f.id}`}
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