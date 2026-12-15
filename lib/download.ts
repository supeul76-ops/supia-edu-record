import "server-only";
import { NextResponse } from "next/server";
import { linkPath, projectWithPass, type LinkKind } from "./access";
import { downloadUrl } from "./uploads";

// [내려받기] 공통 처리 (강사·학교): 입장 표를 확인한 뒤 5분짜리 임시 주소로 보낸다.
// 입장 표가 없거나, 코드가 바뀌었거나, 삭제일이 지났으면 링크 첫 화면으로 돌려보낸다.
export async function redirectToDownload(request: Request, kind: LinkKind, token: string, fileId: string) {
  const project = await projectWithPass(kind, token);
  if (!project) return NextResponse.redirect(new URL(linkPath(kind, token), request.url));
  const url = await downloadUrl(project.id, fileId);
  if (!url) return NextResponse.json({ error: "파일을 찾을 수 없습니다." }, { status: 404 });
  return NextResponse.redirect(url);
}
