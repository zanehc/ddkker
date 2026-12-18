import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { adminClient } from "@/lib/server/admin-client";
import { safeNext } from "@/lib/auth/redirect";
import { NextRequest, NextResponse } from "next/server";

const ALLOWED_PROVIDERS = ["google", "kakao", "email", "apple"] as const;

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const next = safeNext(searchParams.get("next"));

  if (code || (tokenHash && type === "magiclink")) {
    const response = NextResponse.redirect(`${origin}${next}`);
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
            cookiesToSet.forEach(({ name, value }) =>
              request.cookies.set(name, value)
            );
            cookiesToSet.forEach(({ name, value, options }) =>
              response.cookies.set(name, value, options)
            );
          },
        },
      }
    );

    const { data, error } = tokenHash
      ? await supabase.auth.verifyOtp({ type: "magiclink", token_hash: tokenHash })
      : await supabase.auth.exchangeCodeForSession(code!);

    if (!error && data.user) {
      const user = data.user;

      // 프로필 폴백 (trigger 실패 대비)
      // admin.createUser로 만든 카카오 사용자는 app_metadata.provider가 'email'이므로 user_metadata를 우선
      const metaProvider = user.user_metadata?.provider;
      const rawProvider =
        metaProvider === "kakao" ? "kakao" : user.app_metadata?.provider ?? metaProvider;
      const provider = (ALLOWED_PROVIDERS as readonly string[]).includes(rawProvider)
        ? rawProvider
        : null;

      const { data: existing } = await adminClient
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();

      if (existing) {
        // 기존 사용자: display_name·avatar_url은 덮어쓰지 않고 provider만 갱신
        if (provider) {
          await adminClient
            .from("profiles")
            .update({ provider, updated_at: new Date().toISOString() })
            .eq("id", user.id);
        }
      } else {
        const displayName =
          user.user_metadata?.full_name ??
          user.user_metadata?.name ??
          user.email ??
          "사용자";
        await adminClient.from("profiles").upsert(
          {
            id: user.id,
            display_name: displayName,
            avatar_url: user.user_metadata?.avatar_url ?? null,
            ...(provider ? { provider } : {}),
            updated_at: new Date().toISOString(),
          },
          { onConflict: "id" }
        );
      }

      return response;
    }
  }

  // 오류 발생 시 홈으로 리다이렉트
  return NextResponse.redirect(`${origin}/?error=auth`);
}
