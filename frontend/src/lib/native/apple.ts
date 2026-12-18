'use client'

import { createClient } from '@/lib/supabase/client'
import { plugin } from './bridge'

/**
 * Sign in with Apple (iOS 앱 전용, 브라우저 전용 코드).
 *
 * 네이티브 로그인 창(@capgo/capacitor-social-login)이 준 ID 토큰을 Supabase 에 넘겨 세션을 만든다.
 * nonce: Apple 에는 sha256(nonce) 를, Supabase 에는 원문을 준다 — Supabase 가 토큰 안의 값과 맞춰 본다.
 */

interface SocialLoginPlugin {
  initialize: (opts: { apple?: { clientId?: string; redirectUrl?: string } }) => Promise<void>
  login: (opts: { provider: 'apple'; options: { nonce?: string; scopes?: string[] } }) => Promise<{
    result?: {
      idToken?: string | null
      authorizationCode?: string | null
      accessToken?: { token?: string } | null
      profile?: { givenName?: string | null; familyName?: string | null } | null
    }
  }>
}

/** 사용자가 로그인 창을 닫은 경우. 화면에 오류로 띄우지 않는다. */
export class AppleLoginCancelled extends Error {}

const APPLE_CLIENT_ID = 'com.ddkker.app'

async function sha256Hex(text: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * @param mode login = 이 Apple 계정으로 로그인(없으면 가입), link = 로그인된 계정에 Apple 을 연결
 */
export async function nativeAppleSignIn(mode: 'login' | 'link'): Promise<void> {
  const social = plugin<SocialLoginPlugin>('SocialLogin')
  if (!social) throw new Error('이 앱 버전에서는 Apple 로그인을 쓸 수 없습니다. 앱을 업데이트해 주세요.')

  const nonce = Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => b.toString(16).padStart(2, '0')).join('')
  let result
  try {
    await social.initialize({ apple: { clientId: APPLE_CLIENT_ID, redirectUrl: '' } })
    const login = await social.login({
      provider: 'apple',
      options: { nonce: await sha256Hex(nonce), scopes: ['email', 'name'] },
    })
    result = login.result
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e)
    if (/cancel|취소|1001|dismiss/i.test(message)) throw new AppleLoginCancelled()
    throw new Error('Apple 로그인을 마치지 못했습니다. 다시 시도해 주세요.')
  }
  if (!result?.idToken) throw new Error('로그인 정보를 받지 못했습니다. 다시 시도해 주세요.')

  const supabase = createClient()
  const credentials = { provider: 'apple' as const, token: result.idToken, nonce }
  const { error } =
    mode === 'link' ? await supabase.auth.linkIdentity(credentials) : await supabase.auth.signInWithIdToken(credentials)
  if (error) {
    throw new Error(
      mode === 'link'
        ? '이미 다른 계정에 연결된 Apple 계정이거나 연결에 실패했습니다.'
        : 'Apple 로그인을 마치지 못했습니다. 다시 시도해 주세요.'
    )
  }

  // 기본 모드에서는 인가 코드가 accessToken.token 에 들어오기도 한다.
  const authorizationCode = result.authorizationCode ?? result.accessToken?.token ?? undefined
  const name = [result.profile?.familyName, result.profile?.givenName].filter(Boolean).join('') || undefined
  // 실패해도 로그인은 끝났다 — 토큰 보관은 다음 로그인 때 다시 시도된다.
  await fetch('/api/auth/apple/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ authorizationCode, name, mode }),
  }).catch(() => {})
}
