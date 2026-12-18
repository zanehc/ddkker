import "server-only";

/**
 * 키 파일 없이 Google API 를 부르기 — Vercel OIDC ↔ Google 워크로드 아이덴티티 제휴.
 *
 * Vercel 이 함수 실행마다 발급하는 짧은 수명의 OIDC 토큰을 Google STS 에 내고 제휴 토큰을 받은 뒤,
 * 그 토큰으로 서비스 계정의 접근 토큰(1시간)을 받는다. 서비스 계정 키(JSON)를 만들어 보관할 필요가 없다
 * (조직 정책이 키 생성을 막는 Google Cloud 조직에서도 쓸 수 있다).
 *
 * 환경변수: GCP_PROJECT_ID, GCP_PROJECT_NUMBER, GCP_WORKLOAD_IDENTITY_POOL_ID,
 *           GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID, GCP_SERVICE_ACCOUNT_EMAIL
 */

export type FederationConfig = {
  projectId: string;
  projectNumber: string;
  poolId: string;
  providerId: string;
  serviceAccount: string;
};

type Env = Record<string, string | undefined>;

/** Google 이 응답하지 않을 때 요청이 끝없이 매달리지 않게 */
const TIMEOUT_MS = 4000;

export function federationConfig(env: Env = process.env): FederationConfig | null {
  const cfg = {
    projectId: env.GCP_PROJECT_ID?.trim(),
    projectNumber: env.GCP_PROJECT_NUMBER?.trim(),
    poolId: env.GCP_WORKLOAD_IDENTITY_POOL_ID?.trim(),
    providerId: env.GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID?.trim(),
    serviceAccount: env.GCP_SERVICE_ACCOUNT_EMAIL?.trim(),
  };
  return Object.values(cfg).every(Boolean) ? (cfg as FederationConfig) : null;
}

/** 지금 실행 중인 Vercel 함수의 OIDC 토큰. Vercel 밖(로컬·테스트)이면 null. */
export async function vercelOidcToken(): Promise<string | null> {
  try {
    const { headers } = await import("next/headers");
    const fromRequest = headers().get("x-vercel-oidc-token");
    if (fromRequest) return fromRequest;
  } catch {
    /* 요청 밖에서 불렸다 */
  }
  return process.env.VERCEL_OIDC_TOKEN?.trim() || null;
}

/** OIDC 토큰 → 서비스 계정 접근 토큰. 실패하면 null (예외를 던지지 않는다). */
export async function federatedAccessToken(
  oidcToken: string,
  cfg: FederationConfig,
  scope: string,
  fetchImpl: typeof fetch = fetch
): Promise<{ accessToken: string; expiresAt: number } | null> {
  try {
    const sts = await fetchImpl("https://sts.googleapis.com/v1/token", {
      method: "POST",
      signal: AbortSignal.timeout(TIMEOUT_MS),
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        audience: `//iam.googleapis.com/projects/${cfg.projectNumber}/locations/global/workloadIdentityPools/${cfg.poolId}/providers/${cfg.providerId}`,
        grantType: "urn:ietf:params:oauth:grant-type:token-exchange",
        requestedTokenType: "urn:ietf:params:oauth:token-type:access_token",
        scope: "https://www.googleapis.com/auth/cloud-platform",
        subjectTokenType: "urn:ietf:params:oauth:token-type:jwt",
        subjectToken: oidcToken,
      }),
    });
    if (!sts.ok) {
      console.error("[gcp] 토큰 교환 실패:", sts.status);
      return null;
    }
    const { access_token: federated } = (await sts.json()) as { access_token: string };

    const sa = await fetchImpl(
      `https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/${encodeURIComponent(cfg.serviceAccount)}:generateAccessToken`,
      {
        method: "POST",
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: { Authorization: `Bearer ${federated}`, "Content-Type": "application/json" },
        body: JSON.stringify({ scope: [scope] }),
      }
    );
    if (!sa.ok) {
      console.error("[gcp] 서비스 계정 토큰 발급 실패:", sa.status);
      return null;
    }
    const body = (await sa.json()) as { accessToken: string; expireTime: string };
    return { accessToken: body.accessToken, expiresAt: Date.parse(body.expireTime) };
  } catch (e) {
    console.error("[gcp] 토큰 발급 오류:", e);
    return null;
  }
}
