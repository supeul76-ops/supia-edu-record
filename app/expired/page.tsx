import { AppHeader, Card, PreviewBanner } from "../_components/ui";

export const metadata = { title: "보관 기간 종료" };

// 삭제일이 지난 링크로 들어왔을 때 보이는 안내 (작업 10에서 실제 날짜 연결)
export default function ExpiredPage() {
  return (
    <>
      <PreviewBanner />
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <Card className="text-center">
          <p className="text-4xl" aria-hidden>
            ⏱
          </p>
          <h1 className="mt-3 text-xl font-bold">보관 기간이 끝났습니다</h1>
          <p className="mt-2 text-muted">
            이 링크의 자료는 <b>12월 22일까지</b> 내려받을 수 있었습니다.
            <br />
            자료가 필요하시면 숲이야로 문의해 주세요.
          </p>
        </Card>
      </main>
    </>
  );
}
