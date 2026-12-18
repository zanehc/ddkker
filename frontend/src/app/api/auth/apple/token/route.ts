import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/server/admin-client";
import { exchangeAppleCode } from "@/lib/server/apple-auth";
import { createClient } from "@/lib/supabase/server";

/**
 * Sign in with Apple 직후 앱이 부른다(로그인 필수).
 *   - 인가 코드를 refresh token 으로 바꿔 보관한다 → 계정 삭제 때 Apple 연결을 끊는 데 쓴다
 *   - Apple 은 이름을 첫 로그인 때 한 번만 준다 → 프로필 이름이 비어 있을 때만 채운다
 */
export async function POST(req: NextRequest) {
  const supabase = createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "로그인 필요" }, { status: 401 });

  const body = await req.json().catch(() => null);
  const code = typeof body?.authorizationCode === "string" ? body.authorizationCode.slice(0, 2048) : "";
  const name = typeof body?.name === "string" ? body.name.trim().slice(0, 40) : "";
  const isLogin = body?.mode !== "link";

  // 프로필 정리: 트리거는 provider 를 모르면 'google' 로 넣고, 이름이 없으면 비워 둔다.
  const { data: profile } = await adminClient
    .from("profiles")
    .select("display_name")
    .eq("id", user.id)
    .maybeSingle();
  const current = profile?.display_name ?? "";
  const nameMissing = !current || current === user.email || current === "사용자";
  const patch: Record<string, string> = {};
  if (isLogin && user.app_metadata?.provider === "apple") patch.provider = "apple";
  if (nameMissing) patch.display_name = name || "Apple 사용자";
  if (Object.keys(patch).length > 0) {
    await adminClient
      .from("profiles")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("id", user.id);
  }

  let stored = false;
  if (code) {
    const refreshToken = await exchangeAppleCode(code);
    if (refreshToken) {
      const { error } = await adminClient
        .from("apple_tokens")
        .upsert({ user_id: user.id, refresh_token: refreshToken }, { onConflict: "user_id" });
      if (error) console.error("Apple 토큰 저장 실패:", error.message);
      stored = !error;
    }
  }
  return NextResponse.json({ ok: true, stored });
}
