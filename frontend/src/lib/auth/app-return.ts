import crypto from "crypto";
import { AUTH_CALLBACK } from "@/lib/native/oauth";

/**
 * 앱에서 연(시스템 브라우저) 로그인을 앱으로 돌려보내는 일.
 * 성공이든 실패든 브라우저에 웹사이트를 남겨 두지 않는다 — 그 브라우저는 앱이 아니라서
 * 앱에서 감춘 화면(가격·구매)이 보이고, 사용자는 앱으로 돌아갈 길을 잃는다.
 */

const APP_STATE_PREFIX = "app.";

/** CSRF 방지용 state. 앱에서 시작한 로그인은 표시를 남긴다(쿠키가 사라져도 앱 흐름임을 알 수 있게). */
export function newOAuthState(inApp: boolean): string {
  return (inApp ? APP_STATE_PREFIX : "") + crypto.randomBytes(16).toString("hex");
}

export function isAppState(state: string | null | undefined): boolean {
  return !!state && state.startsWith(APP_STATE_PREFIX);
}

export type FailureTarget = { kind: "app"; deepLink: string } | { kind: "redirect"; url: string };

/** 카카오 로그인이 실패·취소됐을 때 보낼 곳. */
export function kakaoFailureTarget(p: { origin: string; isLink: boolean; inApp: boolean; reason: string }): FailureTarget {
  if (p.inApp) {
    return { kind: "app", deepLink: `${AUTH_CALLBACK}?${new URLSearchParams({ error: p.reason }).toString()}` };
  }
  return {
    kind: "redirect",
    url: p.isLink ? `${p.origin}/mypage?link_error=kakao_failed` : `${p.origin}/?error=${encodeURIComponent(p.reason)}`,
  };
}

/**
 * 앱으로 돌아가는 화면. 바로 앱을 열어 보고, 브라우저가 막으면 버튼을 누르게 한다
 * (사용자가 누른 이동은 막히지 않는다).
 */
export function appReturnHtml(deepLink: string, { failed = false }: { failed?: boolean } = {}): string {
  const attr = deepLink.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const heading = failed ? "로그인하지 못했습니다" : "로그인되었습니다";
  const body = failed
    ? "앱으로 돌아가 다시 시도해 주세요. 자동으로 넘어가지 않으면 아래 버튼을 눌러 주세요."
    : "앱으로 돌아갑니다. 자동으로 넘어가지 않으면 아래 버튼을 눌러 주세요.";
  return `<!DOCTYPE html>
<html lang="ko">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="robots" content="noindex">
<title>앱으로 돌아가기 - 딸깍테크닉</title>
<style>
  html, body { height: 100%; margin: 0; }
  body { display: flex; align-items: center; justify-content: center; padding: 24px; box-sizing: border-box;
    font-family: -apple-system, "Apple SD Gothic Neo", "Noto Sans KR", Roboto, sans-serif;
    background: #faf9f5; color: #141413; text-align: center; }
  h1 { font-size: 20px; margin: 0 0 8px; }
  p { font-size: 15px; line-height: 1.6; color: #6c6a64; margin: 0 0 24px; word-break: keep-all; }
  a { display: inline-flex; align-items: center; justify-content: center; min-width: 200px; height: 48px;
    border-radius: 10px; background: #5B4FD9; color: #fff; font-size: 16px; font-weight: 700; text-decoration: none; }
</style>
</head>
<body>
  <div>
    <h1>${heading}</h1>
    <p>${body}</p>
    <a id="go" href="${attr}">앱으로 돌아가기</a>
  </div>
  <script>location.replace(document.getElementById("go").href);</script>
</body>
</html>`;
}
