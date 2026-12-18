"use client";

import { useState } from "react";
import { AppleLoginCancelled, nativeAppleSignIn } from "@/lib/native/apple";

/**
 * Sign in with Apple — iOS 앱에서만 보인다(<html class="is-ios"> 는 NativeRuntime 이 붙인다).
 * 다른 소셜 로그인과 같은 크기·위치로 둔다(App Store 심사 지침 4.8).
 */
export function AppleLoginButton({ next = "/" }: { next?: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick() {
    setBusy(true);
    setError(null);
    try {
      await nativeAppleSignIn("login");
      // 세션 쿠키는 이미 심어졌다 — 서버가 새 세션으로 다시 그리도록 통째로 이동한다.
      window.location.replace(next);
    } catch (e) {
      if (!(e instanceof AppleLoginCancelled)) {
        setError(e instanceof Error ? e.message : "Apple 로그인을 마치지 못했습니다.");
      }
      setBusy(false);
    }
  }

  return (
    <div className="hidden [.is-ios_&]:block">
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        className="flex items-center justify-center gap-3 w-full h-12 rounded-md bg-black text-white font-semibold text-sm active:opacity-80 disabled:opacity-60 transition-opacity"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M17.05 12.54c-.03-2.76 2.25-4.08 2.35-4.15-1.28-1.87-3.27-2.13-3.98-2.16-1.69-.17-3.3 1-4.16 1-.86 0-2.18-.97-3.59-.95-1.85.03-3.55 1.07-4.5 2.72-1.92 3.33-.49 8.26 1.38 10.96.91 1.32 2 2.81 3.43 2.76 1.38-.06 1.9-.89 3.56-.89 1.66 0 2.13.89 3.59.86 1.48-.03 2.42-1.35 3.33-2.68 1.05-1.53 1.48-3.02 1.5-3.1-.03-.01-2.88-1.1-2.91-4.37zM14.31 4.4c.76-.92 1.27-2.2 1.13-3.47-1.09.04-2.42.73-3.2 1.64-.7.81-1.32 2.11-1.15 3.36 1.22.09 2.46-.62 3.22-1.53z" />
        </svg>
        Apple로 로그인
      </button>
      {error && <p role="alert" className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
