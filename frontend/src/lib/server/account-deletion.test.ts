import { describe, it, expect, vi, beforeEach } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/admin-client", () => ({ adminClient: {} }));

import { deleteAccount, beforeDeleteHooks } from "./account-deletion";

function makeClient(opts: { updateError?: string; deleteError?: string } = {}) {
  const calls: string[] = [];
  const eq = vi.fn(async () => {
    calls.push("profile.update");
    return { error: opts.updateError ? { message: opts.updateError } : null };
  });
  const update = vi.fn(() => ({ eq }));
  const from = vi.fn(() => ({ update }));
  const deleteUser = vi.fn(async () => {
    calls.push("deleteUser");
    return { error: opts.deleteError ? { message: opts.deleteError } : null };
  });
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const client = { from, auth: { admin: { deleteUser } } } as any;
  return { client, from, update, eq, deleteUser, calls };
}

describe("deleteAccount", () => {
  beforeEach(() => {
    beforeDeleteHooks.length = 0;
  });

  it("hooks -> profile scrub -> deleteUser 순서로 실행한다", async () => {
    const m = makeClient();
    beforeDeleteHooks.push(async () => {
      m.calls.push("hook1");
    });
    beforeDeleteHooks.push(async () => {
      m.calls.push("hook2");
    });
    await deleteAccount("u1", m.client);
    expect(m.calls).toEqual(["hook1", "hook2", "profile.update", "deleteUser"]);
    expect(m.from).toHaveBeenCalledWith("profiles");
    expect(m.eq).toHaveBeenCalledWith("id", "u1");
    expect(m.deleteUser).toHaveBeenCalledWith("u1");
  });

  it("프로필 개인정보를 정확히 비운다", async () => {
    const m = makeClient();
    await deleteAccount("u1", m.client);
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const patch = (m.update.mock.calls as any)[0][0];
    expect(patch.display_name).toBe("탈퇴한 회원");
    expect(patch.avatar_url).toBeNull();
    expect(patch.kakao_id).toBeNull();
    expect(typeof patch.deleted_at).toBe("string");
    expect(Number.isNaN(Date.parse(patch.deleted_at))).toBe(false);
    expect(Object.keys(patch).sort()).toEqual(
      ["avatar_url", "deleted_at", "display_name", "kakao_id"]
    );
  });

  it("훅이 실패하면 throw 하고 프로필/삭제를 호출하지 않는다", async () => {
    const m = makeClient();
    beforeDeleteHooks.push(async () => {
      throw new Error("hook boom");
    });
    await expect(deleteAccount("u1", m.client)).rejects.toThrow("hook boom");
    expect(m.update).not.toHaveBeenCalled();
    expect(m.deleteUser).not.toHaveBeenCalled();
  });

  it("프로필 비우기가 실패하면 throw 하고 deleteUser를 호출하지 않는다", async () => {
    const m = makeClient({ updateError: "rls" });
    await expect(deleteAccount("u1", m.client)).rejects.toThrow(/rls/);
    expect(m.deleteUser).not.toHaveBeenCalled();
  });

  it("deleteUser가 실패하면 throw 한다", async () => {
    const m = makeClient({ deleteError: "nope" });
    await expect(deleteAccount("u1", m.client)).rejects.toThrow(/nope/);
    expect(m.deleteUser).toHaveBeenCalledTimes(1);
  });
});
