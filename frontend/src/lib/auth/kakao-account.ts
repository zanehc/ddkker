/** 테스트에서 가짜로 만들 수 있도록 필요한 메서드만 요구하는 최소 인터페이스 */
export interface KakaoLookupDb {
  from(table: "profiles"): {
    select(columns: string): {
      eq(
        column: string,
        value: string
      ): {
        maybeSingle(): PromiseLike<{
          data: { id: string } | null;
          error: unknown;
        }>;
      };
    };
  };
  rpc(
    fn: "find_user_id_by_email",
    args: { p_email: string }
  ): PromiseLike<{ data: string | null; error: unknown }>;
}

/**
 * 카카오 사용자에 대응하는 기존 auth user id를 찾는다.
 * 1) profiles.kakao_id 일치  2) 이메일이 있으면 find_user_id_by_email RPC
 */
export async function findKakaoUserId(
  db: KakaoLookupDb,
  kakaoId: string,
  email: string | null
): Promise<string | null> {
  const { data: profile } = await db
    .from("profiles")
    .select("id")
    .eq("kakao_id", kakaoId)
    .maybeSingle();
  if (profile?.id) return profile.id;

  if (!email) return null;
  const { data: userId } = await db.rpc("find_user_id_by_email", { p_email: email });
  return userId ?? null;
}

/** 카카오 이메일은 검증된 경우에만 계정 연결/로그인에 사용 (미검증 이메일로 기존 계정 탈취 방지) */
export function trustedKakaoEmail(
  account:
    | { email?: string; is_email_valid?: boolean; is_email_verified?: boolean }
    | null
    | undefined
): string | null {
  if (!account?.email) return null;
  if (account.is_email_verified !== true) return null;
  if (account.is_email_valid === false) return null;
  return account.email;
}

export type KakaoLinkDecision = "link" | "already-linked" | "move" | "conflict";

/**
 * 로그인 상태에서 카카오를 연결할 때의 처리 결정.
 * - 소유자 없음: 연결 / 이미 내 계정: 변경 없음
 * - 다른 사용자 소유: 그 사용자에게 수강·결제가 없으면 이동, 있으면 충돌(오류)
 */
export function decideKakaoLink(args: {
  currentUserId: string;
  ownerUserId: string | null;
  ownerHasPurchases: boolean;
}): KakaoLinkDecision {
  const { currentUserId, ownerUserId, ownerHasPurchases } = args;
  if (!ownerUserId) return "link";
  if (ownerUserId === currentUserId) return "already-linked";
  return ownerHasPurchases ? "conflict" : "move";
}
