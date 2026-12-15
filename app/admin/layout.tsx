import { AppHeader } from "../_components/ui";

// 대표 화면들의 공통 틀: 맨 위 머리줄(로그아웃 버튼)과 가운데 정렬된 본문
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <AppHeader
        right={
          <form action="/api/auth/logout" method="post">
            <button type="submit" className="text-sm text-muted hover:text-foreground">
              로그아웃
            </button>
          </form>
        }
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
