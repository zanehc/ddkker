"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { isNative } from "@/lib/native/bridge";
import { startNativeGoogleLink } from "@/lib/native/login";
import { AppleLoginCancelled, nativeAppleSignIn } from "@/lib/native/apple";

const KAKAO_IN_USE = "이미 다른 계정에 연결된 카카오 계정입니다. 해당 계정으로 로그인해 주세요.";

interface Props {
  /** user.identities의 provider 목록 (email, google, apple ...) */
  identities: string[];
  kakaoLinked: boolean;
  /** 카카오 로그인이 설정된 환경인가. 아니면 (이미 연결된 경우를 빼고) 카카오 줄을 숨긴다. */
  kakaoEnabled: boolean;
  linkError: string | null;
  linked: string | null;
}

export function LinkedAccounts({ identities, kakaoLinked, kakaoEnabled, linkError, linked }: Props) {
  const [error, setError] = useState<string | null>(null);
  const googleLinked = identities.includes("google");
  const emailLinked = identities.includes("email");
  const appleLinked = identities.includes("apple");

  async function linkGoogle() {
    setError(null);
    if (isNative()) {
      try {
        await startNativeGoogleLink("/mypage");
      } catch {
        setError("Google 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
      }
      return;
    }
    const supabase = createClient();
    const { error: err } = await supabase.auth.linkIdentity({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=/mypage` },
    });
    if (err) setError("Google 연결에 실패했습니다. 잠시 후 다시 시도해 주세요.");
  }

  async function linkApple() {
    setError(null);
    try {
      await nativeAppleSignIn("link");
      window.location.replace("/mypage");
    } catch (e) {
      if (!(e instanceof AppleLoginCancelled)) {
        setError(e instanceof Error ? e.message : "Apple 연결에 실패했습니다.");
      }
    }
  }

  const rows: { key: string; label: string; linked: boolean; action?: () => void; href?: string }[] = [
    { key: "email", label: "이메일", linked: emailLinked },
    { key: "google", label: "Google", linked: googleLinked, action: linkGoogle },
  ];
  if (kakaoEnabled || kakaoLinked) {
    rows.push({ key: "kakao", label: "카카오", linked: kakaoLinked, href: "/api/auth/kakao?mode=link" });
  }
  // Apple 연결은 iOS 앱에서만 할 수 있다. 이미 연결돼 있으면 어디서나 표시한다.
  rows.push({ key: "apple", label: "Apple", linked: appleLinked, action: linkApple });

  const message =
    linkError === "kakao_in_use"
      ? KAKAO_IN_USE
      : linkError
        ? "연결에 실패했습니다. 잠시 후 다시 시도해 주세요."
        : error;

  return (
    <div className="bg-surface-card border border-hairline rounded-lg p-6 shadow-sm">
      <h3 className="text-title-md font-bold text-ink mb-1 pb-2 border-b border-hairline">
        로그인 방식 연결
      </h3>
      <p className="text-xs text-muted mb-4 mt-3">
        여러 로그인 방식을 연결하면 어떤 방식으로 로그인해도 같은 계정으로 들어옵니다.
      </p>
      {message && (
        <p role="alert" className="mb-3 text-sm text-red-600">{message}</p>
      )}
      {!message && linked === "kakao" && (
        <p className="mb-3 text-sm text-primary">카카오 계정이 연결되었습니다.</p>
      )}
      <ul className="flex flex-col divide-y divide-hairline">
        {rows.map((r) => (
          <li
            key={r.key}
            className={
              r.key === "apple" && !r.linked
                ? "hidden [.is-ios_&]:flex items-center justify-between py-3 min-h-[44px]"
                : "flex items-center justify-between py-3 min-h-[44px]"
            }
          >
            <span className="text-sm text-ink">{r.label}</span>
            {r.linked ? (
              <span className="text-xs font-semibold text-primary">연결됨</span>
            ) : r.href ? (
              <>
                <a
                  href={r.href}
                  className="inline-flex items-center min-h-[44px] px-3 text-xs font-semibold text-primary hover:underline [.is-native-app_&]:hidden"
                >
                  연결하기
                </a>
                {/* 앱: 카카오 연결은 로그인된 브라우저가 필요해 웹에서만 된다 */}
                <span className="hidden [.is-native-app_&]:inline text-xs text-muted">웹사이트에서 연결</span>
              </>
            ) : r.action ? (
              <button
                type="button"
                onClick={r.action}
                className="min-h-[44px] px-3 text-xs font-semibold text-primary hover:underline"
              >
                연결하기
              </button>
            ) : null}
          </li>
        ))}
      </ul>
    </div>
  );
}
