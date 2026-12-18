/** 잠깐 떴다 사라지는 한 줄 알림. 하단 탭바 위에 뜬다(브라우저 전용). */
export function showToast(message: string, ms = 2500): void {
  if (typeof document === 'undefined') return
  document.querySelector('[data-toast]')?.remove()
  const el = document.createElement('div')
  el.setAttribute('data-toast', '')
  el.setAttribute('role', 'status')
  el.textContent = message
  el.style.cssText = [
    'position:fixed',
    'left:50%',
    'bottom:calc(var(--tabbar-h, 0px) + 16px)',
    'transform:translateX(-50%)',
    'z-index:80',
    'max-width:calc(100vw - 32px)',
    'padding:10px 16px',
    'border-radius:9999px',
    'background:#181715',
    'color:#faf9f5',
    'font-size:14px',
    'line-height:1.4',
    'box-shadow:0 4px 16px rgba(0,0,0,.18)',
    'pointer-events:none',
  ].join(';')
  document.body.appendChild(el)
  window.setTimeout(() => el.remove(), ms)
}
