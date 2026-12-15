"use client";

import { useActionState } from "react";
import type { CodeFormState } from "../link-actions";
import { Card } from "./ui";

// 숫자 4자리 입장 코드 입력 상자. 확인과 잠금은 서버(link-actions.ts)에서 한다.
export function CodeForm({
  action,
}: {
  action: (prev: CodeFormState, formData: FormData) => Promise<CodeFormState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <Card>
      <form action={formAction} className="flex flex-col gap-4">
        <div>
          <h1 className="text-xl font-bold">입장 코드를 입력하세요</h1>
          <p className="mt-1 text-sm text-muted">링크와 함께 받은 숫자 4자리입니다.</p>
        </div>
        <input
          name="code"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{4}"
          maxLength={4}
          required
          placeholder="0000"
          aria-label="입장 코드 4자리"
          className="h-14 rounded-lg border border-line bg-surface text-center font-mono text-2xl tracking-[0.6em] outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
        {state.message && (
          <p
            role="alert"
            className={`rounded-lg px-3 py-2 text-sm ${state.locked ? "bg-warn-soft text-warn" : "bg-background text-foreground"}`}
          >
            {state.message}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-12 items-center justify-center rounded-lg bg-brand font-medium text-white hover:bg-brand-strong disabled:opacity-60"
        >
          {pending ? "확인하는 중…" : "들어가기"}
        </button>
        <p className="text-xs text-muted">5번 연속 틀리면 10분 동안 입장이 막힙니다.</p>
      </form>
    </Card>
  );
}
