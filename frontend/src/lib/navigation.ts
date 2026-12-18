export const MOBILE_TABS: { href: string; label: string; icon: string }[] = [
  { href: "/", label: "홈", icon: "home" },
  { href: "/courses", label: "강의", icon: "courses" },
  { href: "/classroom", label: "내 강의실", icon: "classroom" },
  { href: "/community", label: "커뮤니티", icon: "community" },
  { href: "/mypage", label: "마이", icon: "my" },
];

/** 로그인·레슨 재생·관리자 화면에서는 하단 탭바를 숨긴다. */
export function isTabBarHidden(pathname: string): boolean {
  if (pathname === "/auth" || pathname.startsWith("/auth/")) return true;
  if (pathname === "/admin" || pathname.startsWith("/admin/")) return true;
  return /^\/courses\/[^/]+\/lessons\/[^/]+/.test(pathname);
}
