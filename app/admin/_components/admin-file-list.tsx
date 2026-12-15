"use client";

import { useActionState } from "react";
import type { DeleteState } from "../actions";

type Item = { id: string; fileName: string; sizeBytes: number; inDrive: boolean };

// 대표 화면의 파일 목록과 [삭제] (PLAN 작업 9)
// 누르기 전에 한 번 더 묻고, 지운 뒤에는 드라이브에서 직접 지울 파일 이름을 안내한다.
export function AdminFileList({
  files,
  action,
}: {
  files: Item[];
  action: (prev: DeleteState, formData: FormData) => Promise<DeleteState>;
}) {
  const [state, formAction, pending] = useActionState(action, {});

  return (
    <div className="flex flex-col gap-3">
      {state.message && (
        <p
          role="status"
          className={`rounded-lg px-3 py-2 text-sm ${state.ok ? "bg-brand-soft text-brand" : "bg-warn-soft text-warn"}`}
        >
          {state.message}
        </p>
      )}
      {files.length === 0 ? (
        <p className="text-sm text-muted">아직 올라온 자료가 없습니다.</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {files.map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-2 rounded-lg bg-background px-3 py-2 text-sm">
              <span className="min-w-0">
                <span className="block truncate font-mono">{f.fileName}</span>
                <span className="text-xs text-muted">
                  {(f.sizeBytes / 1024 / 1024).toFixed(1)}MB · {f.inDrive ? "드라이브 저장됨" : "드라이브 복사 전"}
                </span>
              </span>
              <form
                action={formAction}
                onSubmit={(e) => {
                  const ok = window.confirm(
                    `${f.fileName} 파일을 앱에서 지울까요?\n강사·학교 화면에서 사라지며 되돌릴 수 없습니다.\n드라이브 파일은 지워지지 않습니다.`,
                  );
                  if (!ok) e.preventDefault();
                }}
              >
                <input type="hidden" name="fileId" value={f.id} />
                <button
                  type="submit"
                  disabled={pending}
                  className="shrink-0 rounded-md border border-warn/40 bg-surface px-3 py-1 text-xs text-warn hover:bg-warn-soft disabled:opacity-50"
                >
                  삭제
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
