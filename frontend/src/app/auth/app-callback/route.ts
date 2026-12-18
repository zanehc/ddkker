import { NextRequest, NextResponse } from "next/server";
import { VERIFIER_COOKIE, appTicketSecret, verifyAppTicket } from "@/lib/auth/app-ticket";
import { safeNext } from "@/lib/auth/redirect";
import { adminClient } from "@/lib/server/admin-client";
import { signInOnResponse } from "@/lib/server/route-session";

/**
 * 앱 카카오 로그인의 마지막 단계. 앱 웹뷰가 복귀 주소의 티켓을 들고 온다.
 * 티켓 서명과, 로그인을 시작한 웹뷰만 가진 검증값 쿠키가 모두 맞아야 세션을 만든다
 * (lib/auth/app-ticket.ts).
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const next = safeNext(searchParams.get("next"));
  const fail = () => {
    const res = NextResponse.redirect(`${origin}/auth/login?error=auth`);
    res.cookies.delete(VERIFIER_COOKIE);
    return res;
  };

  const userId = verifyAppTicket(
    searchParams.get("ticket") ?? "",
    request.cookies.get(VERIFIER_COOKIE)?.value,
    appTicketSecret()
  );
  if (!userId) return fail();

  const { data } = await adminClient.auth.admin.getUserById(userId);
  const email = data?.user?.email;
  if (!email) return fail();

  const response = NextResponse.redirect(`${origin}${next}`);
  if (!(await signInOnResponse(request, response, email))) return fail();
  response.cookies.delete(VERIFIER_COOKIE);
  return response;
}
