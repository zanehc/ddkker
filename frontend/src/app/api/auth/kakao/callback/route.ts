import { exchangeKakaoCode } from "@/lib/auth/kakao";
import { createClient } from "@/lib/supabase/server";
import { decideKakaoLink, findKakaoUserId, trustedKakaoEmail, type KakaoLookupDb } from "@/lib/auth/kakao-account";
import { safeNext } from "@/lib/auth/redirect";
import { adminClient } from "@/lib/server/admin-client";
import { appTicketSecret, isChallenge, signAppTicket } from "@/lib/auth/app-ticket";
import { signInOnResponse } from "@/lib/server/route-session";
import { AUTH_CALLBACK } from "@/lib/native/oauth";
import { NextRequest, NextResponse } from "next/server";

function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete("kakao_oauth_state");
  response.cookies.delete("kakao_oauth_next");
  response.cookies.delete("kakao_oauth_mode");
  response.cookies.delete("kakao_oauth_app");
  return response;
}

/** 로그인된 사용자에게 카카오 계정을 연결 (사용자 생성·매직링크 발급 없음) */
async function handleLink(origin: string, code: string): Promise<NextResponse> {
  const done = (path: string) => clearOAuthCookies(NextResponse.redirect(`${origin}${path}`));

  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return done("/auth/login?next=/mypage");

  try {
    const { user: kakaoUser } = await exchangeKakaoCode(code);
    const kakaoId = kakaoUser.id.toString();

    const { data: owner } = await adminClient
      .from("profiles")
      .select("id")
      .eq("kakao_id", kakaoId)
      .maybeSingle();
    const ownerUserId = owner?.id ?? null;

    let ownerHasPurchases = false;
    if (ownerUserId && ownerUserId !== user.id) {
      const [enr, pay] = await Promise.all([
        adminClient.from("enrollments").select("id", { count: "exact", head: true }).eq("user_id", ownerUserId),
        adminClient.from("payments").select("id", { count: "exact", head: true }).eq("user_id", ownerUserId),
      ]);
      if (enr.error || pay.error) throw new Error("수강·결제 조회 실패");
      ownerHasPurchases = (enr.count ?? 0) > 0 || (pay.count ?? 0) > 0;
    }

    const decision = decideKakaoLink({ currentUserId: user.id, ownerUserId, ownerHasPurchases });
    if (decision === "conflict") return done("/mypage?link_error=kakao_in_use");
    if (decision === "already-linked") return done("/mypage?linked=kakao");

    if (decision === "move") {
      const { error: clearErr } = await adminClient
        .from("profiles")
        .update({ kakao_id: null })
        .eq("id", ownerUserId!);
      if (clearErr) throw clearErr;
    }
    const { error: setErr } = await adminClient
      .from("profiles")
      .update({ kakao_id: kakaoId })
      .eq("id", user.id);
    if (setErr) throw setErr;

    return done("/mypage?linked=kakao");
  } catch (error) {
    console.error("카카오 연결 오류:", error);
    return done("/mypage?link_error=kakao_failed");
  }
}

/**
 * 앱으로 돌아가는 화면. 바로 앱을 열어 보고, 브라우저가 막으면 버튼을 누르게 한다
 * (사용자가 누른 이동은 막히지 않는다).
 */
function appReturnPage(deepLink: string): NextResponse {
  const attr = deepLink.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  const html = `<!DOCTYPE html>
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
    <h1>로그인되었습니다</h1>
    <p>앱으로 돌아갑니다. 자동으로 넘어가지 않으면 아래 버튼을 눌러 주세요.</p>
    <a id="go" href="${attr}">앱으로 돌아가기</a>
  </div>
  <script>location.replace(document.getElementById("go").href);</script>
</body>
</html>`;
  return new NextResponse(html, {
    status: 200,
    headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
  });
}

/**
 * Kakao OAuth 콜백 (2차 구현)
 * service role로 사용자 생성/조회 후 Supabase 세션 생성
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const state = searchParams.get("state");

  // state 쿠키 검증 (CSRF 방지)
  const savedState = request.cookies.get("kakao_oauth_state")?.value;
  const next = safeNext(request.cookies.get("kakao_oauth_next")?.value);

  const isLink = request.cookies.get("kakao_oauth_mode")?.value === "link";
  const appChallenge = request.cookies.get("kakao_oauth_app")?.value;

  if (!code || !state || state !== savedState) {
    return clearOAuthCookies(
      NextResponse.redirect(
        isLink ? `${origin}/mypage?link_error=kakao_failed` : `${origin}/?error=kakao_state_mismatch`
      )
    );
  }

  if (isLink) return handleLink(origin, code);

  try {
    const { user: kakaoUser } = await exchangeKakaoCode(code);

    const kakaoId = kakaoUser.id.toString();
    const kakaoEmail = trustedKakaoEmail(kakaoUser.kakao_account);
    const displayName = kakaoUser.kakao_account?.profile?.nickname ?? "카카오 사용자";
    const avatarUrl = kakaoUser.kakao_account?.profile?.profile_image_url ?? null;

    // 내부 이메일: 실제 이메일이 없으면 가짜 이메일 사용
    const internalEmail = kakaoEmail ?? `kakao_${kakaoId}@ddkker.local`;

    // 기존 사용자 조회: kakao_id 우선, 이메일 RPC 폴백 (listUsers 사용 안 함)
    const existingId = await findKakaoUserId(
      adminClient as unknown as KakaoLookupDb,
      kakaoId,
      internalEmail
    );

    let userId: string;
    let loginEmail = internalEmail;

    if (existingId) {
      userId = existingId;
      const { data: existing } = await adminClient.auth.admin.getUserById(userId);
      if (!existing?.user?.email) {
        throw new Error("기존 카카오 사용자의 이메일 조회 실패");
      }
      loginEmail = existing.user.email;

      // kakao_id가 비어 있으면 채움 (표시 이름·아바타는 덮어쓰지 않음)
      await adminClient
        .from("profiles")
        .update({ kakao_id: kakaoId, provider: "kakao" })
        .eq("id", userId)
        .is("kakao_id", null);
    } else {
      // 신규 사용자 생성
      const { data: newUser, error: createError } =
        await adminClient.auth.admin.createUser({
          email: internalEmail,
          email_confirm: true,
          user_metadata: {
            full_name: displayName,
            avatar_url: avatarUrl,
            provider: "kakao",
            kakao_id: kakaoId,
          },
        });

      if (createError || !newUser.user) {
        throw new Error(`카카오 사용자 생성 실패: ${createError?.message}`);
      }

      userId = newUser.user.id;

      await adminClient.from("profiles").upsert(
        {
          id: userId,
          display_name: displayName,
          avatar_url: avatarUrl,
          provider: "kakao",
          kakao_id: kakaoId,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" }
      );
    }

    // 앱에서 연 로그인: 세션은 앱 웹뷰에서 만들어야 한다. 서명한 티켓을 들려 앱으로 돌려보낸다.
    if (isChallenge(appChallenge)) {
      const ticket = signAppTicket({ uid: userId, challenge: appChallenge }, appTicketSecret());
      const qs = new URLSearchParams({ ticket, next });
      return clearOAuthCookies(appReturnPage(`${AUTH_CALLBACK}?${qs.toString()}`));
    }

    // 웹: 이 응답에 바로 세션을 심는다(토큰을 주소에 싣지 않는다).
    const response = NextResponse.redirect(`${origin}${next}`);
    if (!(await signInOnResponse(request, response, loginEmail))) {
      throw new Error("세션 생성 실패");
    }
    return clearOAuthCookies(response);
  } catch (error) {
    console.error("카카오 콜백 오류:", error);
    return clearOAuthCookies(NextResponse.redirect(`${origin}/?error=kakao_auth_failed`));
  }
}
