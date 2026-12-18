import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/admin-client", () => ({ adminClient: {} }));

import { parseDevice, registerDevice, unregisterDevice } from "./devices";

const TOKEN = "f".repeat(140);

function fakeDb() {
  const rows: Array<{ user_id: string; token: string; platform: string }> = [];
  const db = {
    from() {
      return {
        upsert: async (row: { user_id: string; token: string; platform: string }) => {
          const i = rows.findIndex((r) => r.token === row.token);
          if (i >= 0) rows[i] = { ...rows[i], ...row };
          else rows.push(row);
          return { error: null };
        },
        delete: () => ({
          eq: (_c: string, token: string) => ({
            eq: async (_c2: string, userId: string) => {
              for (let i = rows.length - 1; i >= 0; i--) {
                if (rows[i].token === token && rows[i].user_id === userId) rows.splice(i, 1);
              }
              return { error: null };
            },
          }),
        }),
      };
    },
  };
  return { db, rows };
}

describe("parseDevice", () => {
  it("올바른 등록 요청을 받는다", () => {
    expect(parseDevice({ token: TOKEN, platform: "ios", appVersion: "1.0.0" })).toEqual({
      token: TOKEN,
      platform: "ios",
      appVersion: "1.0.0",
    });
  });
  it("토큰이 없거나 플랫폼이 이상하면 거부한다", () => {
    expect(parseDevice({ token: "", platform: "ios" })).toBeNull();
    expect(parseDevice({ token: TOKEN, platform: "web" })).toBeNull();
    expect(parseDevice({ token: 123, platform: "ios" })).toBeNull();
    expect(parseDevice(null)).toBeNull();
    expect(parseDevice({ token: "x".repeat(5000), platform: "android" })).toBeNull();
  });
  it("버전이 없으면 null 로 둔다", () => {
    expect(parseDevice({ token: TOKEN, platform: "android" })?.appVersion).toBeNull();
  });
});

describe("기기 등록·해제", () => {
  it("같은 기기에 다른 사용자가 로그인하면 토큰 주인이 바뀐다 (앞 사용자에게 가지 않는다)", async () => {
    const { db, rows } = fakeDb();
    await registerDevice("user-a", { token: TOKEN, platform: "ios", appVersion: "1.0.0" }, db);
    await registerDevice("user-b", { token: TOKEN, platform: "ios", appVersion: "1.0.0" }, db);
    expect(rows).toHaveLength(1);
    expect(rows[0].user_id).toBe("user-b");
  });

  it("로그아웃하면 그 기기 토큰이 지워진다", async () => {
    const { db, rows } = fakeDb();
    await registerDevice("user-a", { token: TOKEN, platform: "android", appVersion: null }, db);
    await unregisterDevice("user-a", TOKEN, db);
    expect(rows).toHaveLength(0);
  });

  it("남의 토큰은 지우지 못한다", async () => {
    const { db, rows } = fakeDb();
    await registerDevice("user-a", { token: TOKEN, platform: "android", appVersion: null }, db);
    await unregisterDevice("user-b", TOKEN, db);
    expect(rows).toHaveLength(1);
  });
});
