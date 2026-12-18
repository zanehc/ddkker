import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { background } from "./background";

describe("background — 응답을 붙잡지 않고 뒤에서 마저 하기", () => {
  it("Vercel 에서는 waitUntil 에 맡긴다 (응답 뒤에도 함수가 살아 있게)", async () => {
    const waitUntil = vi.fn();
    let done = false;
    background(
      (async () => {
        done = true;
      })(),
      { waitUntil }
    );
    expect(waitUntil).toHaveBeenCalledTimes(1);
    await waitUntil.mock.calls[0][0];
    expect(done).toBe(true);
  });

  it("뒤에서 하던 일이 실패해도 예외가 새지 않는다", async () => {
    const waitUntil = vi.fn();
    const errors = vi.spyOn(console, "error").mockImplementation(() => {});
    background(Promise.reject(new Error("boom")), { waitUntil });
    await expect(waitUntil.mock.calls[0][0]).resolves.toBeUndefined();
    expect(errors).toHaveBeenCalled();
    errors.mockRestore();
  });

  it("Vercel 밖(로컬)에서도 그냥 동작한다", async () => {
    let done = false;
    expect(() =>
      background(
        (async () => {
          done = true;
        })(),
        null
      )
    ).not.toThrow();
    await Promise.resolve();
    expect(done).toBe(true);
  });
});
