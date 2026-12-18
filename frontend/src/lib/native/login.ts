'use client'

import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/lib/toast'
import { openExternal, plugin, type BrowserPlugin } from './bridge'
import { AUTH_CALLBACK, callbackPath, parseAuthCallback } from './oauth'

/**
 * 앱 안 소셜 로그인 (브라우저 전용).
 *
 * 구글·카카오는 앱 내장 화면(웹뷰)에서의 로그인을 막거나 불안정하다. 그래서 시스템 브라우저로 열고,
 * 끝나면 `com.ddkker.app://auth-callback` 으로 앱에 돌아온다. 돌아온 값은 사이트 안 콜백 경로로
 * 넘겨 서버가 세션 쿠키를 심게 한다(웹 로그인과 같은 코드가 마무리한다).
 */

const NEXT_KEY = 'ddkker:auth-next'
const HANDLED_KEY = 'ddkker:auth-handled'
const VERIFIER_COOKIE = 'ddkker_app_verifier'

function rememberNext(next: string) {
  try {
    localStorage.setItem(NEXT_KEY, next)
  } catch {
    /* 저장이 막혀 있으면 홈으로 돌아간다 */
  }
}

function base64url(bytes: Uint8Array): string {
  let s = ''
  bytes.forEach((b) => (s += String.fromCharCode(b)))
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function startNativeGoogleLogin(next: string): Promise<void> {
  rememberNext(next)
  const { data, error } = await createClient().auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: AUTH_CALLBACK, skipBrowserRedirect: true, queryParams: { prompt: 'select_account' } },
  })
  if (error || !data.url) throw new Error('로그인 주소를 만들지 못했습니다.')
  await openExternal(data.url)
}

/** 마이페이지 '로그인 방식 연결' — 로그인된 계정에 구글을 붙인다. */
export async function startNativeGoogleLink(next: string): Promise<void> {
  rememberNext(next)
  const { data, error } = await createClient().auth.linkIdentity({
    provider: 'google',
    options: { redirectTo: AUTH_CALLBACK, skipBrowserRedirect: true },
  })
  if (error || !data.url) throw new Error('연결 주소를 만들지 못했습니다.')
  await openExternal(data.url)
}

export async function startNativeKakaoLogin(next: string): Promise<void> {
  // 이 웹뷰만 아는 검증값. 서버는 돌아온 티켓과 이 값을 맞춰 본다(lib/auth/app-ticket.ts).
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(32)))
  const secure = location.protocol === 'https:' ? '; Secure' : ''
  document.cookie = `${VERIFIER_COOKIE}=${verifier}; Path=/; Max-Age=600; SameSite=Lax${secure}`
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const qs = new URLSearchParams({ app: '1', challenge: base64url(new Uint8Array(digest)), next })
  await openExternal(`${location.origin}/api/auth/kakao?${qs.toString()}`)
}

/**
 * 앱으로 돌아온 주소를 처리한다. 우리 로그인 복귀 주소였으면 true.
 * 같은 주소를 두 번 처리하지 않는다 — 앱을 연 주소(getLaunchUrl)는 화면을 옮겨도 계속 같은 값을 준다.
 */
export function handleAuthUrl(url: string | undefined): boolean {
  if (!url) return false
  const cb = parseAuthCallback(url)
  if (!cb) return false
  try {
    if (sessionStorage.getItem(HANDLED_KEY) === url) return true
    sessionStorage.setItem(HANDLED_KEY, url)
  } catch {
    /* 저장이 막혀 있어도 로그인은 진행한다 */
  }
  void plugin<BrowserPlugin>('Browser')?.close().catch(() => {})
  if (cb.kind === 'error') {
    showToast('로그인하지 못했습니다. 다시 시도해 주세요.')
    return true
  }
  let stored: string | null = null
  try {
    stored = localStorage.getItem(NEXT_KEY)
    localStorage.removeItem(NEXT_KEY)
  } catch {
    /* 무시 */
  }
  location.replace(callbackPath(cb, stored))
  return true
}
