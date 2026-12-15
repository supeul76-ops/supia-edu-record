import { NextResponse } from "next/server";
import { linkPath, projectWithPass } from "@/lib/access";
import { downloadUrl } from "@/lib/uploads";

// 강사 화면의 [내려받기]: 입장 확인 후 5분짜리 임시 주소로 보낸다 (창고 파일은 공개 주소로 열리지 않음)
export async function GET(request: Request, ctx: RouteContext<"/u/[token]/download/[fileId]">) {
  const { token, fileId } = await ctx.params;
  const project = await projectWithPass("teacher", token);
  if (!project) return NextResponse.redirect(new URL(linkPath("teacher", token), request.url));
  const url = await downloadUrl(project.id, fileId);
  if (!url) return NextResponse.json({ error: "파일을 찾을 수 없습니다." }, { status: 404 });
  return NextResponse.redirect(url);
}
