'use client'

import { useEffect } from 'react'
import { CLOSE_OVERLAY_EVENT } from './back'

/** 열려 있는 동안 Android 뒤로가기(`ddkker:close-overlay`)로 닫히게 한다. */
export function useCloseOverlay(open: boolean, close: () => void): void {
  useEffect(() => {
    if (!open) return
    window.addEventListener(CLOSE_OVERLAY_EVENT, close)
    return () => window.removeEventListener(CLOSE_OVERLAY_EVENT, close)
    // close 는 매 렌더마다 새로 만들어져도 동작이 같다.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
}
