import type { Metadata, Viewport } from "next";
import "./globals.css";

// 모든 화면 공통 정보. 아이들 사진을 다루므로 검색엔진에 노출되지 않게 막는다 (PRD 7번 ①).
export const metadata: Metadata = {
  title: {
    default: "숲이야 교육활동 기록",
    template: "%s | 숲이야 교육활동 기록",
  },
  description: "숲이야 강사용 교육활동 사진·동영상 기록 도구",
  robots: { index: false, follow: false },
};

// 휴대폰 화면 폭에 맞춰 보이게 한다.
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#2f5d3a",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
