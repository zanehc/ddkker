"use client";

import { useState } from "react";
import { useCloseOverlay } from "@/lib/native/use-close-overlay";
import { createClient } from "@/lib/supabase/client";

export function DeleteAccountSection() {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  useCloseOverlay(open, () => setOpen(false));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onDelete() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: "탈퇴" }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "탈퇴 처리에 실패했습니다.");
      }
      try {
        await createClient().auth.signOut({ scope: "local" });
      } catch {
        // 서버에서 이미 쿠키를 제거했으므로 무시
      }
      window.location.href = "/";
    } catch (e) {
      setError(e instanceof Error ? e.message : "탈퇴 처리에 실패했습니다.");
      setBusy(false);
      setOpen(false);
    }
  }

  return (
    <div className="bg-surface-card border border-hairline rounded-lg p-6 shadow-sm">
      <h3 className="text-title-md font-bold text-ink mb-4 pb-2 border-b border-hairline">
        회원 탈퇴
      </h3>
      <div className="text-sm text-body space-y-2 mb-4">
        <p>
          <strong>삭제되는 정보:</strong> 이름, 프로필 사진, 이메일 등 로그인 계정 정보, 소셜 로그인 연동 정보.
        </p>
        <p>
          <strong>보존되는 정보:</strong> 결제·수강 기록은 전자상거래법에 따라 5년간 보관되며 계정과의 연결만 끊어집니다.
          작성한 게시글·댓글은 삭제되지 않고 작성자가 &quot;탈퇴한 회원&quot;으로 표시됩니다.
        </p>
        <p className="text-muted">탈퇴하면 계정과 수강 권한을 복구할 수 없습니다.</p>
      </div>
      <label htmlFor="delete-confirm" className="block text-xs text-muted mb-1">
        계속하려면 입력창에 <strong>탈퇴</strong>를 입력하세요.
      </label>
      <input
        id="delete-confirm"
        value={text}
        onChange={(e) => setText(e.target.value)}
        className="w-full min-h-[44px] px-3 text-base border border-hairline rounded-md bg-canvas text-ink mb-3"
        autoComplete="off"
      />
      {error && <p className="text-sm text-red-600 mb-3" role="alert">{error}</p>}
      <button
        type="button"
        disabled={text !== "탈퇴" || busy}
        onClick={() => setOpen(true)}
        className="min-h-[44px] px-4 rounded-md bg-red-600 text-white text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
      >
        회원 탈퇴
      </button>

      {open && (
        <div
          className="fixed inset-0 z-[70] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
        >
          <div className="bg-surface-card rounded-lg p-6 max-w-sm w-full shadow-lg">
            <p className="text-ink font-semibold mb-2">정말 탈퇴하시겠습니까?</p>
            <p className="text-sm text-muted mb-4">이 작업은 되돌릴 수 없습니다.</p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                disabled={busy}
                onClick={() => setOpen(false)}
                className="min-h-[44px] px-4 rounded-md border border-hairline text-sm text-ink"
              >
                취소
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={onDelete}
                className="min-h-[44px] px-4 rounded-md bg-red-600 text-white text-sm font-semibold disabled:opacity-50"
              >
                {busy ? "처리 중..." : "탈퇴하기"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
