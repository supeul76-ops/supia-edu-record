"use client";

import { useSearchParams } from "next/navigation";

// 로그인이 안 됐을 때 이유를 쉬운 말로 알려 준다
const MESSAGES: Record<string, string> = {
  setup: "구글 로그인 설정이 아직 없습니다. 구글 클라우드 앱 등록 후 .env에 값을 넣어 주세요.",
  denied: "등록된 대표 이메일이 아닙니다. 대표 구글 계정으로 다시 로그인해 주세요.",
  drive: "구글 드라이브 사용을 허락해야 로그인할 수 있습니다. 다시 로그인하면서 드라이브 항목에 체크해 주세요.",
  retry: "로그인 시간이 지났거나 과정이 중간에 끊겼습니다. 다시 시도해 주세요.",
  server: "로그인 처리 중 문제가 생겼습니다. 잠시 뒤 다시 시도해 주세요.",
};

export function LoginNotice() {
  const error = useSearchParams().get("error");
  const message = error ? MESSAGES[error] : null;
  if (!message) return null;
  return <p className="rounded-xl border border-warn/30 bg-warn-soft px-4 py-3 text-sm text-warn">{message}</p>;
}
