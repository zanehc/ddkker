import { describe, expect, it } from "vitest";
import { appReturnHtml, isAppState, kakaoFailureTarget, newOAuthState } from "./app-return";
import { parseAuthCallback } from "@/lib/native/oauth";

const ORIGIN = "https://www.ddkker.com";

describe("OAuth state 의 앱 표시", () => {
  it("앱에서 시작한 로그인은 state 에 표시가 남는다 (쿠키가 사라져도 알 수 있게)", () => {
    expect(isAppState(newOAuthState(true))).toBe(true);
    expect(isAppState(newOAuthState(false))).toBe(false);
    expect(isAppState(null)).toBe(false);
    expect(newOAuthState(true)).not.toBe(newOAuthState(true));
  });
});

describe("kakaoFailureTarget", () => {
  it("앱에서 연 로그인이 실패·취소되면 웹 홈이 아니라 앱으로 돌려보낸다", () => {
    const t = kakaoFailureTarget({ origin: ORIGIN, isLink: false, inApp: true, reason: "kakao_auth_failed" });
    expect(t.kind).toBe("app");
    if (t.kind !== "app") return;
    // 앱이 이 주소를 '실패'로 읽을 수 있어야 한다
    expect(parseAuthCallback(t.deepLink)).toEqual({ kind: "error", message: "kakao_auth_failed" });
  });

  it("웹 로그인 실패는 홈으로, 연결 실패는 마이페이지로 (기존 동작)", () => {
    expect(kakaoFailureTarget({ origin: ORIGIN, isLink: false, inApp: false, reason: "kakao_state_mismatch" })).toEqual({
      kind: "redirect",
      url: "https://www.ddkker.com/?error=kakao_state_mismatch",
    });
    expect(kakaoFailureTarget({ origin: ORIGIN, isLink: true, inApp: false, reason: "kakao_state_mismatch" })).toEqual({
      kind: "redirect",
      url: "https://www.ddkker.com/mypage?link_error=kakao_failed",
    });
  });
});

describe("appReturnHtml", () => {
  it("성공·실패 안내 문구가 다르고, 복귀 주소를 안전하게 넣는다", () => {
    const ok = appReturnHtml('com.ddkker.app://auth-callback?ticket=a&next="><script>');
    expect(ok).toContain("로그인되었습니다");
    expect(ok).not.toContain('"><script>');
    const failed = appReturnHtml("com.ddkker.app://auth-callback?error=x", { failed: true });
    expect(failed).toContain("로그인하지 못했습니다");
    expect(failed).not.toContain("로그인되었습니다");
  });
});
