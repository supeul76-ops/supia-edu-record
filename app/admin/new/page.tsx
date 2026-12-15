import { Card, DisabledButton, Pending, SecondaryLink } from "../../_components/ui";

export const metadata = { title: "새 프로젝트" };

// 입력 칸 하나 (이름표 + 칸 + 도움말)
function Field({
  label,
  hint,
  optional = false,
  children,
}: {
  label: string;
  hint?: string;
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
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </label>
  );
}

const inputClass =
  "h-11 rounded-lg border border-line bg-surface px-3 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20";

// 새 프로젝트 만들기: 일자, 학교명, 학년, 반/회차(선택), 프로그램명
export default function NewProjectPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">새 프로젝트 만들기</h1>
        <p className="mt-2 text-muted">
          프로그램 일정 하나당 프로젝트 하나를 만듭니다. 만들면 강사용·학교용 링크와 입장 코드가 발급됩니다.
        </p>
      </div>

      <Card>
        <form className="flex flex-col gap-4">
          <Field label="수업일">
            <input type="date" name="classDate" className={inputClass} />
          </Field>
          <Field label="학교명">
            <input type="text" name="school" placeholder="예) 천안○○초" className={inputClass} />
          </Field>
          <Field label="학년">
            <input type="text" name="grade" placeholder="예) 4학년" className={inputClass} />
          </Field>
          <Field label="반 또는 회차" optional hint="같은 날 같은 학년 수업이 둘 이상일 때만 적으세요.">
            <input type="text" name="section" placeholder="예) 1반, 오전" className={inputClass} />
          </Field>
          <Field label="프로그램명">
            <input type="text" name="program" placeholder="예) 숲해설" className={inputClass} />
          </Field>

          <div className="rounded-lg bg-brand-soft px-4 py-3 text-sm">
            <p className="text-muted">만들어질 프로젝트 이름 (예시)</p>
            <p className="mt-1 font-medium text-brand">20261215_천안○○초_4학년_1반_숲해설</p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2">
            <SecondaryLink href="/admin">취소</SecondaryLink>
            <DisabledButton>만들기</DisabledButton>
          </div>
          <p className="text-right text-xs text-muted">
            <Pending step={4} />
          </p>
        </form>
      </Card>
    </div>
  );
}
