import { getKakaoLoginUrl, kakaoConfigured } from "@/lib/auth/kakao";
import { NextRequest, NextResponse } from "next/server";
import { safeNext } from "@/lib/auth/redirect";
import { isChallenge } from "@/lib/auth/app-ticket";
import crypto from "crypto";

/**
 * Kakao 로그인 시작 (2차 구현)
 * state cookie를 설정하고 카카오 인증 페이지로 리다이렉트
 */
export async function GET(request: NextRequest) {
  if (!kakaoConfigured()) {
    return NextResponse.redirect(new URL("/auth/login?error=auth", request.url));
  }
  // 연결 모드는 세션 확인이 필요한 별도 라우트에서 처리
  if (request.nextUrl.searchParams.get("mode") === "link") {
    return NextResponse.redirect(new URL("/api/auth/kakao/link", request.url));
  }

  // CSRF 방지용 state 생성
  const state = crypto.randomBytes(16).toString("hex");

  const loginUrl = getKakaoLoginUrl(state);

  const response = NextResponse.redirect(loginUrl);

  // state를 httpOnly secure 쿠키에 저장 (10분 유효)
  response.cookies.set("kakao_oauth_state", state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  // 로그인 모드: 이전 연결 시도의 mode 쿠키가 남아 있지 않도록 제거
  response.cookies.delete("kakao_oauth_mode");

  // 앱에서 연 로그인(?app=1&challenge=…): 끝나면 앱으로 돌려보낸다. 자세한 설명은 lib/auth/app-ticket.ts
  const challenge = request.nextUrl.searchParams.get("challenge");
  if (request.nextUrl.searchParams.get("app") === "1" && isChallenge(challenge)) {
    response.cookies.set("kakao_oauth_app", challenge, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 600,
      path: "/",
    });
  } else {
    response.cookies.delete("kakao_oauth_app");
  }

  // next 파라미터 저장 (로그인 후 돌아갈 경로)
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  response.cookies.set("kakao_oauth_next", next, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 600,
    path: "/",
  });

  return response;
}
