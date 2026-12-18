import crypto from "crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import { appleClientSecret, exchangeAppleCode, revokeAppleToken } from "./apple-auth";

const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", { namedCurve: "P-256" });
const PEM = privateKey.export({ type: "pkcs8", format: "pem" }).toString();

const ENV = {
  APPLE_TEAM_ID: "TEAM123456",
  APPLE_KEY_ID: "KEY1234567",
  APPLE_CLIENT_ID: "com.ddkker.app",
  // Vercel 환경변수에는 줄바꿈이 \n 글자로 들어가기도 한다
  APPLE_PRIVATE_KEY: PEM.replace(/\n/g, "\\n"),
};

function decode(part: string) {
  return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
}

describe("apple-auth", () => {
  const saved = { ...process.env };
  beforeEach(() => Object.assign(process.env, ENV));
  afterEach(() => {
    process.env = { ...saved };
    vi.restoreAllMocks();
  });

  it("client_secret 은 Apple 이 검증할 수 있는 ES256 JWT 다", () => {
    const now = 1_800_000_000;
    const jwt = appleClientSecret(now)!;
    const [h, p, s] = jwt.split(".");
    expect(decode(h)).toEqual({ alg: "ES256", kid: "KEY1234567" });
    expect(decode(p)).toEqual({
      iss: "TEAM123456",
      iat: now,
      exp: now + 300,
      aud: "https://appleid.apple.com",
      sub: "com.ddkker.app",
    });
    const ok = crypto.verify(
      "sha256",
      Buffer.from(`${h}.${p}`),
      { key: publicKey, dsaEncoding: "ieee-p1363" },
      Buffer.from(s, "base64url")
    );
    expect(ok).toBe(true);
  });

  it("환경변수가 없으면 client_secret 을 만들지 않는다", () => {
    delete process.env.APPLE_PRIVATE_KEY;
    expect(appleClientSecret()).toBeNull();
  });

  it("인가 코드를 refresh token 으로 바꾼다", async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ refresh_token: "r.abc" }), { status: 200 }));
    expect(await exchangeAppleCode("code-1", fetchMock as unknown as typeof fetch)).toBe("r.abc");
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://appleid.apple.com/auth/token");
    const body = init.body as URLSearchParams;
    expect(body.get("grant_type")).toBe("authorization_code");
    expect(body.get("code")).toBe("code-1");
    expect(body.get("client_id")).toBe("com.ddkker.app");
    expect(body.get("client_secret")).toMatch(/^[\w-]+\.[\w-]+\.[\w-]+$/);
  });

  it("교환에 실패하면 null (로그인은 막지 않는다)", async () => {
    const bad = vi.fn(async () => new Response("{}", { status: 400 }));
    expect(await exchangeAppleCode("x", bad as unknown as typeof fetch)).toBeNull();
    const boom = vi.fn(async () => {
      throw new Error("network");
    });
    expect(await exchangeAppleCode("x", boom as unknown as typeof fetch)).toBeNull();
  });

  it("토큰을 철회한다", async () => {
    const fetchMock = vi.fn(async () => new Response("", { status: 200 }));
    expect(await revokeAppleToken("r.abc", fetchMock as unknown as typeof fetch)).toBe(true);
    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://appleid.apple.com/auth/revoke");
    const body = init.body as URLSearchParams;
    expect(body.get("token")).toBe("r.abc");
    expect(body.get("token_type_hint")).toBe("refresh_token");
  });

  it("철회 실패·설정 없음은 false", async () => {
    const bad = vi.fn(async () => new Response("", { status: 400 }));
    expect(await revokeAppleToken("r", bad as unknown as typeof fetch)).toBe(false);
    delete process.env.APPLE_KEY_ID;
    const never = vi.fn();
    expect(await revokeAppleToken("r", never as unknown as typeof fetch)).toBe(false);
    expect(never).not.toHaveBeenCalled();
  });
});
