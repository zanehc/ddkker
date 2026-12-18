import { describe, expect, it } from 'vitest'
import { decideBack } from './back'

describe('decideBack (Android 뒤로가기)', () => {
  it('영상 전체 화면이면 전체 화면부터 나온다', () => {
    expect(decideBack({ fullscreen: true, overlayOpen: true, canGoBack: true })).toBe('exit-fullscreen')
  })
  it('시트·모달이 열려 있으면 그것만 닫는다', () => {
    expect(decideBack({ fullscreen: false, overlayOpen: true, canGoBack: true })).toBe('close-overlay')
    expect(decideBack({ fullscreen: false, overlayOpen: true, canGoBack: false })).toBe('close-overlay')
  })
  it('앞 화면이 있으면 뒤로 간다', () => {
    expect(decideBack({ fullscreen: false, overlayOpen: false, canGoBack: true })).toBe('back')
  })
  it('더 갈 곳이 없을 때만 앱을 끝낸다', () => {
    expect(decideBack({ fullscreen: false, overlayOpen: false, canGoBack: false })).toBe('exit')
  })
})
