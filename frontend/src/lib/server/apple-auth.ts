import "server-only";
import crypto from "crypto";

/**
 * Sign in with Apple 서버 연동.
 *   - 앱이 받은 인가 코드를 refresh token 으로 바꿔 보관한다
 *   - 계정을 삭제할 때 그 토큰을 철회해 Apple 쪽 연결을 끊는다(App Store 심사 지침 5.1.1(v))
 *
 * 환경변수: APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY(.p8 내용. 줄바꿈을 \n 글자로 적어도 된다),
 *           APPLE_CLIENT_ID(앱 번들 ID. 없으면 com.ddkker.app)
 * 설정이 없으면 모두 조용히 건너뛴다 — 로그인 자체는 Supabase 가 처리하므로 막지 않는다.
 */

const APPLE = "https://appleid.apple.com";

function config() {
  const teamId = process.env.APPLE_TEAM_ID;
  const keyId = process.env.APPLE_KEY_ID;
  const pem = (process.env.APPLE_PRIVATE_KEY ?? "").replace(/\\n/g, "\n").trim();
  if (!teamId || !keyId || !pem) return null;
  return { teamId, keyId, pem, clientId: process.env.APPLE_CLIENT_ID || "com.ddkker.app" };
}

export const appleServerConfigured = () => config() !== null;

const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** Apple 이 client_secret 으로 받는 5분짜리 JWT(ES256). 설정이 없으면 null. */
export function appleClientSecret(nowSeconds = Math.floor(Date.now() / 1000)): string | null {
  const c = config();
  if (!c) return null;
  const head = b64url({ alg: "ES256", kid: c.keyId });
  const body = b64url({ iss: c.teamId, iat: nowSeconds, exp: nowSeconds + 300, aud: APPLE, sub: c.clientId });
  const signature = crypto
    .sign("sha256", Buffer.from(`${head}.${body}`), { key: c.pem, dsaEncoding: "ieee-p1363" })
    .toString("base64url");
  return `${head}.${body}.${signature}`;
}

async function post(path: string, params: Record<string, string>, fetchImpl: typeof fetch): Promise<Response | null> {
  const c = config();
  const secret = appleClientSecret();
  if (!c || !secret) return null;
  try {
    return await fetchImpl(`${APPLE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: c.clientId, client_secret: secret, ...params }),
    });
  } catch {
    return null;
  }
}

/** 앱이 받은 인가 코드를 refresh token 으로 바꾼다. 설정이 없거나 실패하면 null. */
export async function exchangeAppleCode(code: string, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  const res = await post("/auth/token", { code, grant_type: "authorization_code" }, fetchImpl);
  if (!res?.ok) return null;
  try {
    const body = (await res.json()) as { refresh_token?: string };
    return body.refresh_token ?? null;
  } catch {
    return null;
  }
}

/** Apple 쪽 연결을 끊는다. 성공하면 true. */
export async function revokeAppleToken(refreshToken: string, fetchImpl: typeof fetch = fetch): Promise<boolean> {
  const res = await post("/auth/revoke", { token: refreshToken, token_type_hint: "refresh_token" }, fetchImpl);
  return !!res?.ok;
}
