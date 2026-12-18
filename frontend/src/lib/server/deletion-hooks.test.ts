import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/admin-client", () => ({ adminClient: {} }));

import { removeDeviceTokensOnDelete, revokeAppleOnDelete } from "./deletion-hooks";

/** apple_tokens 조회와 device_tokens 삭제만 흉내 내는 가짜 DB */
function fakeDb(opts: { appleToken?: string | null; selectError?: boolean; deleteError?: boolean } = {}) {
  const deleted: Array<{ table: string; userId: string }> = [];
  const db = {
    from(table: string) {
      return {
        select: () => ({
          eq: () => ({
            maybeSingle: async () =>
              opts.selectError
                ? { data: null, error: { message: "relation does not exist" } }
                : { data: opts.appleToken ? { refresh_token: opts.appleToken } : null, error: null },
          }),
        }),
        delete: () => ({
          eq: async (_col: string, userId: string) => {
            deleted.push({ table, userId });
            return { error: opts.deleteError ? { message: "boom" } : null };
          },
        }),
      };
    },
  };
  return { db, deleted };
}

describe("revokeAppleOnDelete", () => {
  it("보관한 Apple 토큰이 있으면 철회한다", async () => {
    const revoke = vi.fn(async () => true);
    await revokeAppleOnDelete("u1", { db: fakeDb({ appleToken: "r.abc" }).db, revoke });
    expect(revoke).toHaveBeenCalledWith("r.abc");
  });

  it("토큰이 없으면 Apple 을 부르지 않는다", async () => {
    const revoke = vi.fn(async () => true);
    await revokeAppleOnDelete("u1", { db: fakeDb().db, revoke });
    expect(revoke).not.toHaveBeenCalled();
  });

  it("철회 실패·조회 오류·예외가 탈퇴를 막지 않는다", async () => {
    await expect(
      revokeAppleOnDelete("u1", { db: fakeDb({ appleToken: "r" }).db, revoke: async () => false })
    ).resolves.toBeUndefined();
    await expect(
      revokeAppleOnDelete("u1", { db: fakeDb({ selectError: true }).db, revoke: async () => true })
    ).resolves.toBeUndefined();
    await expect(
      revokeAppleOnDelete("u1", {
        db: fakeDb({ appleToken: "r" }).db,
        revoke: async () => {
          throw new Error("network");
        },
      })
    ).resolves.toBeUndefined();
  });
});

describe("removeDeviceTokensOnDelete", () => {
  it("그 사용자의 푸시 토큰을 지운다", async () => {
    const { db, deleted } = fakeDb();
    await removeDeviceTokensOnDelete("u9", db);
    expect(deleted).toEqual([{ table: "device_tokens", userId: "u9" }]);
  });

  it("삭제 오류가 탈퇴를 막지 않는다", async () => {
    await expect(removeDeviceTokensOnDelete("u9", fakeDb({ deleteError: true }).db)).resolves.toBeUndefined();
  });
});
