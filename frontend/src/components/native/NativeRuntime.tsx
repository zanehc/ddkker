'use client'

import { useEffect } from 'react'
import {
  isNative,
  listen,
  openExternal,
  platform,
  plugin,
  type AppPlugin,
  type NetworkPlugin,
  type StatusBarPlugin,
} from '@/lib/native/bridge'
import { CLOSE_OVERLAY_EVENT, OVERLAY_SELECTOR, decideBack } from '@/lib/native/back'
import { resolveDownload } from '@/lib/native/download'
import { classifyLink } from '@/lib/native/links'
import { handleAuthUrl } from '@/lib/native/login'
import { cleanupPushIfSignedOut, listenPush, registerPush } from '@/lib/native/push'
import { createClient } from '@/lib/supabase/client'
import { showToast } from '@/lib/toast'

/**
 * 앱(iOS·Android) 안에서만 켜지는 동작. 웹 브라우저에서는 아무것도 하지 않는다.
 *   - <html> 에 is-ios / is-android 클래스 (앱 전용 스타일용)
 *   - 두 손가락 확대를 막는다(앱 화면처럼)
 *   - 바깥 주소·자료 내려받기 링크는 시스템 브라우저로
 *   - Android 뒤로가기: 전체 화면 → 열린 시트·모달 → 앞 화면 → 더 없으면 종료
 *   - 상태바 색, 오프라인 알림
 *   - 푸시 알림: 로그인돼 있으면 기기 등록, 알림을 누르면 그 화면으로
 *   - 소셜 로그인 뒤 앱으로 돌아온 주소 처리(앱이 꺼져 있다가 그 주소로 켜진 경우 포함)
 */
export function NativeRuntime() {
  useEffect(() => {
    if (!isNative()) return
    const os = platform()
    document.documentElement.classList.add('is-native-app', `is-${os}`)

    const viewport = document.querySelector<HTMLMetaElement>('meta[name="viewport"]')
    viewport?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented) return
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null
      if (!a) return
      const href = a.getAttribute('href') || ''
      if (!href || href.startsWith('#') || href.startsWith('javascript:')) return
      const kind = classifyLink(href, location.origin)
      if (kind === 'internal') {
        // 새 창으로 열라는 내부 링크는 앱에 새 창이 없으니 같은 화면에서 연다.
        if (a.target === '_blank') {
          e.preventDefault()
          location.href = new URL(href, location.href).href
        }
        return
      }
      e.preventDefault()
      const url = new URL(href, location.href).href
      if (kind === 'scheme') location.href = url
      else if (kind === 'download') {
        // 시스템 브라우저는 로그인돼 있지 않다 — 웹뷰가 파일 주소를 받아 넘긴다.
        void resolveDownload(url, location.origin).then((r) =>
          r.ok ? openExternal(r.url) : showToast(r.message)
        )
      } else void openExternal(url)
    }
    document.addEventListener('click', onClick)

    const cleanups: Array<() => void> = [() => document.removeEventListener('click', onClick)]

    const app = plugin<AppPlugin>('App')
    if (app) {
      cleanups.push(listen(app.addListener('appUrlOpen', (ev) => void handleAuthUrl(ev?.url))))
      void app
        .getLaunchUrl()
        .then((launch) => handleAuthUrl(launch?.url))
        .catch(() => {})
    }
    if (os === 'android' && app) {
      cleanups.push(
        listen(
          app.addListener('backButton', (ev) => {
            const action = decideBack({
              fullscreen: !!document.fullscreenElement,
              overlayOpen: !!document.querySelector(OVERLAY_SELECTOR),
              canGoBack: !!ev?.canGoBack,
            })
            if (action === 'exit-fullscreen') void document.exitFullscreen()
            else if (action === 'close-overlay') window.dispatchEvent(new Event(CLOSE_OVERLAY_EVENT))
            else if (action === 'back') window.history.back()
            else void app.exitApp()
          })
        )
      )
    }

    const statusBar = plugin<StatusBarPlugin>('StatusBar')
    if (statusBar) {
      // LIGHT = 밝은 배경 위 어두운 글자
      void statusBar.setStyle({ style: 'LIGHT' }).catch(() => {})
      if (os === 'android') void statusBar.setBackgroundColor({ color: '#faf9f5' }).catch(() => {})
    }

    const network = plugin<NetworkPlugin>('Network')
    if (network) {
      cleanups.push(
        listen(
          network.addListener('networkStatusChange', (s) => {
            if (!s.connected) showToast('오프라인 상태입니다')
          })
        )
      )
    }

    // 푸시: 지금 로그인돼 있으면 등록하고, 이 화면에서 로그인하면(이메일 로그인 등) 그때 등록한다.
    cleanups.push(listenPush())
    // 앱 밖에서 로그아웃됐으면(웹에서 로그아웃, 세션 만료) 이 기기로 알림이 더 가지 않게 정리한다.
    void cleanupPushIfSignedOut()
      .then(() => registerPush())
      .catch(() => {})
    const { data: authSub } = createClient().auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') void registerPush().catch(() => {})
      if (event === 'SIGNED_OUT') void cleanupPushIfSignedOut().catch(() => {})
    })
    cleanups.push(() => authSub.subscription.unsubscribe())

    return () => cleanups.forEach((fn) => fn())
  }, [])

  return null
}
