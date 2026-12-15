import { notFound } from "next/navigation";
import { Suspense } from "react";
import { requireAdmin } from "@/lib/auth";
import { getProject } from "@/lib/projects";
import { Card } from "../../../../_components/ui";
import { ProjectForm } from "../../../_components/project-form";
import { updateProjectAction } from "../../../actions";

export const metadata = { title: "프로젝트 정보 수정" };

// 프로젝트 정보 수정 (첫 자료가 올라오기 전까지만)
export default function EditProjectPage({ params }: PageProps<"/admin/projects/[id]/edit">) {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-2xl font-bold">프로젝트 정보 수정</h1>
      <Suspense fallback={<Card className="text-muted">불러오는 중…</Card>}>
        {params.then(({ id }) => (
          <EditForm id={id} />
        ))}
      </Suspense>
    </div>
  );
}

async function EditForm({ id }: { id: string }) {
  await requireAdmin();
  const p = await getProject(id);
  if (!p) notFound();
  if (p.locked) {
    return (
      <Card className="text-warn">
        첫 자료가 이미 올라와 정보를 고칠 수 없습니다. 드라이브 폴더 이름은 드라이브에서 직접 고쳐 주세요.
      </Card>
    );
  }
  return (
    <Card>
      <ProjectForm
        action={updateProjectAction.bind(null, p.id)}
        defaults={{ classDate: p.classDate, school: p.school, grade: p.grade, section: p.section, program: p.program }}
        submitLabel="저장"
        cancelHref={`/admin/projects/${p.id}`}
      />
    </Card>
  );
}
