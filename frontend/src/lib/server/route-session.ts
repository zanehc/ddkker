import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/server/admin-client";

/** 라우트 핸들러용 Supabase 클라이언트. 세션 쿠키를 주어진 응답에 심는다. */
export function createRouteClient(request: NextRequest, response: NextResponse) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );
}

/**
 * 이미 본인 확인이 끝난 사용자(이메일)의 세션을 이 응답에 심는다.
 * 매직링크 토큰을 서버 안에서 발급하고 바로 써서, 토큰이 주소로 나가지 않게 한다.
 */
export async function signInOnResponse(
  request: NextRequest,
  response: NextResponse,
  email: string
): Promise<boolean> {
  const { data, error } = await adminClient.auth.admin.generateLink({ type: "magiclink", email });
  const tokenHash = data?.properties?.hashed_token;
  if (error || !tokenHash) return false;
  const supabase = createRouteClient(request, response);
  const { data: session, error: verifyError } = await supabase.auth.verifyOtp({
    type: "magiclink",
    token_hash: tokenHash,
  });
  return !verifyError && !!session.user;
}
