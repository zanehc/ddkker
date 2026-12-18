/**
 * 앱 푸시 등록 해제의 순서와 조건(플러그인·네트워크와 떨어뜨려 시험할 수 있게 한 부분).
 *
 * 로그아웃하거나 세션이 사라진 기기로 알림이 가면 안 된다. 서버의 토큰 행을 지우는 것만으로는 부족하다 —
 * 오프라인일 수도 있고, 웹에서 로그아웃해 앱 세션이 죽은 경우엔 서버가 요청을 받아 주지도 않는다.
 * 그래서 기기의 FCM 토큰 자체를 버린다: 그러면 FCM 이 그 토큰을 '없는 토큰'으로 답하고, 서버가 그때 행을 지운다.
 */

export const PUSH_KEYS = {
  token: "ddkker:push-token",
  sentAt: "ddkker:push-sent-at",
  user: "ddkker:push-user",
} as const;

export type PushStore = {
  get: (key: string) => string | null;
  set: (key: string, value: string | null) => void;
};

export type DropDeps = {
  store: PushStore;
  /** 서버(device_tokens)에서 이 토큰을 지운다. 로그인 상태에서만 성공한다. */
  deleteServerToken: (token: string) => Promise<void>;
  /** 기기의 FCM 토큰을 버린다. */
  deleteDeviceToken: () => Promise<void>;
};

/** 이 기기의 푸시 등록을 없앤다. 예외를 던지지 않는다. */
export async function dropPush(deps: DropDeps, { server }: { server: boolean }): Promise<void> {
  const token = deps.store.get(PUSH_KEYS.token);
  deps.store.set(PUSH_KEYS.token, null);
  deps.store.set(PUSH_KEYS.sentAt, null);
  deps.store.set(PUSH_KEYS.user, null);

  if (server && token) {
    try {
      await deps.deleteServerToken(token);
    } catch {
      /* 네트워크가 없어도 아래에서 기기 토큰을 버리면 알림은 끊긴다 */
    }
  }
  try {
    await deps.deleteDeviceToken();
  } catch {
    /* 로그아웃을 막지 않는다 */
  }
}

/** 이 기기에 등록 기록이 남아 있는데 세션이 없는가(앱 밖에서 로그아웃됐거나 세션이 만료됨). */
export function hasLeftoverRegistration(store: PushStore, hasSession: boolean): boolean {
  return !hasSession && store.get(PUSH_KEYS.user) !== null;
}
