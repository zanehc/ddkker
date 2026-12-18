import { APP_UA_TOKEN } from "./app-context";

const IN_APP_PATTERN = /KAKAOTALK|NAVER\(inapp|Instagram|FBAN|FBAV|Line\//i;

/** 구글 로그인이 막히는 인앱 브라우저(카톡·네이버·인스타 등) 판별. 자사 앱은 제외. */
export function isInAppBrowser(ua: string | null | undefined): boolean {
  if (!ua) return false;
  if (ua.includes(APP_UA_TOKEN)) return false;
  return IN_APP_PATTERN.test(ua);
}
