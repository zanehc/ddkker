import { describe, it, expect } from "vitest";
import { isInAppBrowser } from "./in-app-browser";

describe("isInAppBrowser", () => {
  it("카카오톡 true", () =>
    expect(isInAppBrowser("Mozilla/5.0 (iPhone) AppleWebKit KAKAOTALK 10.0")).toBe(true));
  it("네이버 앱 true", () =>
    expect(isInAppBrowser("Mozilla/5.0 NAVER(inapp; search; 1000)")).toBe(true));
  it("Instagram true", () => expect(isInAppBrowser("Mozilla/5.0 Instagram 300")).toBe(true));
  it("Facebook true", () => {
    expect(isInAppBrowser("Mozilla/5.0 [FBAN/FBIOS;FBAV/400]")).toBe(true);
    expect(isInAppBrowser("Mozilla/5.0 FBAV/400")).toBe(true);
  });
  it("Line true", () => expect(isInAppBrowser("Mozilla/5.0 Line/12.0")).toBe(true));
  it("일반 Chrome false", () =>
    expect(isInAppBrowser("Mozilla/5.0 (Macintosh) Chrome/120 Safari/537.36")).toBe(false));
  it("DdkkerApp false (다른 토큰이 섞여도)", () => {
    expect(isInAppBrowser("Mozilla/5.0 Safari DdkkerApp/1.0")).toBe(false);
    expect(isInAppBrowser("Mozilla/5.0 Instagram DdkkerApp/1.0")).toBe(false);
  });
  it("null/빈값 false", () => {
    expect(isInAppBrowser(null)).toBe(false);
    expect(isInAppBrowser("")).toBe(false);
  });
});
