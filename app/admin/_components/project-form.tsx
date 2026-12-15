"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { buildProjectName, MAX_LENGTH, type ProjectInput } from "@/lib/rules";
import type { FormState } from "../actions";

const inputClass =
  "h-11 rounded-lg border border-line bg-surface px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

// 입력 칸 하나 (이름표 + 칸 + 도움말/오류)
function Field({
  label,
  hint,
  error,
  optional = false,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  optional?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="flex flex-col gap-1.5">
      <span className="text-sm font-medium">
        {label}
        {optional && <span className="ml-1 font-normal text-muted">(선택)</span>}
      </span>
      {children}
      {error ? (
        <span className="text-xs text-red-700">{error}</span>
      ) : (
        hint && <span className="text-xs text-muted">{hint}</span>
      )}
    </label>
  );
}

// 프로젝트 만들기·수정에 함께 쓰는 입력 양식
export function ProjectForm({
  action,
  defaults,
  submitLabel,
  cancelHref,
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  defaults?: ProjectInput;
  submitLabel: string;
  cancelHref: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  const [values, setValues] = useState<ProjectInput>(
    defaults ?? { classDate: "", school: "", grade: "", section: "", program: "" },
  );
  const set = (key: keyof ProjectInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  // 입력하는 대로 만들어질 이름을 미리 보여 준다
  const preview =
    values.classDate && values.school && values.grade && values.program ? buildProjectName(values) : "";

  return (
    <form action={formAction} className="flex flex-col gap-4">
      <Field label="수업일" error={state.errors?.classDate}>
        <input type="date" name="classDate" value={values.classDate} onChange={set("classDate")} className={inputClass} />
      </Field>
      <Field label="학교명" error={state.errors?.school}>
        <input name="school" value={values.school} onChange={set("school")} maxLength={MAX_LENGTH.school}
          placeholder="예) 천안○○초" className={inputClass} />
      </Field>
      <Field label="학년" error={state.errors?.grade}>
        <input name="grade" value={values.grade} onChange={set("grade")} maxLength={MAX_LENGTH.grade}
          placeholder="예) 4학년" className={inputClass} />
      </Field>
      <Field label="반 또는 회차" optional error={state.errors?.section}
        hint="같은 날 같은 학년 수업이 둘 이상일 때만 적으세요.">
        <input name="section" value={values.section} onChange={set("section")} maxLength={MAX_LENGTH.section}
          placeholder="예) 1반, 오전" className={inputClass} />
      </Field>
      <Field label="프로그램명" error={state.errors?.program}>
        <input name="program" value={values.program} onChange={set("program")} maxLength={MAX_LENGTH.program}
          placeholder="예) 숲해설" className={inputClass} />
      </Field>

      <div className="rounded-lg bg-brand-soft px-4 py-3 text-sm">
        <p className="text-muted">만들어질 프로젝트 이름 (드라이브 폴더 이름과 같음)</p>
        <p className="mt-1 break-all font-medium text-brand">{preview || "칸을 채우면 여기에 보입니다"}</p>
      </div>

      {state.message && (
        <p className="rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn">{state.message}</p>
      )}

      <div className="flex items-center justify-end gap-2 pt-2">
        <Link href={cancelHref}
          className="inline-flex h-11 items-center justify-center rounded-lg border border-line bg-surface px-5 font-medium hover:bg-background">
          취소
        </Link>
        <button type="submit" disabled={pending}
          className="inline-flex h-11 items-center justify-center rounded-lg bg-brand px-5 font-medium text-white hover:bg-brand-strong disabled:opacity-60">
          {pending ? "저장하는 중…" : submitLabel}
        </button>
      </div>
    </form>
  );
}
