import "server-only";
import { adminClient } from "@/lib/server/admin-client";

/** 푸시 알림을 받을 기기 토큰(device_tokens) 등록·해제. 테이블은 서버 전용이다(012 마이그레이션). */

export type Device = { token: string; platform: "ios" | "android"; appVersion: string | null };

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (table: string) => any };

export function parseDevice(body: unknown): Device | null {
  const b = body as { token?: unknown; platform?: unknown; appVersion?: unknown } | null;
  if (!b || typeof b.token !== "string") return null;
  if (b.token.length < 20 || b.token.length > 4096) return null;
  if (b.platform !== "ios" && b.platform !== "android") return null;
  const appVersion = typeof b.appVersion === "string" && b.appVersion ? b.appVersion.slice(0, 20) : null;
  return { token: b.token, platform: b.platform, appVersion };
}

/** 이 기기를 이 사용자 것으로 등록한다. 토큰이 이미 있으면 주인·시각만 바꾼다(기기는 한 사람 것). */
export async function registerDevice(userId: string, d: Device, db: Db = adminClient): Promise<boolean> {
  const { error } = await db.from("device_tokens").upsert(
    {
      user_id: userId,
      token: d.token,
      platform: d.platform,
      app_version: d.appVersion,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "token" }
  );
  if (error) console.error("기기 등록 실패:", error.message);
  return !error;
}

/** 로그아웃: 이 사용자의 이 기기로 더 이상 알림이 가지 않게 한다. */
export async function unregisterDevice(userId: string, token: string, db: Db = adminClient): Promise<boolean> {
  const { error } = await db.from("device_tokens").delete().eq("token", token).eq("user_id", userId);
  if (error) console.error("기기 해제 실패:", error.message);
  return !error;
}
