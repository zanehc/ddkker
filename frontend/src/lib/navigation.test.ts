import { describe, it, expect } from "vitest";
import { MOBILE_TABS, isTabBarHidden } from "./navigation";

describe("MOBILE_TABS", () => {
  it("순서와 경로", () => {
    expect(MOBILE_TABS.map((t) => t.href)).toEqual([
      "/", "/courses", "/classroom", "/community", "/mypage",
    ]);
  });
});

describe("isTabBarHidden", () => {
  it.each([
    ["/auth/login", true],
    ["/auth/callback", true],
    ["/courses/abc/lessons/3", true],
    ["/courses/abc", false],
    ["/courses", false],
    ["/", false],
    ["/admin", true],
    ["/admin/courses", true],
    ["/administrator", false],
  ])("%s -> %s", (p, v) => expect(isTabBarHidden(p)).toBe(v));
});
