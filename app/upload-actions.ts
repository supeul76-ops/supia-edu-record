"use server";

import { after } from "next/server";
import { projectWithPass } from "@/lib/access";
import { copyPendingToDrive } from "@/lib/drive-copy";
import { confirmFile, prepareUpload, type PrepareItem, type Prepared } from "@/lib/uploads";

/*
 * 강사 업로드 화면이 부르는 서버 처리 (PLAN 작업 6).
 * 로그인 없이 부를 수 있으므로 매번 강사용 링크·만료·입장 표를 확인한다.
 * 학교용 링크는 여기서 통과하지 못한다 (PRD must 1 규칙 10).
 */

const NO_PASS = "입장 확인이 끝났습니다. 화면을 새로고침한 뒤 입장 코드를 다시 넣어 주세요.";

export async function prepareUploadAction(
  token: string,
  items: PrepareItem[],
): Promise<{ results: Prepared[] } | { error: string }> {
  const project = await projectWithPass("teacher", token);
  if (!project) return { error: NO_PASS };
  if (!Array.isArray(items)) return { error: "잘못된 요청입니다." };
  const clean = items.map((i) => ({ fingerprint: String(i?.fingerprint ?? ""), size: Number(i?.size ?? 0), ext: String(i?.ext ?? "") }));
  const results = await prepareUpload(project, clean);
  return Array.isArray(results) ? { results } : results;
}

export async function confirmUploadAction(
  token: string,
  fileId: string,
): Promise<{ status: "stored" | "duplicate" | "missing" } | { error: string }> {
  const project = await projectWithPass("teacher", token);
  if (!project) return { error: NO_PASS };
  const status = await confirmFile(project, String(fileId));
  // 저장되면 응답을 먼저 돌려주고, 뒤에서 드라이브로 복사한다 (PRD must 2 규칙 1: 10분 이내)
  if (status === "stored") after(() => copyPendingToDrive(project.id).catch(() => undefined));
  return { status };
}
