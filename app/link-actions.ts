"use server";

import { redirect } from "next/navigation";
import { checkCode, grantPass, insidePath, linkPath, type LinkKind } from "@/lib/access";
import { getProjectByToken } from "@/lib/projects";
import { isExpired, todayInKorea } from "@/lib/rules";

/*
 * 강사·학교 링크에서 [들어가기]를 눌렀을 때 서버에서 하는 일 (PLAN 작업 5).
 * 로그인 없이 누구나 부를 수 있으므로, 링크 주소와 코드를 서버에서 매번 확인한다.
 */

export type CodeFormState = { message?: string; locked?: boolean };

export async function enterWithCodeAction(
  kind: LinkKind,
  token: string,
  _prev: CodeFormState,
  formData: FormData,
): Promise<CodeFormState> {
  const project = await getProjectByToken(kind, token);
  if (!project) return { message: "링크를 찾을 수 없습니다. 받은 링크를 다시 확인해 주세요." };
  // 삭제일이 지났으면 첫 화면으로 돌려보내 만료 안내를 보여 준다
  if (isExpired(project.deleteDate, todayInKorea())) redirect(linkPath(kind, token));

  // 숫자 4자리가 아니면 틀린 횟수로 세지 않고 다시 입력하게 한다
  const code = String(formData.get("code") ?? "").trim();
  if (!/^\d{4}$/.test(code)) return { message: "숫자 4자리를 입력해 주세요." };

  const result = await checkCode(project, kind, code);
  if (result.ok) {
    await grantPass(project, kind, token);
    redirect(insidePath(kind, token));
  }
  if (result.locked) {
    return {
      locked: true,
      message: `5번 연속 틀려 입장이 막혔습니다. ${result.minutesLeft}분 뒤에 다시 시도해 주세요.`,
    };
  }
  return { message: `입장 코드가 맞지 않습니다. 남은 기회 ${result.triesLeft}번 (모두 틀리면 10분 동안 막힙니다)` };
}
