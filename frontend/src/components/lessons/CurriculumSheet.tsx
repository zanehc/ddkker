"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

export interface CurriculumItem {
  id: number;
  title: string;
  completed: boolean;
  locked: boolean;
}

interface Props {
  courseSlug: string;
  currentId: number;
  items: CurriculumItem[];
}

export function CurriculumSheet({ courseSlug, currentId, items }: Props) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const close = () => setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("ddkker:close-overlay", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("ddkker:close-overlay", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const done = items.filter((i) => i.completed).length;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center min-h-[44px] px-4 rounded-md text-sm font-semibold border border-hairline bg-canvas text-ink hover:bg-surface-soft transition-colors"
      >
        목차 ({done}/{items.length})
      </button>

      {open && (
        <div className="fixed inset-0 z-[60]" data-sheet-open>
          <div
            className="absolute inset-0 bg-ink/50"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="강의 목차"
            className="absolute bg-canvas flex flex-col shadow-xl inset-x-0 bottom-0 max-h-[80vh] rounded-t-2xl md:inset-x-auto md:inset-y-0 md:right-0 md:bottom-auto md:max-h-none md:w-[380px] md:rounded-none pb-[env(safe-area-inset-bottom)]"
          >
            <div className="flex items-center justify-between px-5 py-3 border-b border-hairline">
              <h2 className="text-base font-semibold text-ink">목차</h2>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="닫기"
                className="min-h-[44px] min-w-[44px] text-xl text-muted"
              >
                ✕
              </button>
            </div>
            <ol className="overflow-y-auto divide-y divide-hairline">
              {items.map((it, idx) => (
                <li key={it.id}>
                  <Link
                    href={`/courses/${courseSlug}/lessons/${it.id}`}
                    onClick={() => setOpen(false)}
                    aria-current={it.id === currentId ? "page" : undefined}
                    className={`flex items-center gap-3 min-h-[44px] px-5 py-3 text-sm hover:bg-surface-soft ${
                      it.id === currentId ? "bg-surface-soft font-semibold text-primary" : "text-ink"
                    }`}
                  >
                    <span className="w-5 text-center shrink-0">
                      {it.completed ? "✓" : it.locked ? "🔒" : idx + 1}
                    </span>
                    <span className="min-w-0 break-words">{it.title}</span>
                  </Link>
                </li>
              ))}
            </ol>
          </div>
        </div>
      )}
    </>
  );
}
