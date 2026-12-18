import { describe, expect, it } from "vitest";
import { computeExpiresAt, isExpired } from "@/lib/enrollment";

describe("computeExpiresAt", () => {
  it("구매 시각 + 12개월을 UTC ISO 문자열로 돌려준다", () => {
    expect(computeExpiresAt(12, new Date("2026-01-31T00:00:00Z"))).toBe(
      "2027-01-31T00:00:00.000Z"
    );
  });

  it("말일 보정: 1/31 + 1개월은 2/28 이다", () => {
    expect(computeExpiresAt(1, new Date("2026-01-31T00:00:00Z"))).toBe(
      "2026-02-28T00:00:00.000Z"
    );
  });

  it("accessMonths 가 null 이면 무기한(null)", () => {
    expect(computeExpiresAt(null)).toBeNull();
  });
});

describe("isExpired", () => {
  it("expires_at 이 null 이면 만료되지 않은 것으로 본다", () => {
    expect(isExpired(null)).toBe(false);
  });
});
