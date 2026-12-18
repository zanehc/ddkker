import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { TopNav } from "@/components/layout/TopNav";
import { Footer } from "@/components/layout/Footer";
import { isNativeAppRequest } from "@/lib/server/app-context";

const hakgyoan = localFont({
  src: [
    { path: "../../public/fonts/HakgyoanSimAllimjang-R.otf", weight: "400", style: "normal" },
    { path: "../../public/fonts/HakgyoanSimAllimjang-B.otf", weight: "700", style: "normal" },
  ],
  variable: "--font-hakgyoan",
  display: "swap",
});

export const metadata: Metadata = {
  title: {
    default: "딸깍테크닉 — AI와 대화만으로 SaaS를 만든다",
    template: "%s | 딸깍테크닉",
  },
  description:
    "코드 한 줄 없이 바이브코딩으로 24시간 자동화봇과 실전 SaaS를 구축하는 강의 플랫폼",
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
  ),
  openGraph: {
    siteName: "딸깍테크닉",
    locale: "ko_KR",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const isApp = isNativeAppRequest();
  return (
    <html
      lang="ko"
      className={isApp ? `${hakgyoan.variable} is-native-app` : hakgyoan.variable}
      {...(isApp ? { "data-app": "1" } : {})}
    >
      <body className="bg-canvas text-ink antialiased" style={{ fontFamily: "var(--font-hakgyoan), -apple-system, sans-serif" }}>
        <TopNav isApp={isApp} />
        {children}
        <Footer isApp={isApp} />
      </body>
    </html>
  );
}
