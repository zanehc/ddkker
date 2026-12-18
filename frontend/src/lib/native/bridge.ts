/**
 * iOS·Android 앱(Capacitor) 안에서만 쓰는 연결 코드 (브라우저 전용).
 *
 * 앱은 이 사이트를 그대로 띄운다(mobile/capacitor.config.ts 의 server.url).
 * Capacitor 가 웹뷰에 window.Capacitor 를 넣어 주므로 사이트는 그 객체로 플러그인을 부른다.
 * 웹 묶음에 @capacitor 패키지를 넣지 않는다 — 웹 브라우저에서는 모두 웹 방식으로 대신한다.
 *
 * 앱 식별자는 mobile/app.config.json 의 urlScheme 과 같아야 한다.
 */

export const APP_SCHEME = 'com.ddkker.app'
export const AUTH_CALLBACK = `${APP_SCHEME}://auth-callback`

export type Listener = { remove: () => Promise<void> }
/** 앱에 주입된 addListener 는 Promise 가 아니라 Listener 를 바로 돌려주기도 한다. */
export type MaybeListener = Promise<Listener> | Listener

export interface AppPlugin {
  addListener: (
    event: 'appUrlOpen' | 'backButton' | 'appStateChange' | 'resume',
    cb: (ev: { url?: string; canGoBack?: boolean; isActive?: boolean }) => void
  ) => MaybeListener
  getLaunchUrl: () => Promise<{ url?: string } | undefined>
  getInfo: () => Promise<{ version: string; build: string }>
  exitApp: () => Promise<void>
}
export interface BrowserPlugin {
  open: (opts: { url: string; presentationStyle?: 'popover' | 'fullscreen' }) => Promise<void>
  close: () => Promise<void>
}
export interface SharePlugin {
  share: (opts: { title?: string; text?: string; url?: string; dialogTitle?: string }) => Promise<unknown>
}
export interface StatusBarPlugin {
  setStyle: (opts: { style: 'LIGHT' | 'DARK' | 'DEFAULT' }) => Promise<void>
  setBackgroundColor: (opts: { color: string }) => Promise<void>
}
export interface NetworkPlugin {
  addListener: (event: 'networkStatusChange', cb: (s: { connected: boolean }) => void) => MaybeListener
}

interface CapacitorGlobal {
  isNativePlatform?: () => boolean
  getPlatform?: () => string
  Plugins?: Record<string, unknown>
}

function cap(): CapacitorGlobal | null {
  if (typeof window === 'undefined') return null
  return (window as unknown as { Capacitor?: CapacitorGlobal }).Capacitor ?? null
}

/** 앱(웹뷰) 안에서 돌고 있는가. */
export function isNative(): boolean {
  const c = cap()
  return !!c && typeof c.isNativePlatform === 'function' && c.isNativePlatform()
}

export function platform(): 'ios' | 'android' | 'web' {
  const p = isNative() ? cap()?.getPlatform?.() : 'web'
  return p === 'ios' || p === 'android' ? p : 'web'
}

/** 네이티브 플러그인. 앱이 아니거나 그 플러그인이 없는 빌드면 null. */
export function plugin<T>(name: string): T | null {
  if (!isNative()) return null
  return (cap()?.Plugins?.[name] as T | undefined) ?? null
}

/** addListener 결과를 Promise 여부와 상관없이 정리 함수로 바꾼다. */
export function listen(l: MaybeListener | null | undefined): () => void {
  if (!l) return () => {}
  const p = Promise.resolve(l)
  return () => {
    void p.then((x) => x.remove()).catch(() => {})
  }
}

/** 바깥 주소를 시스템 브라우저(사파리 뷰·크롬 탭)로 연다. 웹에서는 새 탭. */
export async function openExternal(url: string): Promise<void> {
  const browser = plugin<BrowserPlugin>('Browser')
  if (browser) {
    await browser.open({ url })
    return
  }
  window.open(url, '_blank', 'noopener,noreferrer')
}

export type ShareResult = 'shared' | 'copied' | 'cancelled'

const isCancel = (e: unknown) => /cancel|abort/i.test(String((e as Error)?.name ?? '') + String((e as Error)?.message ?? e))

/**
 * 공유. 앱은 네이티브 공유창, 웹은 Web Share, 둘 다 없으면 주소를 복사한다.
 * 사용자가 공유창을 닫은 것은 오류가 아니다('cancelled').
 */
export async function share(opts: { title?: string; url?: string; text?: string }): Promise<ShareResult> {
  const native = plugin<SharePlugin>('Share')
  try {
    if (native) {
      await native.share({ ...opts, dialogTitle: '공유' })
      return 'shared'
    }
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      await navigator.share(opts)
      return 'shared'
    }
  } catch (e) {
    if (isCancel(e)) return 'cancelled'
    throw e
  }
  await navigator.clipboard.writeText(opts.url ?? opts.text ?? '')
  return 'copied'
}
