export type BackAction = 'exit-fullscreen' | 'close-overlay' | 'back' | 'exit'

/** 열린 시트·모달을 찾는 선택자. 닫을 수 있는 화면은 이 중 하나를 달고 `ddkker:close-overlay` 를 듣는다. */
export const OVERLAY_SELECTOR = '[data-sheet-open], [role="dialog"]'
export const CLOSE_OVERLAY_EVENT = 'ddkker:close-overlay'

/** Android 뒤로가기 버튼이 할 일. 안쪽 것부터 닫고, 더 갈 곳이 없을 때만 앱을 끝낸다. */
export function decideBack(s: { fullscreen: boolean; overlayOpen: boolean; canGoBack: boolean }): BackAction {
  if (s.fullscreen) return 'exit-fullscreen'
  if (s.overlayOpen) return 'close-overlay'
  return s.canGoBack ? 'back' : 'exit'
}
