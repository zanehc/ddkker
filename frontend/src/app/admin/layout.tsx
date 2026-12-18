import { requireAdmin } from "@/lib/server/authz";
import Link from "next/link";
import { AdminMobileNav } from "@/components/admin/AdminMobileNav";

const ADMIN_NAV = [
  { label: "대시보드", href: "/admin" },
  { label: "강의 관리", href: "/admin/courses" },
  { label: "자료 관리", href: "/admin/resources" },
  { label: "FAQ 관리", href: "/admin/faqs" },
  { label: "회원·수강권", href: "/admin/members" },
  { label: "외주 의뢰", href: "/admin/inquiries" },
  { label: "신고", href: "/admin/reports" },
  { label: "푸시 알림", href: "/admin/push" },
] as const;

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await requireAdmin(); // 관리자 아니면 홈으로 redirect

  return (
    <div className="min-h-screen bg-surface-soft">
      {/* 관리자 헤더 */}
      <div className="bg-surface-dark text-on-dark px-4 md:px-6 py-2 md:py-3">
        <div className="max-w-[1400px] mx-auto flex items-center justify-between">
          <div className="flex items-center gap-2 md:gap-4">
            <AdminMobileNav items={ADMIN_NAV} />
            <Link
              href="/"
              className="flex items-center gap-1.5 text-on-dark font-semibold text-sm"
            >
              <span className="text-primary font-mono">▌</span>
              딸깍테크닉
            </Link>
            <span className="text-on-dark-soft text-sm">/ 관리자</span>
          </div>
          <Link href="/" className="inline-flex items-center min-h-[44px] text-on-dark-soft text-sm hover:text-on-dark transition-colors">
            사이트 보기 →
          </Link>
        </div>
      </div>

      <div className="max-w-[1400px] mx-auto px-4 md:px-6 py-6 md:py-8">
        <div className="flex gap-8">
          {/* 사이드바 (md 이상) */}
          <aside className="hidden md:block w-48 flex-shrink-0">
            <nav className="space-y-1">
              {ADMIN_NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="block px-3 py-2 rounded-lg text-sm font-medium text-muted hover:text-ink hover:bg-canvas transition-colors"
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          </aside>

          {/* 메인 콘텐츠 */}
          <main className="flex-1 min-w-0">{children}</main>
        </div>
      </div>
    </div>
  );
}
