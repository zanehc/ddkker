import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/server/admin-client", () => ({ adminClient: {} }));

import {
  buildFcmMessage,
  commentPush,
  defaultCredentials,
  inquiryPush,
  pushConfigured,
  pushCredentialsForRequest,
  sendPush,
} from "./push";

const NOTE = { title: "새 댓글: 제목", body: "본문", path: "/community/7" };

/** device_tokens 조회·삭제만 흉내 내는 가짜 DB */
function fakeDb(rows: Array<{ user_id: string; token: string }>) {
  const deleted: string[] = [];
  const db = {
    from() {
      return {
        select: () => {
          const q = {
            in: (_col: string, ids: string[]) => ({
              range: async (from: number, to: number) => ({
                data: rows.filter((r) => ids.includes(r.user_id)).slice(from, to + 1).map((r) => ({ token: r.token })),
                error: null,
              }),
            }),
            range: async (from: number, to: number) => ({
              data: rows.slice(from, to + 1).map((r) => ({ token: r.token })),
              error: null,
            }),
          };
          return q;
        },
        delete: () => ({
          in: async (_col: string, tokens: string[]) => {
            deleted.push(...tokens);
            return { error: null };
          },
        }),
      };
    },
  };
  return { db, deleted };
}

/** 토큰별로 정해 둔 응답을 주는 가짜 FCM */
function fakeFcm(byToken: Record<string, { status: number; body?: object }>) {
  return vi.fn(async (_url: string, init: RequestInit) => {
    const token = JSON.parse(String(init.body)).message.token as string;
    const r = byToken[token] ?? { status: 200, body: { name: "ok" } };
    return new Response(JSON.stringify(r.body ?? {}), { status: r.status });
  });
}

const deps = (db: unknown, fetchImpl: unknown) => ({
  db: db as never,
  fetchImpl: fetchImpl as typeof fetch,
  credentials: async () => ({ projectId: "proj-1", accessToken: "tok" }),
});

describe("buildFcmMessage", () => {
  it("토큰·제목·본문·이동 경로와 묶음 ID 를 담는다", () => {
    const m = buildFcmMessage("dev-1", NOTE) as {
      message: {
        token: string;
        notification: { title: string; body: string };
        data: { path: string };
        apns: { headers: Record<string, string> };
      };
    };
    expect(m.message.token).toBe("dev-1");
    expect(m.message.notification).toEqual({ title: "새 댓글: 제목", body: "본문" });
    expect(m.message.data.path).toBe("/community/7");
    expect(m.message.apns.headers["apns-collapse-id"]).toBe("/community/7");
  });

  it("너무 긴 제목·본문은 자른다", () => {
    const m = buildFcmMessage("t", { title: "가".repeat(300), body: "나".repeat(900), path: "/" }) as {
      message: { notification: { title: string; body: string } };
    };
    expect(m.message.notification.title.length).toBeLessThanOrEqual(100);
    expect(m.message.notification.body.length).toBeLessThanOrEqual(240);
  });
});

describe("sendPush", () => {
  const rows = [
    { user_id: "u1", token: "good-1" },
    { user_id: "u1", token: "dead-1" },
    { user_id: "u2", token: "dead-2" },
    { user_id: "u2", token: "flaky" },
    { user_id: "u3", token: "other" },
  ];
  const fcm = () =>
    fakeFcm({
      "dead-1": { status: 404, body: { error: { status: "NOT_FOUND", details: [{ errorCode: "UNREGISTERED" }] } } },
      "dead-2": {
        status: 400,
        body: { error: { status: "INVALID_ARGUMENT", message: "The registration token is not a valid FCM registration token" } },
      },
      flaky: { status: 503, body: { error: { status: "UNAVAILABLE" } } },
    });

  it("대상 사용자의 기기에만 보내고 성공·실패를 센다", async () => {
    const { db } = fakeDb(rows);
    const fetchImpl = fcm();
    const result = await sendPush(["u1", "u2"], NOTE, deps(db, fetchImpl));
    expect(result).toEqual({ sent: 1, failed: 3 });
    expect(fetchImpl).toHaveBeenCalledTimes(4);
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://fcm.googleapis.com/v1/projects/proj-1/messages:send");
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("FCM 이 없는 토큰이라고 한 것만 지운다 (일시 오류는 남긴다)", async () => {
    const { db, deleted } = fakeDb(rows);
    await sendPush(["u1", "u2"], NOTE, deps(db, fcm()));
    expect(deleted.sort()).toEqual(["dead-1", "dead-2"]);
  });

  it("'all' 은 모든 기기에 보낸다", async () => {
    const { db } = fakeDb(rows);
    const fetchImpl = fcm();
    expect(await sendPush("all", NOTE, deps(db, fetchImpl))).toEqual({ sent: 2, failed: 3 });
    expect(fetchImpl).toHaveBeenCalledTimes(5);
  });

  it("대상이 없거나 FCM 설정이 없으면 아무것도 보내지 않는다", async () => {
    const { db } = fakeDb(rows);
    const fetchImpl = fcm();
    expect(await sendPush([], NOTE, deps(db, fetchImpl))).toEqual({ sent: 0, failed: 0 });
    expect(
      await sendPush(["u1"], NOTE, { db: db as never, fetchImpl: fetchImpl as unknown as typeof fetch, credentials: async () => null })
    ).toEqual({ sent: 0, failed: 0 });
    expect(fetchImpl).not.toHaveBeenCalled();
  });

  it("발송 중 예외가 나도 던지지 않는다 (원래 작업을 망치지 않는다)", async () => {
    const { db } = fakeDb(rows);
    const boom = vi.fn(async () => {
      throw new Error("network");
    });
    expect(await sendPush(["u1"], NOTE, deps(db, boom))).toEqual({ sent: 0, failed: 2 });
  });
});

describe("발송 시간 제한", () => {
  it("FCM 요청마다 제한 시간을 건다 (Google 이 멈춰도 요청이 끝없이 매달리지 않게)", async () => {
    const { db } = fakeDb([{ user_id: "u1", token: "t1" }]);
    const signals: unknown[] = [];
    const fetchImpl = (async (_url: string, init: RequestInit) => {
      signals.push(init.signal);
      return new Response("{}", { status: 200 });
    }) as unknown as typeof fetch;
    await sendPush(["u1"], NOTE, { db, fetchImpl, credentials: async () => ({ projectId: "p", accessToken: "a" }) });
    expect(signals).toHaveLength(1);
    expect(signals[0]).toBeInstanceOf(AbortSignal);
  });
});

describe("알림 문구", () => {
  it("댓글: 글 제목 30자·댓글 50자로 자르고 글로 이동한다", () => {
    expect(commentPush({ postId: 7, postTitle: "가".repeat(40), comment: "나".repeat(80) })).toEqual({
      title: `새 댓글: ${"가".repeat(30)}`,
      body: "나".repeat(50),
      path: "/community/7",
    });
  });

  it("의뢰: 상태 라벨을 넣고 마이페이지로 이동한다", () => {
    expect(inquiryPush("상담 중")).toEqual({
      title: "외주 의뢰",
      body: "외주 의뢰 상태가 '상담 중'(으)로 바뀌었습니다",
      path: "/mypage",
    });
  });
});

describe("발송 자격 (키 파일 또는 키 없는 제휴)", () => {
  const GCP = {
    GCP_PROJECT_ID: "proj-1",
    GCP_PROJECT_NUMBER: "1",
    GCP_WORKLOAD_IDENTITY_POOL_ID: "vercel",
    GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID: "vercel",
    GCP_SERVICE_ACCOUNT_EMAIL: "push@proj-1.iam.gserviceaccount.com",
  };

  it("아무 설정도 없으면 발송 설정이 없는 것으로 본다", async () => {
    expect(pushConfigured({})).toBe(false);
    expect(await defaultCredentials({ env: {}, oidcToken: async () => "t" })).toBeNull();
  });

  it("제휴 설정만 있어도 발송 설정이 있는 것으로 본다", () => {
    expect(pushConfigured(GCP)).toBe(true);
    expect(pushConfigured({ FCM_SERVICE_ACCOUNT_JSON: "{}" })).toBe(true);
  });

  it("제휴 설정이면 Vercel 토큰으로 접근 토큰을 받고, 만료 전에는 다시 받지 않는다", async () => {
    const seen: string[] = [];
    const exchange = vi.fn(async (oidc: string) => {
      seen.push(oidc);
      return { accessToken: "sa-token", expiresAt: Date.now() + 3600_000 };
    });
    const deps = { env: GCP, oidcToken: async () => "vercel-oidc", exchange };
    expect(await defaultCredentials(deps)).toEqual({ projectId: "proj-1", accessToken: "sa-token" });
    expect(await defaultCredentials(deps)).toEqual({ projectId: "proj-1", accessToken: "sa-token" });
    expect(exchange).toHaveBeenCalledTimes(1);
    expect(seen).toEqual(["vercel-oidc"]);
  });

  it("요청 중에 받아 둔 Vercel 토큰을 응답 뒤(뒤에서 발송할 때)에도 쓴다", async () => {
    const oidcToken = vi.fn(async () => "captured-oidc");
    const seen: string[] = [];
    const exchange = async (oidc: string) => {
      seen.push(oidc);
      return { accessToken: "sa-token-3", expiresAt: Date.now() + 3600_000 };
    };
    const env = { ...GCP, GCP_PROJECT_ID: "proj-3" };

    const credentials = await pushCredentialsForRequest({ env, oidcToken, exchange });
    expect(oidcToken).toHaveBeenCalledTimes(1); // 요청 중에 한 번만 읽는다

    expect(await credentials()).toEqual({ projectId: "proj-3", accessToken: "sa-token-3" });
    expect(oidcToken).toHaveBeenCalledTimes(1); // 나중에는 요청 헤더를 다시 읽지 않는다
    expect(seen).toEqual(["captured-oidc"]);
  });

  it("Vercel 밖(토큰 없음)이면 조용히 건너뛴다", async () => {
    const exchange = vi.fn();
    expect(await defaultCredentials({ env: { ...GCP, GCP_PROJECT_ID: "proj-2" }, oidcToken: async () => null, exchange })).toBeNull();
    expect(exchange).not.toHaveBeenCalled();
  });
});
