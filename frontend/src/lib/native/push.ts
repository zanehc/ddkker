'use client'

import { createClient } from '@/lib/supabase/client'
import { safeNext } from '@/lib/auth/redirect'
import { listen, platform, plugin, type AppPlugin, type MaybeListener } from './bridge'

/**
 * 앱 푸시 알림 (브라우저 전용). @capacitor-firebase/messaging 플러그인을 쓴다.
 *   - 로그인한 사용자만 등록한다. 알림 권한도 그때 묻는다.
 *   - 토큰은 하루에 한 번 서버에 다시 알린다(last_seen_at 갱신, 토큰 변경 반영).
 *   - 로그아웃하면 서버에서 이 기기 토큰을 지운다.
 */

interface MessagingPlugin {
  checkPermissions: () => Promise<{ receive: string }>
  requestPermissions: () => Promise<{ receive: string }>
  getToken: () => Promise<{ token: string }>
  deleteToken: () => Promise<void>
  addListener: (
    event: 'notificationActionPerformed' | 'tokenReceived',
    cb: (ev: { token?: string; notification?: { data?: Record<string, unknown> } }) => void
  ) => MaybeListener
}

const TOKEN_KEY = 'ddkker:push-token'
const SENT_KEY = 'ddkker:push-sent-at'
const USER_KEY = 'ddkker:push-user'
const DAY_MS = 24 * 60 * 60 * 1000

const messaging = () => plugin<MessagingPlugin>('FirebaseMessaging')

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key)
    else localStorage.setItem(key, value)
  } catch {
    /* 무시 */
  }
}

async function sendToken(token: string, userId: string): Promise<void> {
  const os = platform()
  if (os === 'web') return
  let appVersion: string | undefined
  try {
    appVersion = (await plugin<AppPlugin>('App')?.getInfo())?.version
  } catch {
    /* 버전을 몰라도 등록은 한다 */
  }
  const res = await fetch('/api/devices', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, platform: os, appVersion }),
  })
  if (res.ok) {
    write(TOKEN_KEY, token)
    write(SENT_KEY, String(Date.now()))
    write(USER_KEY, userId)
  }
}

/** 로그인 상태면 알림 권한을 묻고 이 기기를 등록한다. 앱이 아니거나 로그아웃 상태면 아무것도 하지 않는다. */
export async function registerPush(): Promise<void> {
  const fm = messaging()
  if (!fm) return
  const { data } = await createClient().auth.getSession()
  if (!data.session) return

  let permission = (await fm.checkPermissions()).receive
  if (permission === 'prompt' || permission === 'prompt-with-rationale') {
    permission = (await fm.requestPermissions()).receive
  }
  if (permission !== 'granted') return

  const { token } = await fm.getToken()
  if (!token) return
  // 같은 사람·같은 토큰으로 하루 안에 알렸으면 건너뛴다. 계정이 바뀌었으면 바로 다시 알린다.
  const userId = data.session.user.id
  const fresh =
    read(TOKEN_KEY) === token && read(USER_KEY) === userId && Date.now() - Number(read(SENT_KEY) ?? 0) < DAY_MS
  if (!fresh) await sendToken(token, userId)
}

/** 로그아웃 직전에 부른다(아직 로그인 상태여야 서버가 받아 준다). */
export async function unregisterPush(): Promise<void> {
  const fm = messaging()
  if (!fm) return
  const token = read(TOKEN_KEY)
  write(TOKEN_KEY, null)
  write(SENT_KEY, null)
  write(USER_KEY, null)
  try {
    if (token) {
      await fetch('/api/devices', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token }),
      })
    }
    // 기기 쪽 토큰도 버린다 — 다음 로그인 때 새 토큰을 받는다.
    await fm.deleteToken()
  } catch {
    /* 네트워크가 없어도 로그아웃은 계속한다. 남은 토큰은 다음 로그인 때 주인이 바뀐다. */
  }
}

/** 알림을 눌렀을 때 그 화면으로 가고, 토큰이 바뀌면 서버에 알린다. 정리 함수를 돌려준다. */
export function listenPush(): () => void {
  const fm = messaging()
  if (!fm) return () => {}
  const offTap = listen(
    fm.addListener('notificationActionPerformed', (ev) => {
      const path = ev.notification?.data?.path
      if (typeof path === 'string') location.assign(safeNext(path))
    })
  )
  const offToken = listen(
    fm.addListener('tokenReceived', (ev) => {
      const userId = read(USER_KEY)
      if (ev.token && userId && ev.token !== read(TOKEN_KEY)) void sendToken(ev.token, userId).catch(() => {})
    })
  )
  return () => {
    offTap()
    offToken()
  }
}
