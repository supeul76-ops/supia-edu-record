import { redirectToDownload } from "@/lib/download";

// 학교 화면의 [내려받기]: 학교용 입장 표가 있어야 한다 (PLAN 작업 8).
// 학교용 주소에는 내려받기만 있고, 올리기 통로는 만들지 않는다 (PRD must 1 규칙 10).
export async function GET(request: Request, ctx: RouteContext<"/d/[token]/download/[fileId]">) {
  const { token, fileId } = await ctx.params;
  return redirectToDownload(request, "school", token, fileId);
}
