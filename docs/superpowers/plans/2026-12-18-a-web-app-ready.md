# Plan A — 웹 기반 정비 + UI/UX 고도화 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 앱 출시 전에 웹(ddkker.com)을 앱이 띄울 수 있는 상태로 만든다 — 카카오 로그인 복구, 앱 판별과 결제 숨김, 계정 삭제·연결, 커뮤니티 신고·차단, 모바일 UX(하단 탭바·반응형·레슨 이동·진도).

**Architecture:** Next.js 14 app router 그대로. 앱 판별은 User-Agent 토큰 `DdkkerApp` 하나로 서버(미들웨어·서버 컴포넌트)와 클라이언트가 공유한다. DB 변경은 `supabase/migrations/011_*.sql` 한 파일에 모은다. 순수 로직은 `src/lib/*`로 빼서 vitest로 검증한다.

**Tech Stack:** Next.js 14.2, React 18, Supabase(@supabase/ssr 0.5, supabase-js 2.45), Tailwind 3.4, vitest(신규 devDep).

**Spec:** `docs/superpowers/specs/2026-12-18-mobile-app-and-ux-upgrade-design.md` (5.3, 5.4, 5.5, 5.8, 9장)

**후속 계획:** Plan B(`2026-12-18-b-native-app.md`) — 앱 셸·네이티브 로그인·푸시. Plan C(`2026-12-18-c-store-release.md`) — 스토어 출시.

## Global Constraints

- 앱 UA 토큰: `DdkkerApp` (Plan B의 `appendUserAgent`와 일치해야 함).
- 앱 URL 스킴: `com.ddkker.app://auth-callback` (Plan B에서 사용, 이 계획에선 `next`/리다이렉트 검증 대상).
- 앱(iOS·Android)에서는 가격·구매 버튼·`/premium` 링크·"웹에서 구매" 안내를 어디에도 노출하지 않는다. 앱에서 `/premium*` 진입 → `/courses` 리다이렉트.
- 앱 잠긴 유료 강의 문구(정확히): `수강 중인 계정으로 로그인하면 시청할 수 있습니다.`
- 로그인 화면 안내 문구(정확히): `웹에서 쓰던 방식으로 로그인하면 구매한 강의가 그대로 보입니다.`
- 탈퇴 시 결제·수강 기록은 사용자 연결만 끊고 보존(전자상거래법 5년). 게시글·댓글 작성자는 `탈퇴한 회원`으로 표시.
- 하단 탭바(<768px): 홈 `/` · 강의 `/courses` · 내 강의실 `/classroom` · 커뮤니티 `/community` · 마이 `/mypage`. 로그인·레슨 재생 화면에선 숨김. z-index: 탭 50 / 드로어 60 / 모달 70.
- 입력 글자 16px 이상, 터치 영역 44px 이상.
- `@capacitor/*` 패키지를 frontend에 설치하지 않는다.
- 웹 결제 흐름(PortOne KPN)은 웹에서 그대로 동작해야 한다.

## Review Focus

- `next` 파라미터에 `//evil.com`, `https://evil.com`, `/\evil` 같은 값이 오면 로그인 후 외부로 튀지 않고 `/`로 가야 한다 → Task 2 `safeNext` 테스트.
- 카카오 이메일 미제공 사용자가 다시 로그인하면 새 계정이 아니라 기존 계정으로 들어가야 한다(사용자 1000명 넘어도) → Task 2 `findKakaoUserId` 테스트.
- 글·댓글·결제 기록이 있는 사용자가 탈퇴해도 삭제가 실패하지 않아야 한다 → Task 4 RLS/FK SQL 테스트, Task 5 수동 검증.
- 앱 UA로 `/premium/complete?paymentId=...`(결제 리다이렉트 복귀)가 열리면 `/courses`로 보내되, 웹 UA는 그대로 결과 화면 → Task 3 `appRedirect` 테스트.
- 차단한 사용자의 글이 목록·상세·댓글 모두에서 안 보여야 하고, 비로그인 사용자에겐 차단 필터 없이 정상 목록 → Task 6 `filterBlocked` 테스트.

---

### Task 0: 기준 브랜치 정리 (체크포인트)

- [ ] **Step 1:** `feat/portone-kpn`을 push하고 main 대상 PR 생성(제목: `fix: KPN 규격 paymentId·결제수단 라벨`). 사용자에게 머지 요청.
- [ ] **Step 2:** 머지 후 `git checkout main && git pull && git checkout -b feat/app-ready-web`. 머지 전이면 `feat/portone-kpn`에서 분기.

### Task 1: 테스트 도구

**Files:**
- Modify: `frontend/package.json` (devDep `vitest`, script `"test": "vitest run"`)
- Create: `frontend/vitest.config.ts` (alias `@` → `src`, environment `node`)
- Test: `frontend/src/lib/enrollment.test.ts`

- [ ] **Step 1:** 테스트 작성 — `computeExpiresAt(12, new Date('2026-01-31T00:00:00Z'))` === `'2027-01-31T00:00:00.000Z'`, `computeExpiresAt(1, new Date('2026-01-31T00:00:00Z'))` === `'2026-02-28T00:00:00.000Z'`, `computeExpiresAt(null)` === `null`, `isExpired(null)` === `false`.
- [ ] **Step 2:** `cd frontend && npm i -D vitest && npm test` → 4 PASS.
- [ ] **Step 3:** Commit `chore: vitest 도입`.

### Task 2: 카카오 로그인 복구 + 콜백 정비

**Files:**
- Create: `frontend/src/lib/auth/redirect.ts`, `frontend/src/lib/auth/redirect.test.ts`
- Create: `frontend/src/lib/auth/kakao-account.ts`, `frontend/src/lib/auth/kakao-account.test.ts`
- Modify: `frontend/src/app/api/auth/kakao/callback/route.ts`, `frontend/src/app/api/auth/kakao/route.ts`, `frontend/src/app/auth/callback/route.ts`
- Depends on: Task 4의 `profiles.kakao_id` 컬럼 → Task 4를 먼저 실행하거나 이 Task 안에서 011 마이그레이션의 해당 부분을 먼저 작성.

**Interfaces:**
- Produces: `safeNext(next: string | null | undefined): string` — `/`로 시작하고 `//`·`/\`로 시작하지 않는 상대 경로만 통과, 아니면 `'/'`.
- Produces: `findKakaoUserId(db: Pick<SupabaseClient,'from'>, kakaoId: string, email: string | null): Promise<string | null>` — `profiles.kakao_id = kakaoId` 우선, 없으면 email이 있을 때 `auth.users` 대신 `profiles`와 조인 가능한 RPC `find_user_id_by_email(p_email text) returns uuid`(Task 4) 호출.
- Produces: `/auth/callback`이 `?code=`(OAuth PKCE)와 `?token_hash=&type=magiclink`(카카오) 둘 다 처리.

- [ ] **Step 1:** `redirect.test.ts` — `safeNext('/classroom')`→`'/classroom'`, `safeNext('/courses?a=1')`→`'/courses?a=1'`, `safeNext('//evil.com')`→`'/'`, `safeNext('https://evil.com')`→`'/'`, `safeNext('/\\evil.com')`→`'/'`, `safeNext(null)`→`'/'`.
- [ ] **Step 2:** `kakao-account.test.ts` — 가짜 db: kakao_id 매치가 있으면 그 id, 없고 email 매치 RPC가 id를 주면 그 id, 둘 다 없으면 `null`, email이 null이면 RPC 호출 안 함.
- [ ] **Step 3:** `npm test` → FAIL(모듈 없음).
- [ ] **Step 4:** 두 함수 구현.
- [ ] **Step 5:** 카카오 콜백 수정 — `listUsers()` 제거하고 `findKakaoUserId` 사용. 신규 생성 시 `profiles.kakao_id` 저장, 기존 사용자면 `kakao_id` 비어 있을 때 채움. 리다이렉트를 `/auth/callback?token_hash=<hashed_token>&type=magiclink&next=<safeNext>`로. `next` 쿠키 저장 시(`kakao/route.ts`)도 `safeNext`.
- [ ] **Step 6:** `/auth/callback` 수정 — `token_hash`+`type`이면 `supabase.auth.verifyOtp({ type: 'magiclink', token_hash })`, `code`면 기존 `exchangeCodeForSession`. 프로필 upsert의 `provider`는 `user.app_metadata.provider`(카카오는 `user_metadata.provider`) 사용하되 `'google'|'kakao'|'email'|'apple'` 외 값은 넣지 않음(Task 4 CHECK 확장). 신규 가입이 아닌 경우 `display_name`·`avatar_url`을 덮어쓰지 않음(`ignoreDuplicates` 대신 존재 시 provider만 갱신).
- [ ] **Step 7:** `npm test && npm run type-check` PASS. 로컬 `npm run dev`에서 카카오 로그인 → 홈에 로그인 상태, 재로그인 시 같은 사용자 id(관리자 회원 목록에서 확인).
- [ ] **Step 8:** Commit `fix: 카카오 로그인 세션 생성(verifyOtp)과 기존 사용자 조회 정정`.

### Task 3: 앱 판별 + 결제 숨김

**Files:**
- Create: `frontend/src/lib/app-context.ts`, `frontend/src/lib/app-context.test.ts`
- Create: `frontend/src/lib/server/app-context.ts` (server-only)
- Modify: `frontend/src/middleware.ts`, `frontend/src/app/layout.tsx`
- Modify(숨김 적용): `components/layout/TopNav.tsx`, `components/layout/Footer.tsx`, `components/sections/PremiumCourses.tsx`, `components/sections/PricingTiers.tsx`, `components/sections/HeroBand.tsx`, `app/page.tsx`, `app/courses/page.tsx`, `app/courses/[slug]/page.tsx`, `app/courses/[slug]/lessons/[id]/page.tsx`, `app/resources/page.tsx`, `app/youtube/page.tsx`, `app/faq/page.tsx`(구매·가격 FAQ 항목), `app/refund/page.tsx`(앱에선 구매 유도 문구 제거, 환불 정책 자체는 유지)

**Interfaces:**
- Produces: `APP_UA_TOKEN = 'DdkkerApp'`, `isAppUserAgent(ua: string | null | undefined): boolean`, `appRedirect(pathname: string, isApp: boolean): string | null` (앱이고 `/premium` 또는 `/premium/...`이면 `'/courses'`, 아니면 `null`) — `src/lib/app-context.ts`.
- Produces: `isNativeAppRequest(): boolean` — `headers().get('user-agent')` 기반, `src/lib/server/app-context.ts`.
- Produces: `<html>`에 앱일 때 `data-app="1"` 속성, 클래스 `is-native-app`. 클라이언트 컴포넌트는 prop `isApp`으로 받는다.

- [ ] **Step 1:** 테스트 — `isAppUserAgent('Mozilla/5.0 ... DdkkerApp')`→true, 일반 Safari UA→false, `null`→false; `appRedirect('/premium', true)`→`'/courses'`, `appRedirect('/premium/complete', true)`→`'/courses'`, `appRedirect('/premiumx', true)`→`null`, `appRedirect('/premium', false)`→`null`, `appRedirect('/courses', true)`→`null`.
- [ ] **Step 2:** `npm test` FAIL → 구현 → PASS.
- [ ] **Step 3:** 미들웨어에서 `appRedirect` 결과가 있으면 `NextResponse.redirect`(세션 쿠키 갱신 응답의 쿠키를 복사).
- [ ] **Step 4:** layout에서 `isNativeAppRequest()`로 `data-app` 부여, `TopNav`/`Footer`에 `isApp` 전달.
- [ ] **Step 5:** 위 파일들에서 `isApp`이면 가격·구매 CTA·`/premium` 링크 제거. 잠긴 유료 레슨/강의 상세는 Global Constraints의 정확한 문구로 대체(로그인 안 됐으면 로그인 버튼 함께).
- [ ] **Step 6:** 검증 — `grep -rn "/premium\|원\b\|PurchaseButton" src/components src/app | grep -v "isApp"`로 남은 노출 지점 확인 후, dev 서버에서 Chrome DevTools UA를 `... DdkkerApp`로 바꿔 홈·강의·강의 상세·레슨·자료실·유튜브·FAQ를 돌며 가격/구매 노출 0건, `/premium` 진입 시 `/courses`. 일반 UA에선 기존과 동일하고 `/premium` 결제 버튼 동작.
- [ ] **Step 7:** Commit `feat: 앱 판별(DdkkerApp UA)과 앱 내 구매 노출 제거`.

### Task 4: DB 마이그레이션 011

**Files:**
- Create: `supabase/migrations/011_app_readiness.sql`
- Modify: `supabase/tests/rls_test.sql` (케이스 추가)
- Modify: `frontend/src/types/index.ts`

내용(정확히):
- `profiles`: `kakao_id TEXT UNIQUE`, `deleted_at TIMESTAMPTZ`; provider CHECK를 `('google','kakao','email','apple')`로 교체; 기존 `user_metadata.kakao_id`를 백필.
- `find_user_id_by_email(p_email text) returns uuid` — SECURITY DEFINER, `auth.users`에서 소문자 비교, `service_role`에만 EXECUTE.
- `payments.user_id`, `enrollments.user_id`: NOT NULL 해제, FK를 `ON DELETE SET NULL`로 교체(`enrollments`의 `UNIQUE(user_id, course_id)`는 NULL 중복 허용이라 유지).
- `posts.user_id`, `comments.user_id`, `lesson_comments.user_id`: NOT NULL 해제(이미 SET NULL).
- `reports`(id bigserial, reporter_id uuid → profiles SET NULL, target_type text CHECK in ('post','comment','lesson_comment'), target_id bigint, reason text CHECK in ('spam','abuse','sexual','illegal','other'), detail text, status text default 'open' CHECK in ('open','resolved','dismissed'), created_at, resolved_at) + `UNIQUE(reporter_id, target_type, target_id)`. RLS: INSERT 본인, SELECT·UPDATE `is_admin()`.
- `user_blocks`(blocker_id, blocked_id → profiles CASCADE, created_at, PK(blocker_id, blocked_id), CHECK blocker≠blocked). RLS: 본인 행만 SELECT/INSERT/DELETE.
- `lesson_progress`(user_id → profiles CASCADE, lesson_id → lessons CASCADE, completed_at timestamptz default now(), PK(user_id, lesson_id)). RLS: 본인만 SELECT/INSERT/DELETE.
- `courses` 시드 highlights의 "영구 수강" 문구를 "12개월 수강"으로 UPDATE.

- [ ] **Step 1:** `rls_test.sql`에 케이스 추가 — 다른 사람 차단 목록 조회 0 rows, 다른 reporter_id로 신고 INSERT 실패, 일반 사용자 reports SELECT 0 rows, 다른 사람 lesson_progress 0 rows, 글·결제 있는 테스트 사용자 `DELETE FROM auth.users` 성공 후 해당 payments 행 `user_id IS NULL`로 남음.
- [ ] **Step 2:** 마이그레이션 작성 후 로컬/스테이징 DB가 없으므로 **체크포인트:** 사용자에게 Supabase SQL Editor에서 011 실행과 테스트 케이스 확인 요청(또는 Supabase MCP 인증이 되면 직접 실행). 결과 기대값 모두 일치.
- [ ] **Step 3:** `types/index.ts`에 `Report`, `UserBlock`, `LessonProgress` 타입 추가, `npm run type-check` PASS.
- [ ] **Step 4:** Commit `feat(db): 계정삭제 보존·신고·차단·진도·kakao_id (011)`.

### Task 5: 계정 삭제

**Files:**
- Create: `frontend/src/lib/server/account-deletion.ts`
- Create: `frontend/src/app/api/account/route.ts` (DELETE)
- Create: `frontend/src/components/account/DeleteAccountSection.tsx`
- Create: `frontend/src/app/account-deletion/page.tsx` (공개 안내: 앱·웹에서 마이페이지 → 회원 탈퇴, 또는 이메일 요청; 삭제/보존 항목 표)
- Modify: `frontend/src/app/mypage/page.tsx`, `frontend/src/app/privacy/page.tsx`(보존 항목·기간 문구), `frontend/src/components/layout/Footer.tsx`(링크)

**Interfaces:**
- Produces: `deleteAccount(userId: string): Promise<void>` — 순서: (1) `beforeDeleteHooks` 배열의 각 훅 실행(초기엔 빈 배열; Plan B가 Apple revoke·푸시 토큰 삭제 훅을 추가) (2) `profiles` 개인정보 비움(display_name→`'탈퇴한 회원'`, avatar_url·kakao_id null, deleted_at now) (3) `adminClient.auth.admin.deleteUser(userId)`. 실패 시 throw.
- Produces: `export const beforeDeleteHooks: Array<(userId: string) => Promise<void>>`.
- Produces: `DELETE /api/account` — 로그인 필수, body `{ confirm: '탈퇴' }` 아니면 400, 성공 시 세션 쿠키 삭제 후 `{ ok: true }`.

- [ ] **Step 1:** UI — 마이페이지 하단 "회원 탈퇴" 섹션: 삭제·보존 항목 안내, 입력창에 `탈퇴` 입력해야 버튼 활성, 확인 모달 후 호출, 성공 시 `/`로 이동.
- [ ] **Step 2:** 게시글 작성자 표시가 `user_id IS NULL`일 때 `탈퇴한 회원`으로 나오게 커뮤니티 목록·상세·댓글·레슨 댓글 수정.
- [ ] **Step 3:** 검증 — 테스트 계정으로 글·댓글 작성 후 탈퇴 → 200, 재로그인 불가, 글은 `탈퇴한 회원`으로 남음, 관리자 결제 목록에 기록 유지. `npm run type-check` PASS.
- [ ] **Step 4:** Commit `feat: 회원 탈퇴(기록 보존)와 계정 삭제 안내 페이지`.

### Task 6: 커뮤니티 신고·차단 + 관리자 처리

**Files:**
- Create: `frontend/src/lib/moderation.ts`, `frontend/src/lib/moderation.test.ts`
- Create: `frontend/src/app/api/reports/route.ts` (POST), `frontend/src/app/api/blocks/route.ts` (POST/DELETE)
- Create: `frontend/src/components/community/ReportBlockMenu.tsx`
- Create: `frontend/src/app/admin/reports/page.tsx` (server actions: 숨김 처리=대상 `is_hidden=true` + resolved, 기각=dismissed)
- Modify: `app/community/page.tsx`, `app/community/[id]/page.tsx`, `components/lessons/LessonComments.tsx`, `app/admin/layout.tsx`(메뉴)

**Interfaces:**
- Produces: `filterBlocked<T extends { user_id: string | null }>(items: T[], blockedIds: ReadonlySet<string>): T[]`.
- Produces: `POST /api/reports` body `{ targetType, targetId, reason, detail? }` → 201, 중복 신고는 200 `{ duplicate: true }`; rate limit 기존 `lib/ratelimit.ts` 사용.
- Produces: `POST /api/blocks` `{ userId }`, `DELETE /api/blocks?userId=`.

- [ ] **Step 1:** 테스트 — 차단 id의 글 제거, `user_id: null`(탈퇴자) 글은 유지, 빈 Set이면 원본 그대로.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** API·메뉴(글·댓글 우측 `⋯` → 신고하기/이 사용자 차단; 본인 글엔 미노출; 비로그인 시 로그인 유도)·목록/상세/댓글에 `filterBlocked` 적용·관리자 페이지 구현.
- [ ] **Step 4:** 검증 — 계정 A가 B 차단 → A 화면에서 B 글·댓글 사라짐, 비로그인 화면엔 그대로. 신고 → `/admin/reports`에 표시 → 숨김 처리 시 커뮤니티에서 사라짐. `npm test && npm run type-check` PASS.
- [ ] **Step 5:** Commit `feat: 커뮤니티 신고·차단과 관리자 신고 처리`.

### Task 7: 로그인 방식 연결 (웹 부분)

**Files:**
- Create: `frontend/src/components/account/LinkedAccounts.tsx`
- Create: `frontend/src/app/api/auth/kakao/link/route.ts`
- Modify: `frontend/src/app/api/auth/kakao/route.ts`(`?mode=link` 지원, 쿠키 `kakao_oauth_mode=link`), `frontend/src/app/api/auth/kakao/callback/route.ts`, `frontend/src/app/mypage/page.tsx`, `frontend/src/app/auth/login/page.tsx`(안내 문구)

동작:
- 체크포인트(사용자): Supabase Auth 설정에서 **Manual linking** 활성화.
- Google 연결: `supabase.auth.linkIdentity({ provider: 'google', options: { redirectTo: <origin>/auth/callback?next=/mypage } })`.
- Kakao 연결: 로그인 상태에서 `/api/auth/kakao?mode=link` → 콜백에서 mode=link면 세션 사용자에 `profiles.kakao_id` 설정. 그 kakao_id가 이미 다른 사용자에 있으면: 그 사용자에게 enrollments·payments가 없으면 kakao_id를 옮기고, 있으면 `/mypage?link_error=kakao_in_use`로(문구: `이미 다른 계정에 연결된 카카오 계정입니다. 해당 계정으로 로그인해 주세요.`).
- 표시: 연결된 방식(`user.identities` + `profiles.kakao_id`) 목록과 연결 버튼. 마지막 하나는 해제 불가(해제 기능은 범위 밖, 표시만).
- 로그인 화면 하단에 Global Constraints의 안내 문구.

- [ ] **Step 1:** 구현.
- [ ] **Step 2:** 검증 — 이메일 계정으로 로그인 → 마이페이지 Google 연결 → 로그아웃 후 Google 로그인 시 같은 계정(수강 강의 동일). 카카오 연결도 동일. 이미 쓰인 카카오(수강 있음) 연결 시 오류 문구.
- [ ] **Step 3:** Commit `feat: 마이페이지 로그인 방식 연결(Google·Kakao)`.

### Task 8: 모바일 기반 + 하단 탭바

**Files:**
- Create: `frontend/src/components/layout/BottomTabBar.tsx`, `frontend/src/lib/navigation.ts`, `frontend/src/lib/navigation.test.ts`
- Create: `frontend/src/app/manifest.ts`, `frontend/public/icons/icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (원본: 루트 `icons/` 폴더에서 생성)
- Create: `frontend/src/lib/in-app-browser.ts`, `frontend/src/lib/in-app-browser.test.ts`
- Modify: `frontend/src/app/layout.tsx`(`export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#faf9f5' }`), `frontend/src/app/globals.css`, `frontend/src/components/layout/TopNav.tsx`, `frontend/src/components/layout/Footer.tsx`, `frontend/src/app/auth/login/page.tsx`

**Interfaces:**
- Produces: `MOBILE_TABS: { href: string; label: string; icon: string }[]`(Global Constraints 순서), `isTabBarHidden(pathname: string): boolean` — `/auth/*`, `/courses/<slug>/lessons/<id>`, `/admin*`에서 true.
- Produces: `isInAppBrowser(ua: string): boolean` — `KAKAOTALK`, `NAVER(inapp`, `Instagram`, `FBAN|FBAV`, `Line/` 포함 시 true. `DdkkerApp`은 false.
- Produces CSS 변수: `--safe-top/--safe-bottom`(`env(safe-area-inset-*)`), `--tabbar-h: calc(56px + var(--safe-bottom))`.

- [ ] **Step 1:** 테스트 — `isTabBarHidden('/auth/login')` true, `('/courses/abc/lessons/3')` true, `('/courses/abc')` false, `('/')` false, `('/admin/courses')` true; `isInAppBrowser` 카카오톡 UA true, 일반 Chrome false, `DdkkerApp` UA false.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 탭바(md 미만에서만, 현재 경로 활성 표시, 44px 이상), 본문 하단 패딩 `var(--tabbar-h)`, 앱(`data-app`)에선 Footer 숨김, 모든 input/textarea/select 16px, TopNav 메뉴에 `내 강의실`·`외주 의뢰` 추가(앱에선 `프리미엄` 제외). 로그인 화면에서 인앱 브라우저면 "외부 브라우저에서 열기" 안내(구글 로그인 차단 설명).
- [ ] **Step 4:** 검증 — Chrome 390×844에서 탭바 표시·이동, 로그인/레슨 화면 숨김, iOS Safari 시뮬레이터에서 입력 확대 없음, Lighthouse PWA manifest 인식.
- [ ] **Step 5:** Commit `feat: 모바일 하단 탭바·safe-area·manifest·인앱브라우저 안내`.

### Task 9: 반응형 정비 (관리자 포함)

**Files:**
- Modify: `app/admin/layout.tsx`(md 미만: 상단 바 + 메뉴 드로어 z-60, md 이상: 기존 사이드바), `app/admin/*/page.tsx`의 표 → md 미만 카드 목록, `app/premium/page.tsx`, `app/courses/[slug]/page.tsx`, `app/community/*`, `app/mypage/page.tsx`, `app/classroom/page.tsx`, `app/outsourcing/*`, `components/premium/PurchaseButton.tsx`(입력 단계 분리, 버튼 전체폭)

- [ ] **Step 1:** 각 화면을 390px·768px·1280px에서 캡처해 가로 스크롤·겹침·작은 터치 영역을 목록화(`/private/tmp/.../scratchpad/before/`).
- [ ] **Step 2:** 수정. 표의 카드 전환은 공통 컴포넌트 `components/ui/ResponsiveTable.tsx`(props: `columns: {key,label,primary?}[]`, `rows`)로.
- [ ] **Step 3:** 검증 — 같은 3개 폭 재캡처에서 가로 스크롤 0, 목록화한 문제 모두 해결. 웹 결제 버튼 동작 확인(테스트 채널).
- [ ] **Step 4:** Commit `feat: 전 화면 반응형 정비와 관리자 모바일 레이아웃`.

### Task 10: 레슨 이동 + 진도

**Files:**
- Create: `frontend/src/lib/lesson-nav.ts`, `frontend/src/lib/lesson-nav.test.ts`
- Create: `frontend/src/app/api/lessons/[id]/progress/route.ts` (POST 완료, DELETE 취소)
- Create: `frontend/src/components/lessons/LessonNav.tsx`, `frontend/src/components/lessons/CurriculumSheet.tsx`
- Modify: `app/courses/[slug]/lessons/[id]/page.tsx`, `app/classroom/page.tsx`

**Interfaces:**
- Produces: `getAdjacentLessons<T extends { id: number; sort_order: number }>(lessons: T[], currentId: number): { prev: T | null; next: T | null }` — sort_order 오름차순 기준.
- Produces: `progressPercent(total: number, completed: number): number` — total 0이면 0, 정수 반올림.

- [ ] **Step 1:** 테스트 — 정렬 안 된 배열에서도 prev/next 정확, 첫 레슨 prev null, 마지막 next null, 없는 id면 둘 다 null; `progressPercent(0,0)`=0, `(3,1)`=33, `(3,3)`=100.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 레슨 화면 하단 이전/다음, 목차 시트(모바일 하단 시트/데스크톱 사이드), `완료로 표시` 토글(로그인·시청 권한 있을 때), 영상 `ended` 시 자동 완료. 내 강의실 카드에 진도 바와 "이어보기"(첫 미완료 레슨).
- [ ] **Step 4:** 검증 — `npm test && npm run type-check`, 수동으로 완료 토글·이어보기 이동.
- [ ] **Step 5:** Commit `feat: 레슨 이전/다음·목차·진도율`.

### Task 11: 문서 정합성 + 배포

**Files:**
- Modify: `DESIGN.md`(타이포그래피를 학교안심 알림장 실사용 기준으로, 하단 탭바·z-index·safe-area 규칙 추가)

- [ ] **Step 1:** DESIGN.md 갱신.
- [ ] **Step 2:** `npm test && npm run lint && npm run type-check && npm run build` 모두 PASS.
- [ ] **Step 3:** Commit `docs: DESIGN.md를 실제 폰트·모바일 규칙에 맞춤`, push, PR 생성. **체크포인트:** 사용자 머지 → Vercel 배포 후 프로덕션에서 카카오 로그인·웹 결제(소액 또는 테스트)·앱 UA 숨김 확인.
