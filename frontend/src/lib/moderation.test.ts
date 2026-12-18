import { describe, expect, it } from "vitest";
import { blockedUserList, filterBlocked, isReportReason, isReportTargetType } from "@/lib/moderation";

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

describe("blockedUserList", () => {
  it("차단한 순서(최근 먼저)대로 이름을 붙인다", () => {
    expect(
      blockedUserList(
        [
          { blocked_id: "a", created_at: "2026-12-01T00:00:00Z" },
          { blocked_id: "b", created_at: "2026-12-10T00:00:00Z" },
        ],
        [
          { id: "a", display_name: "가나다" },
          { id: "b", display_name: "라마바" },
        ]
      )
    ).toEqual([
      { id: "b", name: "라마바" },
      { id: "a", name: "가나다" },
    ]);
  });

  it("이름이 없거나 프로필이 없는 사용자도 해제할 수 있게 목록에 남긴다", () => {
    expect(
      blockedUserList(
        [
          { blocked_id: "a", created_at: "2026-12-01T00:00:00Z" },
          { blocked_id: "gone", created_at: "2026-11-01T00:00:00Z" },
        ],
        [{ id: "a", display_name: null }]
      )
    ).toEqual([
      { id: "a", name: "이름 없는 사용자" },
      { id: "gone", name: "이름 없는 사용자" },
    ]);
  });
});
