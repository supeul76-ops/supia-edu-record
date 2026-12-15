import { Card } from "../../_components/ui";
import { ProjectForm } from "../_components/project-form";
import { createProjectAction } from "../actions";

export const metadata = { title: "새 프로젝트" };

// 새 프로젝트 만들기: 일자, 학교명, 학년, 반/회차(선택), 프로그램명
export default function NewProjectPage() {
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold">새 프로젝트 만들기</h1>
        <p className="mt-2 text-muted">
          프로그램 일정 하나당 프로젝트 하나를 만듭니다. 만들면 강사용·학교용 링크와 입장 코드가 발급됩니다.
        </p>
      </div>
      <Card>
        <ProjectForm action={createProjectAction} submitLabel="만들기" cancelHref="/admin" />
      </Card>
    </div>
  );
}
