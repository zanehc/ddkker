'use client'

import { share } from '@/lib/native/bridge'
import { showToast } from '@/lib/toast'

interface Props {
  title: string
  /** 공유할 경로(예: `/courses/abc`). 현재 사이트 주소를 앞에 붙인다. */
  path: string
  className?: string
}

/** 공유 버튼. 앱은 네이티브 공유창, 웹은 Web Share, 둘 다 없으면 링크를 복사한다. */
export function ShareButton({ title, path, className }: Props) {
  async function onShare() {
    try {
      const result = await share({ title, url: new URL(path, location.origin).href })
      if (result === 'copied') showToast('링크를 복사했습니다')
    } catch {
      showToast('공유하지 못했습니다')
    }
  }

  return (
    <button
      type="button"
      onClick={onShare}
      aria-label="공유"
      className={
        className ??
        'inline-flex items-center justify-center w-11 h-11 shrink-0 rounded-md text-muted hover:text-ink hover:bg-surface-soft transition-colors'
      }
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M4 12v7a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-7M16 6l-4-4-4 4M12 2v14" />
      </svg>
    </button>
  )
}
