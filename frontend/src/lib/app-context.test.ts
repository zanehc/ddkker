import { describe, it, expect } from "vitest";
import { APP_UA_TOKEN, isAppUserAgent, appRedirect } from "./app-context";

describe("isAppUserAgent", () => {
  it("detects DdkkerApp", () => {
    expect(isAppUserAgent("Mozilla/5.0 (iPhone) AppleWebKit DdkkerApp")).toBe(true);
    expect(APP_UA_TOKEN).toBe("DdkkerApp");
  });
  it("rejects normal UA and empty", () => {
    expect(isAppUserAgent("Mozilla/5.0 (iPhone) Safari/604.1")).toBe(false);
    expect(isAppUserAgent(null)).toBe(false);
    expect(isAppUserAgent(undefined)).toBe(false);
  });
});

describe("appRedirect", () => {
  it("redirects /premium paths in app", () => {
    expect(appRedirect("/premium", true)).toBe("/courses");
    expect(appRedirect("/premium/", true)).toBe("/courses");
    expect(appRedirect("/premium/complete", true)).toBe("/courses");
  });
  it("leaves others alone", () => {
    expect(appRedirect("/premiumx", true)).toBeNull();
    expect(appRedirect("/premium", false)).toBeNull();
    expect(appRedirect("/premium/complete", false)).toBeNull();
    expect(appRedirect("/courses", true)).toBeNull();
  });
});
