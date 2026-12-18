import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { adminClient } from "@/lib/server/admin-client";
import { removeDeviceTokensOnDelete, revokeAppleOnDelete } from "@/lib/server/deletion-hooks";

/**
 * 계정 삭제 전에 실행할 훅(Apple 토큰 revoke, 푸시 토큰 삭제 등).
 * 순서대로 실행하며 하나라도 실패하면 삭제를 중단한다.
 */
export const beforeDeleteHooks: Array<(userId: string) => Promise<void>> = [
  (userId) => revokeAppleOnDelete(userId),
  (userId) => removeDeviceTokensOnDelete(userId),
];

/**
 * 계정 삭제.
 * (1) beforeDeleteHooks 순차 실행
 * (2) profiles 개인정보 비움
 * (3) auth 사용자 삭제 (payments/enrollments/posts/comments는 FK SET NULL로 보존)
 * 어느 단계든 실패하면 throw 하고 이후 단계는 실행하지 않는다.
 */
export async function deleteAccount(
  userId: string,
  client: SupabaseClient = adminClient
): Promise<void> {
  for (const hook of beforeDeleteHooks) {
    await hook(userId);
  }

  const { error: scrubError } = await client
    .from("profiles")
    .update({
      display_name: "탈퇴한 회원",
      avatar_url: null,
      kakao_id: null,
      deleted_at: new Date().toISOString(),
    })
    .eq("id", userId);
  if (scrubError) {
    throw new Error(`profile scrub failed: ${scrubError.message}`);
  }

  const { error: deleteError } = await client.auth.admin.deleteUser(userId);
  if (deleteError) {
    throw new Error(`deleteUser failed: ${deleteError.message}`);
  }
}
