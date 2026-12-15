import { handleUpload, type HandleUploadBody } from "@vercel/blob/client";
import { NextResponse } from "next/server";
import { projectWithPass } from "@/lib/access";
import { uploadPermit } from "@/lib/uploads";

// 휴대폰이 파일 창고에 바로 올리기 전에 받는 짧은 허가증.
// 강사용 링크 아래에만 있다 → 학교용 링크로는 서버에서도 올릴 수 없다 (PRD must 1 규칙 10).
export async function POST(request: Request, ctx: RouteContext<"/u/[token]/blob">) {
  const { token } = await ctx.params;
  try {
    const body = (await request.json()) as HandleUploadBody;
    const result = await handleUpload({
      request,
      body,
      onBeforeGenerateToken: async (pathname) => {
        const project = await projectWithPass("teacher", token);
        if (!project) throw new Error("입장이 확인되지 않았습니다.");
        const permit = await uploadPermit(project, pathname);
        if (!permit) throw new Error("준비되지 않은 파일입니다.");
        return permit;
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : "허가 실패" }, { status: 403 });
  }
}
