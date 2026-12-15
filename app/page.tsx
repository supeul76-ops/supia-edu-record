import { Suspense } from "react";
import { AppHeader, Card } from "./_components/ui";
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

        {/* 강사·학교 담당자 안내: 로그인 없이 받은 링크와 입장 코드로 들어온다 (PRD 4번·6번) */}
        <section className="rounded-xl border border-line bg-surface px-5 py-4 text-sm">
          <h2 className="font-semibold">강사·학교 담당자이신가요?</h2>
          <p className="mt-1 text-muted">
            로그인은 필요 없습니다. 숲이야에서 받은 <b className="text-foreground">링크</b>를 눌러{" "}
            <b className="text-foreground">입장 코드 4자리</b>를 입력해 주세요.
          </p>
          <ul className="mt-2 flex flex-col gap-1 text-muted">
            <li>· 강사: 수업 사진·동영상 올리기와 내려받기</li>
            <li>· 학교 담당자: 안내된 날짜까지 자료 내려받기</li>
          </ul>
          <p className="mt-2 text-xs text-muted">링크나 코드를 잃어버리셨으면 숲이야로 문의해 주세요.</p>
        </section>
      </main>
    </>
  );
}
