import { safeNext } from '@/lib/auth/redirect'

/** mobile/app.config.json 의 urlScheme 과 같아야 한다. */
export const APP_SCHEME = 'com.ddkker.app'
export const AUTH_CALLBACK = `${APP_SCHEME}://auth-callback`

export type AuthCallback =
  /** 구글(Supabase PKCE). 검증값은 로그인을 시작한 웹뷰의 쿠키에 있다. */
  | { kind: 'code'; code: string; next: string | null }
  /** 카카오. 서버가 서명한 일회용 티켓 — 웹뷰 쿠키의 검증값이 있어야 쓸 수 있다. */
  | { kind: 'ticket'; ticket: string; next: string | null }
  | { kind: 'error'; message: string }

/**
 * 로그인 뒤 앱으로 돌아온 주소(`com.ddkker.app://auth-callback?...`)를 읽는다.
 * 우리 복귀 주소가 아니거나 쓸 값이 없으면 null.
 */
export function parseAuthCallback(url: string): AuthCallback | null {
  if (!url || !url.startsWith(AUTH_CALLBACK)) return null
  const rest = url.slice(AUTH_CALLBACK.length)
  if (rest && !/^[/?#]/.test(rest)) return null // com.ddkker.app://auth-callbackX 같은 주소

  const hashAt = rest.indexOf('#')
  const beforeHash = hashAt >= 0 ? rest.slice(0, hashAt) : rest
  const queryAt = beforeHash.indexOf('?')
  const qs = new URLSearchParams(
    [queryAt >= 0 ? beforeHash.slice(queryAt + 1) : '', hashAt >= 0 ? rest.slice(hashAt + 1) : '']
      .filter(Boolean)
      .join('&')
  )

  const failure = qs.get('error_description') || qs.get('error')
  if (failure) return { kind: 'error', message: failure }

  const rawNext = qs.get('next')
  const next = rawNext === null ? null : safeNext(rawNext)
  const code = qs.get('code')
  if (code) return { kind: 'code', code, next }
  const ticket = qs.get('ticket')
  if (ticket) return { kind: 'ticket', ticket, next }
  return null
}

/**
 * 복귀 값을 세션으로 바꿔 줄 사이트 안 경로. 웹뷰가 이 경로로 이동하면 서버가 세션 쿠키를 심는다.
 * @param storedNext 로그인을 시작할 때 웹뷰에 적어 둔 돌아갈 경로
 */
export function callbackPath(cb: Exclude<AuthCallback, { kind: 'error' }>, storedNext: string | null): string {
  const next = cb.next ?? safeNext(storedNext)
  const qs = new URLSearchParams(cb.kind === 'code' ? { code: cb.code, next } : { ticket: cb.ticket, next })
  return `${cb.kind === 'code' ? '/auth/callback' : '/auth/app-callback'}?${qs.toString()}`
}
