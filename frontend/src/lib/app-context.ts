export const APP_UA_TOKEN = "DdkkerApp";

export function isAppUserAgent(ua: string | null | undefined): boolean {
  return !!ua && ua.includes(APP_UA_TOKEN);
}

/** 앱에서 /premium(및 하위) 진입 시 이동할 경로. 해당 없으면 null. */
export function appRedirect(pathname: string, isApp: boolean): string | null {
  if (!isApp) return null;
  if (pathname === "/premium" || pathname.startsWith("/premium/")) return "/courses";
  return null;
}
