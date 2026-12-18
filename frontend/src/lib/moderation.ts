import type { SupabaseClient } from "@supabase/supabase-js";
import type { ReportReason, ReportTargetType } from "@/types";

export const REPORT_REASONS: Record<ReportReason, string> = {
  spam: "스팸·광고",
  abuse: "욕설·괴롭힘",
  sexual: "음란·선정적 내용",
  illegal: "불법 정보",
  other: "기타",
};

export const REPORT_TARGET_TYPES: readonly ReportTargetType[] = [
  "post",
  "comment",
  "lesson_comment",
];

export function isReportReason(v: unknown): v is ReportReason {
  return typeof v === "string" && Object.prototype.hasOwnProperty.call(REPORT_REASONS, v);
}

export function isReportTargetType(v: unknown): v is ReportTargetType {
  return typeof v === "string" && (REPORT_TARGET_TYPES as readonly string[]).includes(v);
}

/** 신고 대상 유형 → 테이블 */
export const TARGET_TABLE: Record<ReportTargetType, string> = {
  post: "posts",
  comment: "comments",
  lesson_comment: "lesson_comments",
};

/**
 * 차단한 사용자의 항목을 제거한다. user_id가 null(탈퇴자)인 항목은 유지.
 * 차단 목록이 비어 있으면 원본 배열을 그대로 반환한다.
 */
export function filterBlocked<T extends { user_id: string | null }>(
  items: T[],
  blockedIds: ReadonlySet<string>
): T[] {
  if (blockedIds.size === 0) return items;
  return items.filter((i) => i.user_id === null || !blockedIds.has(i.user_id));
}

/** 현재 사용자가 차단한 id 집합. 비로그인이면 빈 Set. */
export async function getBlockedIds(
  supabase: SupabaseClient,
  userId: string | null | undefined
): Promise<Set<string>> {
  if (!userId) return new Set();
  const { data } = await supabase.from("user_blocks").select("blocked_id").eq("blocker_id", userId);
  return new Set(((data ?? []) as { blocked_id: string }[]).map((r) => r.blocked_id));
}

/** 마이페이지 '차단한 사용자' 목록: 최근에 차단한 사람이 위. 이름이 없어도 해제할 수 있게 남긴다. */
export function blockedUserList(
  blocks: { blocked_id: string; created_at: string }[],
  profiles: { id: string; display_name: string | null }[]
): { id: string; name: string }[] {
  const names = new Map(profiles.map((p) => [p.id, p.display_name]));
  return [...blocks]
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .map((b) => ({ id: b.blocked_id, name: names.get(b.blocked_id)?.trim() || "이름 없는 사용자" }));
}
