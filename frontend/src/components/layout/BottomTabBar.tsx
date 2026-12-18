"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MOBILE_TABS, isTabBarHidden } from "@/lib/navigation";
import { cn } from "@/lib/utils";

const ICON_PATHS: Record<string, React.ReactNode> = {
  home: <path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10" />,
  courses: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10 9.5v5l4.5-2.5z" />
    </>
  ),
  classroom: <path d="M4 5a2 2 0 012-2h13v16H6a2 2 0 00-2 2zM4 19a2 2 0 012-2h13M9 7h6" />,
  community: <path d="M4 5h16v11H9l-5 4z" />,
  my: (
    <>
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-7 8-7s8 3 8 7" />
    </>
  ),
};

function isActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

/** 모바일(<768px) 하단 탭바. 로그인·레슨 재생·관리자 화면에서는 숨긴다. */
export function BottomTabBar() {
  const pathname = usePathname() ?? "/";
  if (isTabBarHidden(pathname)) return null;

  return (
    <>
      {/* 고정 탭바가 본문을 가리지 않도록 모바일에서만 자리를 확보 */}
      <div aria-hidden="true" className="md:hidden" style={{ height: "var(--tabbar-h)" }} />
      <nav
        aria-label="하단 메뉴"
        className="md:hidden fixed inset-x-0 bottom-0 z-50 bg-canvas border-t border-hairline"
        style={{ paddingBottom: "var(--safe-bottom)" }}
      >
        <ul className="flex h-14">
          {MOBILE_TABS.map((tab) => {
            const active = isActive(pathname, tab.href);
            return (
              <li key={tab.href} className="flex-1">
                <Link
                  href={tab.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex h-full min-h-[44px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors",
                    active ? "text-primary" : "text-muted"
                  )}
                >
                  <svg
                    viewBox="0 0 24 24"
                    width="22"
                    height="22"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth={active ? 2.2 : 1.8}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {ICON_PATHS[tab.icon]}
                  </svg>
                  <span>{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}
