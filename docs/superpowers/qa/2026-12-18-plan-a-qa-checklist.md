
## DB: apply 011 + run new rls_test cases
(Run in Supabase SQL Editor on a non-production/staging DB or after backup; then run supabase/tests/rls_test.sql cases 11-1..11-6.)
- [ ] Run `011_app_readiness.sql` twice: both runs finish without error (idempotent).
- [ ] `SELECT count(*) FROM profiles WHERE kakao_id IS NOT NULL` equals number of auth.users with raw_user_meta_data->>'kakao_id' set.
- [ ] profiles_provider_check accepts google/kakao/email/apple; new email sign-up creates a profile without error.
- [ ] 11-1: other user's user_blocks -> 0 rows.
- [ ] 11-2: INSERT reports with another reporter_id -> RLS violation.
- [ ] 11-3: normal user SELECT reports -> 0 rows; admin sees rows.
- [ ] 11-4: other user's lesson_progress -> 0 rows.
- [ ] 11-5: DELETE FROM auth.users for a test user with posts+payments succeeds; payments row remains with user_id IS NULL; posts row remains with user_id IS NULL.
- [ ] 11-6: authenticated role calling find_user_id_by_email -> permission denied; service_role returns uuid (case-insensitive match).
- [ ] courses.highlights contain no "영구 수강" (now "12개월 수강").

## Kakao login (after 011 applied; staging/non-prod only)
- [ ] New Kakao user (with email) logs in -> lands logged in on home; profiles row has kakao_id and provider='kakao'.
- [ ] Same Kakao user logs in again -> same auth user id (admin member list shows no duplicate); display_name/avatar not overwritten.
- [ ] Kakao user without email (kakao_<id>@ddkker.local) logs in twice -> same user id both times.
- [ ] Existing user whose profile kakao_id is NULL but email matches -> logs into existing account and kakao_id gets filled.
- [ ] /api/auth/kakao?next=/classroom -> after login lands on /classroom; next=//evil.com or https://evil.com -> lands on /.
- [ ] Google login still works; existing Google user's display_name/avatar unchanged after re-login.
- [ ] (Task3) 앱 UA로 로그인 후/전 프리미엄 강의 상세·레슨 잠금 문구, 마이페이지/내강의실에 구매·가격 노출 0건

## Account deletion (Task 5; after 011 applied; staging/test account only)
- [ ] Test account writes a post + comment (and a lesson comment), then 마이페이지 -> 회원 탈퇴: button disabled until `탈퇴` typed; confirm modal shown; success redirects to `/`.
- [ ] DELETE /api/account returns 200 `{ok:true}`; without login 401; body without `{confirm:'탈퇴'}` -> 400.
- [ ] Re-login with the deleted account is impossible (Google/Kakao creates a fresh account, not the old one).
- [ ] The post/comment/lesson comment remain and show `탈퇴한 회원` as author (community list, detail, comments, lesson comments).
- [ ] Admin payments list still shows the deleted user's payment/enrollment rows (user_id NULL, shown as `탈퇴한 회원`); admin dashboard loads.
- [ ] Deleting a user with payments + enrollments + posts does not fail (FK SET NULL from 011).
- [ ] Session cookies are cleared after deletion (no sb-* cookies; refresh stays logged out).
- [ ] /account-deletion is reachable logged out; Footer link "계정 삭제 안내" present (web and app variants); privacy page 제3조 shows 결제·수강 기록 5년.

## Report / Block (Task 6; after 011 applied; staging/test accounts only)
- [ ] Account A blocks B (⋯ -> 이 사용자 차단) -> B's posts disappear from /community list, B's post detail 404s, B's comments vanish in post detail and lesson comments for A.
- [ ] Logged-out view (and account C) still shows B's posts/comments unchanged (no block filter).
- [ ] ⋯ menu not shown on own posts/comments; logged-out click on 신고하기/차단 redirects to login.
- [ ] A reports a post -> 201 "신고가 접수되었습니다"; reporting the same target again -> 200 {duplicate:true} "이미 신고한 항목입니다".
- [ ] Report appears at /admin/reports with reason, content excerpt, author; non-admin gets redirected to /.
- [ ] 숨김 처리 -> target disappears from /community (post) / post detail comments (comment, needs comments.is_hidden from 011) / lesson comments; ALL open reports for that target become 처리됨.
- [ ] 기각 -> only that report becomes 기각; target still visible.
- [ ] DELETE /api/blocks?userId=B unblocks; POST /api/blocks with own id -> 400; without login 401.
- [ ] Deleted-account (user_id NULL) posts stay visible to a user who blocked others; ⋯ shows 신고하기 only (no 차단).

## Account linking (Task 7; staging/test accounts only)
- [ ] USER CHECKPOINT: Supabase Dashboard -> Authentication -> Sign In / Providers -> enable "Manual linking" (required for Google linkIdentity).
- [ ] Email account logs in -> 마이페이지 "로그인 방식 연결" -> Google 연결하기 -> Google consent -> returns to /mypage with Google 연결됨; log out, log in with Google -> same account (same 수강 강의).
- [ ] Same for Kakao: 연결하기 -> Kakao consent -> /mypage?linked=kakao, 카카오 연결됨; log out, log in with Kakao -> same account.
- [ ] Kakao id already owned by another account WITH enrollments/payments -> /mypage?link_error=kakao_in_use shows "이미 다른 계정에 연결된 카카오 계정입니다. 해당 계정으로 로그인해 주세요."; nothing changes.
- [ ] Kakao id owned by another account with NO enrollments/payments -> moves to current account; logging in with Kakao now lands in the current account.
- [ ] Logged out hitting /api/auth/kakao?mode=link or /api/auth/kakao/link -> redirected to /auth/login (no Kakao redirect); no kakao_oauth_mode cookie left after any callback exit.
- [ ] Normal Kakao login (no mode) still works exactly as before.
- [ ] 로그인 화면 shows "웹에서 쓰던 방식으로 로그인하면 구매한 강의가 그대로 보입니다."

## Mobile base (Task 8)
- [ ] Chrome 390x844: 하단 탭바 5개(홈/강의/내 강의실/커뮤니티/마이) 표시, 탭 이동 시 활성 색상 변경, 본문 마지막이 탭바에 가려지지 않음
- [ ] 데스크톱(>=768px): 탭바·하단 여백 없음
- [ ] /auth/login, 레슨 재생 화면, /admin: 탭바 없음
- [ ] 모바일 햄버거 메뉴를 열면 탭바 위로 덮임(z 60 > 50)
- [ ] iOS Safari 시뮬레이터: 로그인/검색/댓글 입력 포커스 시 화면 확대 없음
- [ ] iPhone 노치/홈 인디케이터: 탭바가 safe-area 만큼 위로 올라옴
- [ ] 카카오톡 인앱 브라우저에서 /auth/login 안내 표시, 일반 브라우저·DdkkerApp에서는 미표시
- [ ] Lighthouse: manifest 인식, 아이콘 192/512, apple-touch-icon
- [ ] 앱(DdkkerApp) UA: Footer 숨김, TopNav에 프리미엄 없음(내 강의실·외주 의뢰는 있음)

## Responsive (logged-in pages) (Task 9)
Capture 불가(로그인 필요) - 코드 검토만 수행. 390 / 768 / 1280 폭에서 가로 스크롤 0, 겹침 없음 확인할 것.
- [ ] /mypage: 프리미엄 강의 행(수강하기/재구매 버튼 44px), LinkedAccounts, 회원 탈퇴 섹션 줄바꿈
- [ ] /classroom: 권한 박스 + "프리미엄 보기"(웹만) 버튼 44px, 카드 그리드 1열/2열/3열
- [ ] /community/new, /community/[id]: 게시판 칩 44px, 긴 URL/제목 break-words, 신고·차단 메뉴(ReportBlockMenu) 열림 위치가 화면 밖으로 안 나감
- [ ] /admin (대시보드): 390px에서 상단 바 햄버거 -> 드로어(z-60) 열림/닫힘(배경 탭, ESC, 링크 이동), md 이상은 기존 사이드바
- [ ] /admin 대시보드 프리미엄 매출 표: 390px 카드 / 768px+ 표
- [ ] /admin/members, /admin/resources: 390px 카드 목록, 취소/공개/삭제 버튼 44px, 768px+ 표
- [ ] /admin/courses, /admin/faqs, /admin/inquiries, /admin/reports, /admin/courses/[id]/lessons: 폼·버튼 44px, 가로 스크롤 없음
- [ ] /premium(웹, 로그인 상태): PurchaseButton - 결제수단 선택(2개일 때)/휴대폰 입력/전체폭 구매 버튼. PortOne 테스트 채널로 결제창 열림, 결제 후 /premium/complete 이동 (DB 쓰기이므로 수동)
- [ ] 앱(DdkkerApp UA) 에서 가격·구매 버튼 미노출 유지

## Lesson progress (Task 10)
Requires migration 011 applied (DB write) - verify on staging/after apply.
- [ ] 레슨 화면: "완료로 표시" 토글 -> 새로고침 후 유지, 해제 시 DELETE 반영, 네트워크 실패 시 롤백 + 오류 문구
- [ ] 영상 끝까지 재생(ended) -> 자동 완료 1회 POST
- [ ] 비로그인: 토글 미노출 / API 401. 미구매 프리미엄 레슨 POST -> 403. /api/lessons/abc/progress -> 400
- [ ] 이전/다음 레슨 이동, 첫 레슨 이전·마지막 레슨 다음 없음
- [ ] 목차: 모바일 하단 시트(z-60), md+ 우측 패널, 현재 레슨 강조, 완료 체크, ESC/배경 탭/`window.dispatchEvent(new Event('ddkker:close-overlay'))`로 닫힘, 열린 동안 [data-sheet-open] 존재
- [ ] /classroom: 진도 바(%)와 이어보기(첫 미완료 레슨), 전부 완료/미시작 시 첫 레슨
