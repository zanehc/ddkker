export type LinkKind = 'internal' | 'external' | 'download' | 'scheme'

const DOWNLOAD_PREFIX = '/api/resources/download/'

const bareHost = (host: string) => host.replace(/^www\./, '')

/**
 * 앱 안에서 링크를 어디로 열지 정한다.
 *   internal — 앱 웹뷰에서 그대로 이동
 *   external — 시스템 브라우저(유튜브 등 바깥 사이트)
 *   download — 우리 사이트의 자료 내려받기. 웹뷰는 파일을 저장하지 못하므로 시스템 브라우저로
 *   scheme   — mailto:, tel: 등. OS 에 맡긴다
 *
 * www 유무만 다른 우리 도메인은 같은 사이트로 본다(ddkker.com 은 www.ddkker.com 으로 넘어간다).
 */
export function classifyLink(href: string, currentOrigin: string): LinkKind {
  let url: URL
  let origin: URL
  try {
    origin = new URL(currentOrigin)
    url = new URL(href, origin)
  } catch {
    return 'internal'
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return 'scheme'
  const sameSite = url.protocol === origin.protocol && bareHost(url.host) === bareHost(origin.host)
  if (!sameSite) return 'external'
  return url.pathname.startsWith(DOWNLOAD_PREFIX) ? 'download' : 'internal'
}
