"use client";

import { useState, useSyncExternalStore, useTransition } from "react";
import { buildGuideText } from "@/lib/rules";

// 지금 열려 있는 앱 주소(예: http://localhost:3001). 서버에서 그릴 때는 빈 글자.
function useOrigin(): string {
  return useSyncExternalStore(
    () => () => {},
    () => window.location.origin,
    () => "",
  );
}

// 링크·코드 한 묶음 (강사용 또는 학교용): 주소 보기, 안내 문구 복사, 코드 재발급
export function LinkBox({
  kind,
  token,
  code,
  parts,
  onReissue,
}: {
  kind: "teacher" | "school";
  token: string;
  code: string;
  parts: { school: string; grade: string; section: string; program: string };
  onReissue: () => Promise<void>;
}) {
  const origin = useOrigin();
  const [copied, setCopied] = useState(false);
  const [pending, startTransition] = useTransition();

  const url = `${origin}/${kind === "teacher" ? "u" : "d"}/${token}`;
  const guide = buildGuideText(kind, parts, url, code);

  async function copy() {
    await navigator.clipboard.writeText(guide);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  function reissue() {
    if (!confirm("새 코드로 바꾸면 이전 코드로는 들어올 수 없습니다. 바꿀까요?")) return;
    startTransition(() => onReissue());
  }

  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line p-4">
      <div>
        <p className="font-semibold">{kind === "teacher" ? "강사용 링크" : "학교용 링크"}</p>
        <p className="text-sm text-muted">{kind === "teacher" ? "올리기 + 내려받기" : "내려받기만"}</p>
      </div>
      <p className="break-all rounded bg-background px-3 py-2 font-mono text-sm">{url}</p>
      <p className="text-sm">
        입장 코드 <span className="ml-1 font-mono text-lg font-bold tracking-widest">{code}</span>
      </p>
      <p className="rounded bg-brand-soft px-3 py-2 text-xs text-brand">{guide}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" onClick={copy}
          className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white hover:bg-brand-strong">
          {copied ? "복사했어요 ✓" : "안내 문구 복사"}
        </button>
        <button type="button" onClick={reissue} disabled={pending}
          className="inline-flex h-10 items-center rounded-lg border border-line bg-surface px-4 text-sm font-medium hover:bg-background disabled:opacity-60">
          {pending ? "바꾸는 중…" : "코드 재발급"}
        </button>
      </div>
    </div>
  );
}
