import type { Metadata } from "next";
import Link from "next/link";
import { BUSINESS } from "@/lib/site";

export const metadata: Metadata = {
  title: "계정 삭제 안내 — 딸깍테크닉",
  description: "딸깍테크닉 계정 삭제 방법과 삭제·보존되는 정보 안내",
};

const ROWS: Array<[string, string, string]> = [
  ["로그인 계정 정보(이메일, 소셜 로그인 연동)", "삭제", "탈퇴 즉시"],
  ["프로필(이름, 프로필 사진)", "삭제", "탈퇴 즉시"],
  ["결제 기록", "보존(계정과 연결 해제)", "5년 (전자상거래법)"],
  ["수강 기록", "보존(계정과 연결 해제)", "5년 (전자상거래법)"],
  ["게시글·댓글", "보존, 작성자는 \"탈퇴한 회원\"으로 표시", "삭제 요청 시 별도 처리"],
];

export default function AccountDeletionPage() {
  return (
    <main className="bg-canvas min-h-screen">
      <div className="max-w-[800px] mx-auto px-6 py-16">
        <h1 className="font-serif font-normal text-display-md text-ink mb-2">계정 삭제 안내</h1>
        <p className="text-sm text-muted mb-10">딸깍테크닉 웹·앱 공통</p>

        <div className="text-body leading-relaxed space-y-8 text-sm">
          <section>
            <h2 className="font-semibold text-ink text-base mb-3">삭제 방법</h2>
            <ol className="list-decimal pl-5 space-y-1">
              <li>앱 또는 웹에서 로그인합니다.</li>
              <li>마이페이지 하단의 &quot;회원 탈퇴&quot;에서 안내를 확인하고 <strong>탈퇴</strong>를 입력합니다.</li>
              <li>확인 창에서 탈퇴를 진행하면 즉시 처리됩니다.</li>
            </ol>
            <p className="mt-3">
              로그인할 수 없는 경우 <a className="underline" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>로
              가입한 계정 정보와 함께 삭제를 요청해 주세요.
            </p>
            <p className="mt-3">
              <Link href="/mypage" className="text-primary underline">마이페이지로 이동</Link>
            </p>
          </section>

          <section>
            <h2 className="font-semibold text-ink text-base mb-3">삭제·보존되는 정보</h2>
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-surface-card">
                  <th className="border border-hairline px-3 py-2 text-left font-semibold text-ink">항목</th>
                  <th className="border border-hairline px-3 py-2 text-left font-semibold text-ink">처리</th>
                  <th className="border border-hairline px-3 py-2 text-left font-semibold text-ink">시점·기간</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map(([item, action, period]) => (
                  <tr key={item}>
                    <td className="border border-hairline px-3 py-2">{item}</td>
                    <td className="border border-hairline px-3 py-2">{action}</td>
                    <td className="border border-hairline px-3 py-2">{period}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-muted">
              탈퇴하면 계정과 수강 권한을 복구할 수 없습니다. 자세한 내용은{" "}
              <Link href="/privacy" className="underline">개인정보처리방침</Link>을 확인해 주세요.
            </p>
          </section>
        </div>
      </div>
    </main>
  );
}
