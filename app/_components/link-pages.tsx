import Link from "next/link";
import type { ReactNode } from "react";
import { Card, Pending, PreviewBanner } from "./ui";

/*
 * 강사·학교 담당자가 링크로 들어오는 화면들의 공통 조각.
 * 휴대폰에서 주로 보므로 폭을 좁게 잡는다.
 */

// 링크 화면 공통 틀: 맨 위 서비스 이름 + 프로젝트 이름 + 본문
export function LinkShell({ who, children }: { who: string; children: ReactNode }) {
  return (
    <>
      <PreviewBanner />
      <header className="bg-brand text-white">
        <div className="mx-auto max-w-md px-4 py-4">
          <p className="text-xs opacity-80">숲이야 교육활동 기록 · {who}</p>
          {/* 화면 틀용 예시 이름. 작업 4부터 실제 프로젝트 이름이 나온다. */}
          <p className="mt-1 font-semibold">20261215_천안○○초_4학년_1반_숲해설</p>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-4 py-6">{children}</main>
    </>
  );
}

// 숫자 4자리 입장 코드 입력 상자 (작업 5에서 실제 확인·잠금을 연결)
export function CodeEntry({ nextHref }: { nextHref: string }) {
  return (
    <Card className="flex flex-col gap-4">
      <div>
        <h1 className="text-xl font-bold">입장 코드를 입력하세요</h1>
        <p className="mt-1 text-sm text-muted">링크와 함께 받은 숫자 4자리입니다.</p>
      </div>
      <input
        type="text"
        inputMode="numeric"
        maxLength={4}
        placeholder="0000"
        aria-label="입장 코드 4자리"
        className="h-14 rounded-lg border border-line bg-surface text-center font-mono text-2xl tracking-[0.6em] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
      />
      {/* 지금은 확인 없이 다음 화면 틀로 넘어가는 미리보기 링크 */}
      <Link
        href={nextHref}
        className="inline-flex h-12 items-center justify-center rounded-lg bg-brand font-medium text-white hover:bg-brand-strong"
      >
        들어가기 (화면 미리보기)
      </Link>
      <p className="text-xs text-muted">
        5번 연속 틀리면 10분 동안 입장이 막힙니다.
        <Pending step={5} />
      </p>
    </Card>
  );
}

// 파일 목록과 내려받기 버튼 (강사·학교 공통, 작업 6·8에서 연결)
export function DownloadList({ step }: { step: number }) {
  const files = [
    "20261215_143205_01.jpg",
    "20261215_143205_02.jpg",
    "20261215_143205_03.jpg",
    "20261215_143205_11.mp4",
  ];
  return (
    <Card>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-semibold">올라온 자료</h2>
        <Pending step={step} />
      </div>
      <ul className="flex flex-col gap-2">
        {files.map((f) => (
          <li key={f} className="flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm">
            <span className="truncate font-mono">{f}</span>
            <button
              type="button"
              disabled
              className="shrink-0 cursor-not-allowed rounded-md border border-line bg-surface px-3 py-1 text-xs"
            >
              내려받기
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}
