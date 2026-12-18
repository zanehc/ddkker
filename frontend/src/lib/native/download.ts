/**
 * 앱에서 자료 내려받기.
 * 파일은 시스템 브라우저가 받는다(웹뷰는 파일을 저장하지 못한다). 그런데 시스템 브라우저는 로그인돼 있지 않으므로,
 * 로그인된 웹뷰가 먼저 '잠깐 쓸 수 있는 파일 주소'를 받아 오고 그 주소만 브라우저에 넘긴다.
 */

const GENERIC = "파일을 받지 못했습니다. 잠시 뒤 다시 시도해 주세요.";

export type DownloadResult = { ok: true; url: string } | { ok: false; message: string };

export async function resolveDownload(
  href: string,
  origin: string,
  fetchImpl: typeof fetch = fetch
): Promise<DownloadResult> {
  try {
    const api = new URL(href, origin);
    api.searchParams.set("json", "1");
    const res = await fetchImpl(api.href, { credentials: "same-origin", headers: { Accept: "application/json" } });
    const body = (await res.json().catch(() => null)) as { url?: unknown; error?: unknown } | null;
    if (!res.ok) {
      return { ok: false, message: typeof body?.error === "string" && body.error ? body.error : GENERIC };
    }
    if (typeof body?.url !== "string" || !body.url.startsWith("https://")) return { ok: false, message: GENERIC };
    return { ok: true, url: body.url };
  } catch {
    return { ok: false, message: GENERIC };
  }
}
