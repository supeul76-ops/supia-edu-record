import "server-only";
import { del } from "@vercel/blob";
import { db } from "./db";
import { copyPendingToDrive } from "./drive-copy";
import { todayInKorea } from "./rules";

/*
 * 매일 자동 정리 (PLAN 작업 10, PRD 5번 must 2 규칙 8).
 * 매일 0시(한국 시간)에 삭제일이 지난 프로젝트의 앱 창고를 비운다.
 * - 드라이브 복사가 확인된 파일만 창고에서 지운다.
 * - 복사되지 않은 파일은 남겨 두고 대표 화면에 경고한다. 다음 날 다시 확인한다.
 * - 드라이브 파일은 건드리지 않는다.
 */

export type CleanupResult = { projects: number; removed: number; kept: number };

export async function cleanupExpired(today: string = todayInKorea()): Promise<CleanupResult> {
  const sql = db();
  const projects = await sql<{ id: string }[]>`
    select id from projects where delete_date < ${today} and cleaned_at is null order by delete_date`;

  let removed = 0;
  let kept = 0;
  for (const { id } of projects) {
    // 지우기 전에, 아직 드라이브에 못 간 파일을 한 번 더 복사해 본다 (10개씩, 최대 10번)
    for (let round = 0; round < 10; round += 1) {
      const { copied } = await copyPendingToDrive(id);
      if (copied === 0) break;
    }

    // 지울 수 있는 것: 드라이브 복사가 확인된 파일 + 끝까지 올라오지 못한 조각(pending)
    const files = await sql<{ id: string; pathname: string }[]>`
      select id, pathname from files
      where project_id = ${id}
        and ((status = 'stored' and drive_file_id is not null) or status = 'pending')`;
    for (let i = 0; i < files.length; i += 100) {
      const chunk = files.slice(i, i + 100);
      await del(chunk.map((f) => f.pathname)); // 창고에 없는 파일은 조용히 넘어간다
      await sql`update files set status = 'expired' where id in ${sql(chunk.map((f) => f.id))}`;
    }
    removed += files.length;

    // 드라이브에 없는 파일이 남았으면 정리 완료로 적지 않는다 (다음 날 다시 확인)
    const [left] = await sql<{ n: number }[]>`
      select count(*)::int as n from files where project_id = ${id} and status = 'stored'`;
    kept += left.n;
    if (left.n === 0) await sql`update projects set cleaned_at = now() where id = ${id}`;
  }
  return { projects: projects.length, removed, kept };
}

// 대표 화면 경고: 삭제일이 지났지만 드라이브에 복사되지 않아 창고에 남겨 둔 파일 수
export async function keptAfterExpiry(today: string = todayInKorea()): Promise<number> {
  const [row] = await db()<{ n: number }[]>`
    select count(*)::int as n from files f join projects p on p.id = f.project_id
    where p.delete_date < ${today} and f.status = 'stored'`;
  return row.n;
}
