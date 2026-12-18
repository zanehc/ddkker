"use client";

import { useState } from "react";
import { useCloseOverlay } from "@/lib/native/use-close-overlay";
import { useRouter } from "next/navigation";
import { REPORT_REASONS } from "@/lib/moderation";
import type { ReportReason, ReportTargetType } from "@/types";

interface Props {
  targetType: ReportTargetType;
  targetId: number;
  /** 작성자 id. null(탈퇴자)이면 차단 항목 숨김 */
  authorId: string | null;
  /** 로그인한 사용자 id (비로그인이면 null) */
  currentUserId: string | null;
}

/** 글·댓글 우측 ⋯ 메뉴: 신고하기 / 이 사용자 차단. 본인 글에는 렌더하지 않는다. */
export function ReportBlockMenu({ targetType, targetId, authorId, currentUserId }: Props) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reporting, setReporting] = useState(false);
  useCloseOverlay(reporting, () => setReporting(false));
  const [reason, setReason] = useState<ReportReason>("spam");
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  if (currentUserId && authorId === currentUserId) return null;

  function requireLogin(): boolean {
    if (currentUserId) return true;
    router.push(`/auth/login?next=${encodeURIComponent(window.location.pathname)}`);
    return false;
  }

  async function submitReport() {
    setBusy(true);
    try {
      const res = await fetch("/api/reports", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ targetType, targetId, reason, detail }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setNotice(data.duplicate ? "이미 신고한 항목입니다." : "신고가 접수되었습니다.");
        setReporting(false);
      } else {
        setNotice(data.error ?? "신고 접수에 실패했습니다.");
      }
    } finally {
      setBusy(false);
    }
  }

  async function block() {
    if (!authorId) return;
    if (!window.confirm("이 사용자를 차단할까요? 이 사용자의 글과 댓글이 보이지 않게 됩니다.")) return;
    setBusy(true);
    try {
      const res = await fetch("/api/blocks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: authorId }),
      });
      if (res.ok) {
        setOpen(false);
        router.refresh();
      } else {
        setNotice("차단에 실패했습니다.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="relative inline-block">
      <button
        type="button"
        aria-label="더보기"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          e.preventDefault();
          e.stopPropagation();
          setOpen((v) => !v);
          setNotice(null);
        }}
        className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center text-muted hover:text-ink"
      >
        ⋯
      </button>

      {open && !reporting && (
        <div
          role="menu"
          className="absolute right-0 top-full z-30 w-44 rounded-lg border border-hairline bg-canvas shadow-lg py-1"
        >
          <button
            role="menuitem"
            type="button"
            onClick={() => requireLogin() && setReporting(true)}
            className="block w-full text-left px-4 py-3 text-sm text-ink hover:bg-surface-soft"
          >
            신고하기
          </button>
          {authorId && (
            <button
              role="menuitem"
              type="button"
              disabled={busy}
              onClick={() => requireLogin() && block()}
              className="block w-full text-left px-4 py-3 text-sm text-ink hover:bg-surface-soft"
            >
              이 사용자 차단
            </button>
          )}
          {notice && <p className="px-4 py-2 text-xs text-muted">{notice}</p>}
        </div>
      )}

      {reporting && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/40 p-4">
          <div role="dialog" aria-modal="true" className="w-full max-w-sm rounded-xl bg-canvas p-5">
            <h3 className="text-base font-semibold text-ink mb-3">신고하기</h3>
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="w-full h-11 px-3 mb-3 rounded-md border border-hairline bg-canvas text-base"
            >
              {(Object.keys(REPORT_REASONS) as ReportReason[]).map((r) => (
                <option key={r} value={r}>
                  {REPORT_REASONS[r]}
                </option>
              ))}
            </select>
            <textarea
              value={detail}
              onChange={(e) => setDetail(e.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="상세 내용 (선택)"
              className="w-full px-3 py-2 mb-3 rounded-md border border-hairline bg-canvas text-base resize-none"
            />
            {notice && <p className="text-xs text-red-600 mb-2">{notice}</p>}
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setReporting(false);
                  setOpen(false);
                }}
                className="min-h-[44px] px-4 rounded-md border border-hairline text-sm"
              >
                취소
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={submitReport}
                className="min-h-[44px] px-4 rounded-md bg-primary text-white text-sm font-semibold disabled:opacity-50"
              >
                신고 접수
              </button>
            </div>
          </div>
        </div>
      )}
    </span>
  );
}
