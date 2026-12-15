import Link from "next/link";
import type { ReactNode } from "react";

/*
 * 여러 화면에서 함께 쓰는 작은 화면 조각들.
 * (_components 폴더는 이름 앞에 _가 있어 주소로 열리지 않는다)
 */

// 맨 위 머리줄: 서비스 이름과 (필요하면) 오른쪽 버튼
export function AppHeader({ right }: { right?: ReactNode }) {
  return (
    <header className="border-b border-line bg-surface">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between px-4">
        <Link href="/" className="flex items-center gap-2 font-semibold text-brand">
          <span aria-hidden className="inline-block h-3 w-3 rounded-sm bg-brand" />
          숲이야 교육활동 기록
        </Link>
        {right}
      </div>
    </header>
  );
}

// 흰 바탕 상자
export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-xl border border-line bg-surface p-5 ${className}`}>{children}</section>
  );
}

// 아직 연결하지 않은 기능 표시. 어느 작업에서 완성되는지 알려 준다.
export function Pending({ step }: { step: number }) {
  return (
    <span className="ml-2 inline-block rounded-full bg-warn-soft px-2 py-0.5 align-middle text-xs font-medium text-warn">
      작업 {step}에서 연결 예정
    </span>
  );
}

// 녹색 주요 버튼 모양 (링크용)
export function PrimaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 font-medium text-white hover:bg-brand-strong"
    >
      {children}
    </Link>
  );
}

// 회색 보조 버튼 모양 (링크용)
export function SecondaryLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface px-5 font-medium hover:bg-background"
    >
      {children}
    </Link>
  );
}

// 아직 동작하지 않는 버튼 (눌러도 아무 일도 일어나지 않음)
export function DisabledButton({ children, wide = false }: { children: ReactNode; wide?: boolean }) {
  return (
    <button
      type="button"
      disabled
      className={`inline-flex h-11 cursor-not-allowed items-center justify-center rounded-lg bg-brand/40 px-5 font-medium text-white ${wide ? "w-full" : ""}`}
    >
      {children}
    </button>
  );
}

// 시험용 화면 틀 안내 띠
export function PreviewBanner() {
  return (
    <div className="bg-warn-soft text-center text-xs text-warn py-1.5">
      화면 틀 미리보기입니다. 보이는 내용은 예시이며 아직 실제로 동작하지 않습니다.
    </div>
  );
}
