import "server-only";
import { adminClient } from "@/lib/server/admin-client";
import { revokeAppleToken } from "@/lib/server/apple-auth";

/**
 * 계정 삭제 직전에 바깥 서비스와의 연결을 끊는 훅.
 * 모두 "되는 만큼" 한다 — 여기서 실패해도 탈퇴는 계속된다(사용자의 삭제 요청이 우선).
 * 남은 행은 사용자 삭제 때 FK CASCADE 로 함께 지워진다.
 */

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (table: string) => any };

/** Sign in with Apple 로 받은 토큰을 철회한다(App Store 심사 지침 5.1.1(v)). */
export async function revokeAppleOnDelete(
  userId: string,
  deps: { db: Db; revoke: (refreshToken: string) => Promise<boolean> } = {
    db: adminClient,
    revoke: revokeAppleToken,
  }
): Promise<void> {
  try {
    const { data, error } = await deps.db
      .from("apple_tokens")
      .select("refresh_token")
      .eq("user_id", userId)
      .maybeSingle();
    if (error) {
      console.error("Apple 토큰 조회 실패:", error.message);
      return;
    }
    if (!data?.refresh_token) return;
    const ok = await deps.revoke(data.refresh_token);
    if (!ok) console.error("Apple 토큰 철회 실패: user", userId);
  } catch (e) {
    console.error("Apple 토큰 철회 오류:", e);
  }
}

/** 이 사용자의 기기로 더 이상 푸시가 가지 않게 한다. */
export async function removeDeviceTokensOnDelete(userId: string, db: Db = adminClient): Promise<void> {
  try {
    const { error } = await db.from("device_tokens").delete().eq("user_id", userId);
    if (error) console.error("푸시 토큰 삭제 실패:", error.message);
  } catch (e) {
    console.error("푸시 토큰 삭제 오류:", e);
  }
}
