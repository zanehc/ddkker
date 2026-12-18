import { describe, it, expect } from "vitest";
import { safeNext } from "./redirect";

describe("safeNext", () => {
  it("allows relative paths", () => {
    expect(safeNext("/classroom")).toBe("/classroom");
    expect(safeNext("/courses?a=1")).toBe("/courses?a=1");
  });
  it("rejects open-redirect values", () => {
    expect(safeNext("//evil.com")).toBe("/");
    expect(safeNext("https://evil.com")).toBe("/");
    expect(safeNext("/\\evil.com")).toBe("/");
    expect(safeNext("evil.com")).toBe("/");
  });
  it("defaults to /", () => {
    expect(safeNext(null)).toBe("/");
    expect(safeNext(undefined)).toBe("/");
    expect(safeNext("")).toBe("/");
  });
  it("rejects control characters and backslashes anywhere", () => {
    expect(safeNext("/\t/evil.com")).toBe("/");
    expect(safeNext("/\n/evil.com")).toBe("/");
    expect(safeNext("/a\\b")).toBe("/");
  });
  it("keeps percent-encoded values unchanged", () => {
    expect(safeNext("/%09/evil.com")).toBe("/%09/evil.com");
  });
  it("always resolves to the same origin", () => {
    const nasty = ["//evil.com", "/\t/evil.com", "/\n/evil.com", "/\r/evil.com", "/\\evil.com", "/%09/evil.com", "https://evil.com", "/a\\b", "\t//evil.com", "javascript:alert(1)"];
    for (const x of nasty) {
      expect(new URL(safeNext(x), "https://ddkker.com").origin).toBe("https://ddkker.com");
    }
  });
});
