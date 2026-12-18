'use client'

import { useEffect } from 'react'
import { signalNativeReady, waitForFonts } from '@/lib/native/boot-splash'

/**
 * 첫 화면이 그려졌음을 앱에 알린다(앱은 그때 네이티브 시작 화면을 걷는다).
 * 사이트는 서버에서 첫 화면을 그려 보내므로 따로 웹 로딩 화면을 덮지 않는다 —
 * 글꼴이 준비되고 두 프레임이 지난 뒤 신호만 보낸다.
 */
export function BootSplash() {
  useEffect(() => {
    let cancelled = false
    void waitForFonts().then(() => {
      requestAnimationFrame(() =>
        requestAnimationFrame(() => {
          if (!cancelled) signalNativeReady()
        })
      )
    })
    return () => {
      cancelled = true
    }
  }, [])
  return null
}
