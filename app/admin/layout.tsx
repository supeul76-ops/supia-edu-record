import { AppHeader, PreviewBanner } from "../_components/ui";

// 대표 화면들의 공통 틀: 맨 위 머리줄과 가운데 정렬된 본문
export default function AdminLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <PreviewBanner />
      <AppHeader right={<span className="text-sm text-muted">대표</span>} />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8">{children}</main>
    </>
  );
}
