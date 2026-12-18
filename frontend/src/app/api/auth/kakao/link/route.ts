import { getKakaoLoginUrl, kakaoConfigured } from "@/lib/auth/kakao";
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import crypto from "crypto";

/**
 * 카카오 연결 시작 (로그인 상태 전용).
 * 세션이 없으면 로그인 화면으로 보낸다. 사용자 생성/세션 발급은 하지 않는다.
 */
export async function GET(request: NextRequest) {
  if (!kakaoConfigured()) {
    return NextResponse.redirect(new URL("/mypage?link_error=unavailable", request.url));
  }
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.redirect(new URL("/auth/login?next=/mypage", request.url));
  }

  const state = crypto.randomBytes(16).toString("hex");
  const response = NextResponse.redirect(getKakaoLoginUrl(state));
  const opts = {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    maxAge: 600,
    path: "/",
  };
  response.cookies.set("kakao_oauth_state", state, opts);
  response.cookies.set("kakao_oauth_next", "/mypage", opts);
  response.cookies.set("kakao_oauth_mode", "link", opts);
  return response;
}
