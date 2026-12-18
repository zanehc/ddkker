/**
 * 앱 시작 화면 조율 (브라우저 전용).
 *
 * 앱은 네이티브 시작 화면(mobile/resources/splash.png)을 웹뷰 위에 덮어 두고,
 * 사이트가 `window.__ddkkerAppReady = true` 로 "첫 화면을 그렸다"고 알려 주면 걷어 낸다
 * (iOS SceneDelegate.swift · Android MainActivity.java). 신호가 없어도 몇 초 뒤에는 걷는다.
 */

type ReadyWindow = Window & { __ddkkerAppReady?: boolean }

export function signalNativeReady(): void {
  if (typeof window === 'undefined') return
  ;(window as ReadyWindow).__ddkkerAppReady = true
}

/** 글꼴이 준비될 때까지 기다린다(늦어도 limitMs). 글꼴이 바뀌며 화면이 출렁이는 모습을 가린다. */
export function waitForFonts(limitMs = 1500): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return Promise.resolve()
  return Promise.race([
    document.fonts.ready.then(() => undefined),
    new Promise<void>((resolve) => setTimeout(resolve, limitMs)),
  ])
}
