import { Suspense } from "react";
import { AppHeader, Card, SecondaryLink } from "./_components/ui";
import { LoginNotice } from "./_components/login-notice";

// 로그인 화면 (대표). 구글 계정으로 로그인하면 드라이브 연결도 함께 된다.
export default function LoginPage() {
  return (
    <>
      <AppHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-12">
        <div>
          <h1 className="text-2xl font-bold">대표 로그인</h1>
          <p className="mt-2 text-muted">
            프로젝트를 만들고 강사·학교용 링크를 발급하려면 등록된 구글 계정으로 로그인하세요.
          </p>
        </div>

        {/* 로그인 실패 이유 안내 (주소 뒤 ?error=… 를 읽어야 해서 따로 기다린다) */}
        <Suspense fallback={null}>
          <LoginNotice />
        </Suspense>

        <Card className="flex flex-col gap-3">
          {/* 구글 로그인 화면으로 이동 (페이지 이동이라 일반 링크를 쓴다) */}
          <a
            href="/api/auth/login"
            className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-brand font-medium text-white hover:bg-brand-strong"
          >
            <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-white text-sm font-bold text-brand">
              G
            </span>
            Google로 로그인
          </a>
          <p className="text-center text-sm text-muted">
            등록된 대표 이메일만 들어올 수 있습니다. 처음 로그인할 때 구글 드라이브 사용 허락을 묻습니다.
          </p>
        </Card>

        {/* 강사·학교 화면은 아직 화면 틀이라 확인용 바로가기를 남겨 둔다 (작업 5·6·8·10에서 지운다) */}
        <Card>
          <h2 className="font-semibold">아직 화면 틀인 곳 둘러보기 (확인용)</h2>
          <div className="mt-3 flex flex-wrap gap-2">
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
