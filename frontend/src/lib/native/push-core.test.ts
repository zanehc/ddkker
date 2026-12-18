import { describe, expect, it, vi } from "vitest";
import { dropPush, hasLeftoverRegistration, PUSH_KEYS, type PushStore } from "./push-core";

function memoryStore(init: Record<string, string> = {}): PushStore & { data: Record<string, string> } {
  const data = { ...init };
  return {
    data,
    get: (k) => data[k] ?? null,
    set: (k, v) => {
      if (v === null) delete data[k];
      else data[k] = v;
    },
  };
}

const REGISTERED = { [PUSH_KEYS.token]: "tok-1", [PUSH_KEYS.sentAt]: "1", [PUSH_KEYS.user]: "user-a" };

describe("dropPush — 이 기기로 더 이상 알림이 오지 않게 한다", () => {
  it("로그아웃: 서버에서 토큰을 지우고 기기 토큰도 버린다", async () => {
    const store = memoryStore(REGISTERED);
    const deleteServerToken = vi.fn(async () => {});
    const deleteDeviceToken = vi.fn(async () => {});

    await dropPush({ store, deleteServerToken, deleteDeviceToken }, { server: true });

    expect(deleteServerToken).toHaveBeenCalledWith("tok-1");
    expect(deleteDeviceToken).toHaveBeenCalledTimes(1);
    expect(store.data).toEqual({});
  });

  it("오프라인이라 서버 삭제가 실패해도 기기 토큰은 버린다 (그래야 알림이 끊긴다)", async () => {
    const store = memoryStore(REGISTERED);
    const deleteDeviceToken = vi.fn(async () => {});

    await dropPush(
      {
        store,
        deleteServerToken: async () => {
          throw new Error("offline");
        },
        deleteDeviceToken,
      },
      { server: true }
    );

    expect(deleteDeviceToken).toHaveBeenCalledTimes(1);
    expect(store.data).toEqual({});
  });

  it("이미 로그아웃된 상태(세션 없음)면 서버는 부르지 않고 기기 토큰만 버린다", async () => {
    const store = memoryStore(REGISTERED);
    const deleteServerToken = vi.fn(async () => {});
    const deleteDeviceToken = vi.fn(async () => {});

    await dropPush({ store, deleteServerToken, deleteDeviceToken }, { server: false });

    expect(deleteServerToken).not.toHaveBeenCalled();
    expect(deleteDeviceToken).toHaveBeenCalledTimes(1);
    expect(store.data).toEqual({});
  });

  it("기기 토큰 삭제가 실패해도 예외를 던지지 않는다 (로그아웃을 막지 않는다)", async () => {
    const store = memoryStore(REGISTERED);
    await expect(
      dropPush(
        {
          store,
          deleteServerToken: async () => {},
          deleteDeviceToken: async () => {
            throw new Error("plugin");
          },
        },
        { server: true }
      )
    ).resolves.toBeUndefined();
  });
});

describe("hasLeftoverRegistration — 앱 밖에서 로그아웃된 경우를 알아챈다", () => {
  it("등록 기록이 있는데 세션이 없으면 정리 대상이다 (웹에서 로그아웃, 세션 만료)", () => {
    expect(hasLeftoverRegistration(memoryStore(REGISTERED), false)).toBe(true);
  });
  it("로그인 상태이거나 등록한 적이 없으면 아니다", () => {
    expect(hasLeftoverRegistration(memoryStore(REGISTERED), true)).toBe(false);
    expect(hasLeftoverRegistration(memoryStore(), false)).toBe(false);
  });
});
