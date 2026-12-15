import { redirectToDownload } from "@/lib/download";

// 강사 화면의 [내려받기] (창고 파일은 공개 주소로 열리지 않음)
export async function GET(request: Request, ctx: RouteContext<"/u/[token]/download/[fileId]">) {
  const { token, fileId } = await ctx.params;
  return redirectToDownload(request, "teacher", token, fileId);
}
