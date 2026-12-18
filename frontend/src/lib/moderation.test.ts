import { describe, expect, it } from "vitest";
import { filterBlocked, isReportReason, isReportTargetType } from "@/lib/moderation";

const items = [
  { id: 1, user_id: "a" },
  { id: 2, user_id: "b" },
  { id: 3, user_id: null },
];

describe("filterBlocked", () => {
  it("차단한 사용자의 항목을 제거한다", () => {
    expect(filterBlocked(items, new Set(["b"])).map((i) => i.id)).toEqual([1, 3]);
  });
  it("탈퇴자(user_id null) 항목은 유지한다", () => {
    expect(filterBlocked(items, new Set(["a", "b"])).map((i) => i.id)).toEqual([3]);
  });
  it("빈 Set이면 원본을 그대로 돌려준다", () => {
    expect(filterBlocked(items, new Set())).toBe(items);
  });
});

describe("검증 헬퍼", () => {
  it("신고 사유·대상 유형을 검증한다", () => {
    expect(isReportReason("spam")).toBe(true);
    expect(isReportReason("nope")).toBe(false);
    expect(isReportTargetType("lesson_comment")).toBe(true);
    expect(isReportTargetType("user")).toBe(false);
  });
});
