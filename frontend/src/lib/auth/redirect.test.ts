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
});
