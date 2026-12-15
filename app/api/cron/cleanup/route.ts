import { NextResponse } from "next/server";
import { cleanupExpired } from "@/lib/cleanup";
import { copyPendingToDrive } from "@/lib/drive-copy";

// 큰 동영상 복사·정리에 시간이 걸릴 수 있어 넉넉히 둔다 (초)
export const maxDuration = 300;

// 매일 0시(한국 시간) Vercel Cron이 부르는 주소 (vercel.json, PLAN 작업 10)
// 아무나 부르지 못하게, Vercel이 붙여 보내는 CRON_SECRET 열쇠를 확인한다.
// 내 PC 개발 중(npm run dev)에 열쇠가 없을 때만 확인을 건너뛴다.
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  const allowed = secret
    ? request.headers.get("authorization") === `Bearer ${secret}`
    : process.env.NODE_ENV === "development";
  if (!allowed) return NextResponse.json({ error: "허용되지 않은 요청입니다." }, { status: 401 });

  // 1) 하루 한 번, 드라이브로 못 간 파일을 다시 복사 (안전망)
  for (let round = 0; round < 10; round += 1) {
    const { copied } = await copyPendingToDrive();
    if (copied === 0) break;
  }
  // 2) 삭제일이 지난 프로젝트의 앱 창고 비우기
  const result = await cleanupExpired();
  console.log("매일 정리:", result);
  return NextResponse.json(result);
}
