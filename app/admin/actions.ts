"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { createProject, reissueCode, updateProject } from "@/lib/projects";
import { validateProjectInput, type ProjectInput } from "@/lib/rules";
import { deleteFileFromApp } from "@/lib/uploads";

/*
 * 대표 화면의 저장 버튼들이 실행하는 서버 동작.
 * 화면에서 버튼을 숨기는 것만으로는 안전하지 않으므로, 동작마다 로그인을 다시 확인한다.
 */

export type FormState = {
  errors?: Partial<Record<keyof ProjectInput, string>>;
  message?: string;
};

function readForm(formData: FormData): ProjectInput {
  const get = (k: string) => String(formData.get(k) ?? "");
  return {
    classDate: get("classDate"),
    school: get("school"),
    grade: get("grade"),
    section: get("section"),
    program: get("program"),
  };
}

// [만들기]
export async function createProjectAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireAdmin();
  const input = readForm(formData);
  const errors = validateProjectInput(input);
  if (Object.keys(errors).length > 0) return { errors };
  const id = await createProject(input);
  redirect(`/admin/projects/${id}`);
}

// [정보 수정 저장]
export async function updateProjectAction(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();
  const input = readForm(formData);
  const errors = validateProjectInput(input);
  if (Object.keys(errors).length > 0) return { errors };
  const ok = await updateProject(id, input);
  if (!ok) return { message: "첫 자료가 이미 올라와 정보를 고칠 수 없습니다. 드라이브 폴더 이름은 직접 고쳐 주세요." };
  redirect(`/admin/projects/${id}`);
}

// 파일 [삭제]의 결과 안내
export type DeleteState = { ok?: boolean; message?: string };

// [삭제]: 앱 창고에서만 지우고, 드라이브에서 직접 지울 파일 이름을 안내한다 (PLAN 작업 9)
export async function deleteFileAction(
  projectId: string,
  driveFolder: string,
  _prev: DeleteState,
  formData: FormData,
): Promise<DeleteState> {
  await requireAdmin();
  const result = await deleteFileFromApp(projectId, String(formData.get("fileId") ?? ""));
  if (!result) return { message: "이미 지워졌거나 찾을 수 없는 파일입니다." };
  refresh();
  return {
    ok: true,
    message: result.inDrive
      ? `앱에서 ${result.fileName} 파일을 지웠습니다. 강사·학교 화면에서도 사라졌습니다. 드라이브의 '${driveFolder}' 폴더에서 같은 이름의 파일을 직접 지워 주세요.`
      : `앱에서 ${result.fileName} 파일을 지웠습니다. 강사·학교 화면에서도 사라졌습니다. 드라이브에는 아직 복사되지 않은 파일이었습니다. 혹시 '${driveFolder}' 폴더에 같은 이름의 파일이 보이면 직접 지워 주세요.`,
  };
}

// [코드 재발급]
export async function reissueCodeAction(id: string, kind: "teacher" | "school"): Promise<void> {
  await requireAdmin();
  await reissueCode(id, kind);
  refresh();
}
