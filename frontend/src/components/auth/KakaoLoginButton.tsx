"use client";

import { isNative } from "@/lib/native/bridge";
import { startNativeKakaoLogin } from "@/lib/native/login";
import { showToast } from "@/lib/toast";

export function KakaoLoginButton({ next = "/" }: { next?: string }) {
  async function onClick(e: React.MouseEvent<HTMLAnchorElement>) {
    if (!isNative()) return; // 웹은 링크 그대로 이동
    e.preventDefault();
    try {
      await startNativeKakaoLogin(next);
    } catch {
      showToast("로그인을 시작하지 못했습니다. 다시 시도해 주세요.");
    }
  }

  return (
    <a
      href={`/api/auth/kakao?next=${encodeURIComponent(next)}`}
      onClick={onClick}
      className="flex items-center justify-center gap-3 w-full h-12 rounded-md bg-[#FEE500] text-[#191919] font-semibold text-sm hover:bg-[#F0D800] transition-colors"
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true">
        <path
          d="M10 2C5.582 2 2 4.91 2 8.5c0 2.28 1.47 4.28 3.7 5.46L4.9 17.1a.4.4 0 0 0 .58.44L9.2 15.1c.26.02.53.04.8.04 4.418 0 8-2.91 8-6.5S14.418 2 10 2Z"
          fill="#191919"
        />
      </svg>
      카카오로 로그인
    </a>
  );
}
