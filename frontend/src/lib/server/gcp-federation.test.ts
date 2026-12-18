import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { federatedAccessToken, federationConfig } from "./gcp-federation";

const ENV = {
  GCP_PROJECT_ID: "proj-1",
  GCP_PROJECT_NUMBER: "430860431299",
  GCP_WORKLOAD_IDENTITY_POOL_ID: "vercel",
  GCP_WORKLOAD_IDENTITY_POOL_PROVIDER_ID: "vercel",
  GCP_SERVICE_ACCOUNT_EMAIL: "push@proj-1.iam.gserviceaccount.com",
};

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("federationConfig", () => {
  it("다섯 값이 모두 있어야 설정으로 본다", () => {
    expect(federationConfig(ENV)).toEqual({
      projectId: "proj-1",
      projectNumber: "430860431299",
      poolId: "vercel",
      providerId: "vercel",
      serviceAccount: "push@proj-1.iam.gserviceaccount.com",
    });
    expect(federationConfig({ ...ENV, GCP_SERVICE_ACCOUNT_EMAIL: "" })).toBeNull();
    expect(federationConfig({ ...ENV, GCP_PROJECT_NUMBER: undefined })).toBeNull();
    expect(federationConfig({})).toBeNull();
  });
});

describe("federatedAccessToken", () => {
  const cfg = federationConfig(ENV)!;

  it("Vercel 토큰을 Google 토큰으로 바꾼 뒤 서비스 계정 권한으로 접근 토큰을 받는다", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    const fetchImpl = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      if (url.startsWith("https://sts.googleapis.com/")) return json(200, { access_token: "federated-token" });
      return json(200, { accessToken: "sa-token", expireTime: "2026-12-18T12:00:00Z" });
    }) as unknown as typeof fetch;

    const result = await federatedAccessToken("vercel-oidc", cfg, "https://scope.example/x", fetchImpl);

    expect(result).toEqual({ accessToken: "sa-token", expiresAt: Date.parse("2026-12-18T12:00:00Z") });
    expect(calls).toHaveLength(2);
    // 두 요청 모두 제한 시간이 걸려 있어야 한다
    expect(calls.every((c) => c.init.signal instanceof AbortSignal)).toBe(true);

    expect(calls[0].url).toBe("https://sts.googleapis.com/v1/token");
    const sts = JSON.parse(String(calls[0].init.body));
    expect(sts.audience).toBe(
      "//iam.googleapis.com/projects/430860431299/locations/global/workloadIdentityPools/vercel/providers/vercel"
    );
    expect(sts.subjectToken).toBe("vercel-oidc");
    expect(sts.subjectTokenType).toBe("urn:ietf:params:oauth:token-type:jwt");
    expect(sts.grantType).toBe("urn:ietf:params:oauth:grant-type:token-exchange");

    expect(calls[1].url).toBe(
      "https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/push%40proj-1.iam.gserviceaccount.com:generateAccessToken"
    );
    expect((calls[1].init.headers as Record<string, string>).Authorization).toBe("Bearer federated-token");
    expect(JSON.parse(String(calls[1].init.body)).scope).toEqual(["https://scope.example/x"]);
  });

  it("Google 이 토큰 교환을 거절하면 null (다음 단계로 가지 않는다)", async () => {
    const fetchImpl = vi.fn(async () => json(403, { error: "denied" })) as unknown as typeof fetch;
    expect(await federatedAccessToken("vercel-oidc", cfg, "s", fetchImpl)).toBeNull();
    expect(fetchImpl).toHaveBeenCalledTimes(1);
  });

  it("서비스 계정 권한을 못 받으면 null", async () => {
    const fetchImpl = (async (url: string) =>
      url.startsWith("https://sts.") ? json(200, { access_token: "f" }) : json(403, {})) as unknown as typeof fetch;
    expect(await federatedAccessToken("vercel-oidc", cfg, "s", fetchImpl)).toBeNull();
  });

  it("네트워크 오류에도 예외를 던지지 않는다", async () => {
    const fetchImpl = (async () => {
      throw new Error("network");
    }) as unknown as typeof fetch;
    expect(await federatedAccessToken("vercel-oidc", cfg, "s", fetchImpl)).toBeNull();
  });
});
