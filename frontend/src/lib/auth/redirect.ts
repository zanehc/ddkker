/** 로그인 후 이동 경로 검증: 같은 사이트의 상대 경로만 허용 (open redirect 방지) */
export function safeNext(next: string | null | undefined): string {
  if (!next) return "/";
  if (!next.startsWith("/")) return "/";
  if (/[\x00-\x1f\x7f\\]/.test(next)) return "/";
  if (next.startsWith("//") || next.startsWith("/\\")) return "/";
  return next;
}
