"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useCloseOverlay } from "@/lib/native/use-close-overlay";
import { cn } from "@/lib/utils";

type Item = { label: string; href: string };

/** 관리자 모바일(<768px) 메뉴 버튼 + 드로어 (z-60). md 이상에서는 렌더되지 않는다. */
export function AdminMobileNav({ items }: { items: readonly Item[] }) {
  const [open, setOpen] = useState(false);
  useCloseOverlay(open, () => setOpen(false));
  const pathname = usePathname() ?? "";

  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="md:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="관리자 메뉴 열기"
        aria-expanded={open}
        className="flex h-11 w-11 items-center justify-center rounded-md text-on-dark hover:bg-white/10"
      >
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
          <path d="M4 6h16M4 12h16M4 18h16" />
        </svg>
      </button>

      {open && (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="관리자 메뉴">
          <button
            type="button"
            aria-label="메뉴 닫기"
            onClick={() => setOpen(false)}
            className="absolute inset-0 bg-black/40"
          />
          <nav className="absolute inset-y-0 left-0 w-72 max-w-[85vw] bg-canvas shadow-xl overflow-y-auto" style={{ paddingTop: "var(--safe-top, 0px)" }}>
            <div className="flex items-center justify-between px-4 h-14 border-b border-hairline">
              <span className="font-semibold text-ink">관리자</span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="메뉴 닫기"
                className="flex h-11 w-11 items-center justify-center rounded-md text-muted hover:bg-surface-soft"
              >
                ✕
              </button>
            </div>
            <ul className="p-3 space-y-1">
              {items.map((item) => {
                const active =
                  item.href === "/admin" ? pathname === "/admin" : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className={cn(
                        "flex min-h-[44px] items-center rounded-lg px-3 text-sm font-medium",
                        active ? "bg-primary/10 text-primary" : "text-ink hover:bg-surface-soft"
                      )}
                    >
                      {item.label}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
        </div>
      )}
    </div>
  );
}
