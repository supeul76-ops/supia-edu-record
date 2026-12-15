import { AppHeader, Card } from "./_components/ui";

// 없는 주소(잘못 복사한 링크 등)로 들어왔을 때 보이는 안내
export default function NotFound() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <Card className="text-center">
          <h1 className="text-xl font-bold">링크를 찾을 수 없습니다</h1>
          <p className="mt-2 text-muted">
            받은 링크를 끝까지 정확히 복사했는지 확인해 주세요.
            <br />
            계속 열리지 않으면 숲이야로 문의해 주세요.
          </p>
        </Card>
      </main>
    </>
  );
}
