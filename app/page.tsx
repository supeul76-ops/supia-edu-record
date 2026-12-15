import { AppHeader, Card, DisabledButton, Pending, PreviewBanner, SecondaryLink } from "./_components/ui";

// 로그인 화면 (대표). 구글 로그인은 작업 3에서 연결한다.
export default function LoginPage() {
  return (
    <>
      <PreviewBanner />
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
        <div>
          <h1 className="text-2xl font-bold">대표 로그인</h1>
          <p className="mt-2 text-muted">
            프로젝트를 만들고 강사·학교용 링크를 발급하려면 등록된 구글 계정으로 로그인하세요.
          </p>
        </div>
        <Card className="flex flex-col gap-3">
          <DisabledButton wide>Google로 로그인</DisabledButton>
          <p className="text-center text-sm text-muted">
            등록된 대표 이메일만 들어올 수 있습니다.
            <Pending step={3} />
          </p>
        </Card>

        {/* 작업 1 확인용 바로가기. 실제 로그인이 생기면 지운다. */}
        <Card>
          <h2 className="font-semibold">화면 틀 둘러보기 (확인용)</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            <SecondaryLink href="/admin">대표 홈</SecondaryLink>
            <SecondaryLink href="/admin/new">새 프로젝트</SecondaryLink>
            <SecondaryLink href="/admin/projects/sample">프로젝트 상세</SecondaryLink>
            <SecondaryLink href="/u/sample">강사 입장</SecondaryLink>
            <SecondaryLink href="/u/sample/upload">강사 업로드</SecondaryLink>
            <SecondaryLink href="/d/sample">학교 입장</SecondaryLink>
            <SecondaryLink href="/d/sample/files">학교 내려받기</SecondaryLink>
            <SecondaryLink href="/expired">만료 안내</SecondaryLink>
          </div>
        </Card>
      </main>
    </>
  );
}
