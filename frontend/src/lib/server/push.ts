import "server-only";
import crypto from "crypto";
import { adminClient } from "@/lib/server/admin-client";
import { federatedAccessToken, federationConfig, vercelOidcToken } from "@/lib/server/gcp-federation";

/**
 * 앱 푸시 알림 — Firebase Cloud Messaging(HTTP v1). iOS 도 FCM 이 APNs 로 넘겨 준다.
 *
 * 발송 자격은 둘 중 하나로 얻는다.
 *   - 키 없는 제휴(권장): GCP_* 환경변수 — Vercel OIDC 토큰을 Google 접근 토큰으로 바꾼다(gcp-federation.ts).
 *   - 키 파일: FCM_SERVICE_ACCOUNT_JSON — Firebase 서비스 계정 키 JSON 내용 그대로.
 * 둘 다 없으면 발송은 조용히 건너뛴다(웹만 쓰는 환경·로컬·테스트).
 *
 * 원칙
 *   - 발송 실패가 원래 작업(댓글 저장 등)을 망치면 안 된다 → sendPush 는 예외를 던지지 않는다.
 *   - FCM 이 '없는 토큰'이라고 하면 그 토큰을 지운다. 일시 오류(5xx 등)는 남긴다.
 *   - 잠금 화면에 보이므로 본문에 결제 금액·개인정보를 넣지 않는다.
 */

export type PushNote = { title: string; body: string; path: string };

const FCM_SCOPE = "https://www.googleapis.com/auth/firebase.messaging";
const PAGE = 1000;
const BATCH = 20;
/** FCM·Google 이 응답하지 않을 때 요청이 끝없이 매달리지 않게 */
const TIMEOUT_MS = 4000;

export function buildFcmMessage(token: string, n: PushNote): object {
  // collapse-id 가 같으면 기기에서 앞의 알림을 덮어쓴다 — 같은 글의 댓글 알림이 쌓이지 않게.
  const tag = n.path.slice(0, 64);
  return {
    message: {
      token,
      notification: { title: n.title.slice(0, 100), body: n.body.slice(0, 240) },
      data: { path: n.path },
      android: { priority: "high", notification: { sound: "default", tag } },
      apns: { headers: { "apns-collapse-id": tag }, payload: { aps: { sound: "default" } } },
    },
  };
}

/** 댓글 알림 문구 */
export function commentPush(p: { postId: number; postTitle: string; comment: string }): PushNote {
  return {
    title: `새 댓글: ${p.postTitle.slice(0, 30)}`,
    body: p.comment.slice(0, 50),
    path: `/community/${p.postId}`,
  };
}

/** 외주 의뢰 상태 변경 알림 문구 */
export function inquiryPush(statusLabel: string): PushNote {
  return { title: "외주 의뢰", body: `외주 의뢰 상태가 '${statusLabel}'(으)로 바뀌었습니다`, path: "/mypage" };
}

/** FCM 이 '이 토큰은 더 이상 없다'고 답했는가. */
function isDeadToken(status: number, body: unknown): boolean {
  if (status === 404) return true;
  if (status !== 400) return false;
  const err = (body as { error?: { message?: string; details?: unknown } } | null)?.error;
  const details = JSON.stringify(err?.details ?? []);
  return details.includes("UNREGISTERED") || /registration token/i.test(err?.message ?? "");
}

type Credentials = { projectId: string; accessToken: string };
let cached: { token: string; exp: number; projectId: string } | null = null;

/** 서비스 계정으로 서명한 JWT 를 OAuth 접근 토큰으로 바꾼다(1시간, 메모리에 보관). 설정이 없으면 null. */
async function serviceAccountCredentials(): Promise<Credentials | null> {
  const raw = process.env.FCM_SERVICE_ACCOUNT_JSON?.trim();
  if (!raw) return null;
  let sa: { client_email?: string; private_key?: string; project_id?: string; token_uri?: string; private_key_id?: string };
  try {
    sa = JSON.parse(raw);
  } catch {
    console.error("[push] FCM 서비스 계정 키를 읽지 못함(JSON 아님)");
    return null;
  }
  if (!sa.client_email || !sa.private_key || !sa.project_id) {
    console.error("[push] FCM 서비스 계정 키에 필요한 값이 없음");
    return null;
  }
  const now = Math.floor(Date.now() / 1000);
  if (cached && cached.projectId === sa.project_id && cached.exp - 60 > now) {
    return { projectId: cached.projectId, accessToken: cached.token };
  }
  const tokenUri = sa.token_uri || "https://oauth2.googleapis.com/token";
  const b64 = (v: object) => Buffer.from(JSON.stringify(v)).toString("base64url");
  const unsigned = `${b64({ alg: "RS256", typ: "JWT", kid: sa.private_key_id })}.${b64({
    iss: sa.client_email,
    scope: FCM_SCOPE,
    aud: tokenUri,
    iat: now,
    exp: now + 3600,
  })}`;
  const signature = crypto.sign("RSA-SHA256", Buffer.from(unsigned), sa.private_key.replace(/\\n/g, "\n")).toString("base64url");
  const res = await fetch(tokenUri, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${unsigned}.${signature}`,
    }),
  });
  if (!res.ok) {
    console.error("[push] FCM 접근 토큰 발급 실패:", res.status);
    return null;
  }
  const body = (await res.json()) as { access_token: string; expires_in?: number };
  cached = { token: body.access_token, exp: now + (body.expires_in ?? 3600), projectId: sa.project_id };
  return { projectId: sa.project_id, accessToken: body.access_token };
}

type Env = Record<string, string | undefined>;

export const pushConfigured = (env: Env = process.env) =>
  !!env.FCM_SERVICE_ACCOUNT_JSON?.trim() || federationConfig(env) !== null;

let federated: { projectId: string; accessToken: string; expiresAt: number } | null = null;

type CredentialDeps = {
  env?: Env;
  oidcToken?: () => Promise<string | null>;
  exchange?: typeof federatedAccessToken;
};

/** 키 파일이 있으면 그것으로, 없으면 키 없는 제휴로 접근 토큰을 얻는다. 어느 쪽도 안 되면 null. */
export async function defaultCredentials({
  env = process.env,
  oidcToken = vercelOidcToken,
  exchange = federatedAccessToken,
}: CredentialDeps = {}): Promise<Credentials | null> {
  if (env.FCM_SERVICE_ACCOUNT_JSON?.trim()) return serviceAccountCredentials();
  const cfg = federationConfig(env);
  if (!cfg) return null;
  if (federated && federated.projectId === cfg.projectId && federated.expiresAt - 60_000 > Date.now()) {
    return { projectId: federated.projectId, accessToken: federated.accessToken };
  }
  const token = await oidcToken();
  if (!token) return null;
  const result = await exchange(token, cfg, FCM_SCOPE);
  if (!result) return null;
  federated = { projectId: cfg.projectId, ...result };
  return { projectId: cfg.projectId, accessToken: result.accessToken };
}

/**
 * 요청을 처리하는 동안 불러 둔다. 돌려주는 함수는 응답 뒤(background)에 불러도 된다 —
 * Vercel 토큰은 요청 헤더에 실려 오므로, 응답을 보낸 뒤에는 읽지 못할 수 있다.
 */
export async function pushCredentialsForRequest(deps: CredentialDeps = {}): Promise<() => Promise<Credentials | null>> {
  const captured = await (deps.oidcToken ?? vercelOidcToken)();
  return () => defaultCredentials({ ...deps, oidcToken: async () => captured });
}

/* eslint-disable @typescript-eslint/no-explicit-any */
type Deps = { db: { from: (table: string) => any }; fetchImpl: typeof fetch; credentials: () => Promise<Credentials | null> };

async function loadTokens(db: Deps["db"], userIds: string[] | "all"): Promise<string[]> {
  const tokens: string[] = [];
  for (let from = 0; ; from += PAGE) {
    const base = db.from("device_tokens").select("token");
    const { data, error } = await (userIds === "all" ? base : base.in("user_id", userIds)).range(from, from + PAGE - 1);
    if (error) throw new Error(error.message);
    tokens.push(...(data ?? []).map((r: { token: string }) => r.token));
    if (!data || data.length < PAGE) return tokens;
  }
}

/**
 * 알림을 보낸다. 예외를 던지지 않는다.
 * @param userIds 받을 사용자 ID 목록, 또는 'all'(등록된 모든 기기)
 */
export async function sendPush(
  userIds: string[] | "all",
  n: PushNote,
  overrides: Partial<Deps> = {}
): Promise<{ sent: number; failed: number }> {
  const deps: Deps = { db: adminClient, fetchImpl: fetch, credentials: defaultCredentials, ...overrides };
  let sent = 0;
  let failed = 0;
  try {
    if (userIds !== "all" && userIds.length === 0) return { sent, failed };
    const cred = await deps.credentials();
    if (!cred) return { sent, failed };
    const tokens = await loadTokens(deps.db, userIds);
    const url = `https://fcm.googleapis.com/v1/projects/${cred.projectId}/messages:send`;
    const dead: string[] = [];

    for (let i = 0; i < tokens.length; i += BATCH) {
      await Promise.all(
        tokens.slice(i, i + BATCH).map(async (token) => {
          try {
            const res = await deps.fetchImpl(url, {
              method: "POST",
              signal: AbortSignal.timeout(TIMEOUT_MS),
              headers: { Authorization: `Bearer ${cred.accessToken}`, "Content-Type": "application/json" },
              body: JSON.stringify(buildFcmMessage(token, n)),
            });
            if (res.ok) {
              sent++;
              return;
            }
            failed++;
            if (isDeadToken(res.status, await res.json().catch(() => null))) dead.push(token);
          } catch {
            failed++;
          }
        })
      );
    }
    if (dead.length > 0) {
      const { error } = await deps.db.from("device_tokens").delete().in("token", dead);
      if (error) console.error("[push] 없는 토큰 삭제 실패:", error.message);
    }
  } catch (e) {
    console.error("[push] 발송 오류:", e);
  }
  return { sent, failed };
}
