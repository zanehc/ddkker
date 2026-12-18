import crypto from 'crypto'

/**
 * 앱 카카오 로그인용 일회 티켓 (서버 전용).
 *
 * 카카오 로그인은 시스템 브라우저에서 끝나고 `com.ddkker.app://auth-callback` 으로 앱에 돌아온다.
 * 이 주소는 같은 스킴을 등록한 다른 앱이 가로챌 수 있고, 누구나 만들어 보낼 수도 있다.
 * 그래서 주소에는 로그인 토큰을 싣지 않고 서명한 티켓만 싣는다. 티켓은 로그인을 시작한
 * 웹뷰만 아는 검증값(verifier)이 있어야 쓸 수 있다(PKCE 와 같은 방식).
 *
 *   앱 웹뷰  : verifier 를 만들어 쿠키에 두고, sha256(verifier) = challenge 를 브라우저로 넘긴다
 *   브라우저 : 카카오 로그인 뒤 서버가 { uid, challenge, 만료 } 에 서명해 티켓으로 돌려준다
 *   앱 웹뷰  : /auth/app-callback 에서 쿠키의 verifier 와 티켓의 challenge 가 맞을 때만 세션을 만든다
 */

const TTL_MS = 120_000
const CHALLENGE_RE = /^[A-Za-z0-9_-]{43}$/

export const VERIFIER_COOKIE = 'ddkker_app_verifier'

export function challengeFor(verifier: string): string {
  return crypto.createHash('sha256').update(verifier).digest('base64url')
}

export function isChallenge(value: string | null | undefined): value is string {
  return typeof value === 'string' && CHALLENGE_RE.test(value)
}

function sign(body: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(body).digest('base64url')
}

export function signAppTicket(p: { uid: string; challenge: string }, secret: string, now = Date.now()): string {
  const body = Buffer.from(JSON.stringify({ uid: p.uid, ch: p.challenge, exp: now + TTL_MS })).toString('base64url')
  return `${body}.${sign(body, secret)}`
}

/** 티켓이 유효하고 verifier 가 맞으면 사용자 ID, 아니면 null. */
export function verifyAppTicket(
  ticket: string,
  verifier: string | null | undefined,
  secret: string,
  now = Date.now()
): string | null {
  if (!verifier) return null
  const parts = ticket.split('.')
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null
  const [body, sig] = parts
  const expected = Buffer.from(sign(body, secret))
  const given = Buffer.from(sig)
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) return null
  try {
    const p = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { uid?: unknown; ch?: unknown; exp?: unknown }
    if (typeof p.uid !== 'string' || typeof p.ch !== 'string' || typeof p.exp !== 'number') return null
    if (now > p.exp) return null
    const want = Buffer.from(p.ch)
    const got = Buffer.from(challengeFor(verifier))
    if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null
    return p.uid
  } catch {
    return null
  }
}

/** 티켓 서명 키. 새 환경변수 없이 서비스 키에서 용도별 키를 뽑는다. */
export function appTicketSecret(): string {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!base) throw new Error('SUPABASE_SERVICE_ROLE_KEY 가 없습니다')
  return crypto.createHmac('sha256', base).update('ddkker-app-ticket-v1').digest('hex')
}
