import { describe, it, expect, vi } from "vitest";
import { findKakaoUserId, trustedKakaoEmail, type KakaoLookupDb } from "./kakao-account";

function fakeDb(opts: { profileId?: string | null; rpcId?: string | null }) {
  const eq = vi.fn(() => ({
    maybeSingle: async () => ({
      data: opts.profileId ? { id: opts.profileId } : null,
      error: null,
    }),
  }));
  const select = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ select }));
  const rpc = vi.fn(async () => ({ data: opts.rpcId ?? null, error: null }));
  return { db: { from, rpc } as unknown as KakaoLookupDb, from, eq, rpc };
}

describe("findKakaoUserId", () => {
  it("prefers kakao_id match", async () => {
    const f = fakeDb({ profileId: "u1", rpcId: "u2" });
    expect(await findKakaoUserId(f.db, "123", "a@b.com")).toBe("u1");
    expect(f.from).toHaveBeenCalledWith("profiles");
    expect(f.eq).toHaveBeenCalledWith("kakao_id", "123");
    expect(f.rpc).not.toHaveBeenCalled();
  });
  it("falls back to email RPC", async () => {
    const f = fakeDb({ rpcId: "u2" });
    expect(await findKakaoUserId(f.db, "123", "a@b.com")).toBe("u2");
    expect(f.rpc).toHaveBeenCalledWith("find_user_id_by_email", { p_email: "a@b.com" });
  });
  it("returns null when nothing matches", async () => {
    const f = fakeDb({});
    expect(await findKakaoUserId(f.db, "123", "a@b.com")).toBeNull();
  });
  it("skips RPC when email is null", async () => {
    const f = fakeDb({});
    expect(await findKakaoUserId(f.db, "123", null)).toBeNull();
    expect(f.rpc).not.toHaveBeenCalled();
  });
});

describe("trustedKakaoEmail", () => {
  it("returns email only when verified", () => {
    expect(trustedKakaoEmail({ email: "a@b.com", is_email_verified: true, is_email_valid: true })).toBe("a@b.com");
    expect(trustedKakaoEmail({ email: "a@b.com", is_email_verified: true })).toBe("a@b.com");
  });
  it("rejects unverified, invalid or missing", () => {
    expect(trustedKakaoEmail({ email: "a@b.com", is_email_verified: false })).toBeNull();
    expect(trustedKakaoEmail({ email: "a@b.com" })).toBeNull();
    expect(trustedKakaoEmail({ email: "a@b.com", is_email_verified: true, is_email_valid: false })).toBeNull();
    expect(trustedKakaoEmail({ is_email_verified: true })).toBeNull();
    expect(trustedKakaoEmail(undefined)).toBeNull();
  });
});

import { decideKakaoLink } from "./kakao-account";

describe("decideKakaoLink", () => {
  it("owner null -> link", () => {
    expect(decideKakaoLink({ currentUserId: "a", ownerUserId: null, ownerHasPurchases: false })).toBe("link");
  });
  it("owner is current -> already-linked", () => {
    expect(decideKakaoLink({ currentUserId: "a", ownerUserId: "a", ownerHasPurchases: true })).toBe("already-linked");
  });
  it("other owner without purchases -> move", () => {
    expect(decideKakaoLink({ currentUserId: "a", ownerUserId: "b", ownerHasPurchases: false })).toBe("move");
  });
  it("other owner with purchases -> conflict", () => {
    expect(decideKakaoLink({ currentUserId: "a", ownerUserId: "b", ownerHasPurchases: true })).toBe("conflict");
  });
});
