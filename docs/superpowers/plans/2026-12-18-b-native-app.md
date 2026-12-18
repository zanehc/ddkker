# Plan B — 네이티브 앱 셸 · 로그인 · 푸시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** ddkker.com을 띄우는 iOS·Android Capacitor 앱을 만들고, 앱 안 로그인(Google·Kakao·Apple), 네이티브 느낌(스플래시·뒤로가기·외부 링크·오프라인), 푸시 알림을 붙인다.

**Architecture:** krctech `mobile/` 구조를 복제해 `mobile/`에 둔다. 앱은 `server.url=https://ddkker.com`을 띄우는 셸이고 `www/`엔 오프라인 페이지만. 웹은 `window.Capacitor.Plugins`로만 네이티브에 접근하므로 frontend에 `@capacitor/*` 의존성이 없다. 푸시는 FCM(iOS는 APNs 경유) 단일 경로.

**Tech Stack:** Capacitor 8.x, `@capacitor/{app,browser,status-bar,splash-screen,keyboard,share,network,haptics}`, `@capacitor-firebase/messaging`, `@capgo/capacitor-social-login`, `@capacitor/assets`, sharp, Xcode(팀 H5WZ94S364), JDK 21 + Gradle.

**Spec:** `docs/superpowers/specs/2026-12-18-mobile-app-and-ux-upgrade-design.md` (5.2, 5.4, 5.6, 5.7)

**선행:** Plan A 완료·프로덕션 배포(앱 UA 숨김, 계정 삭제 훅, 011 마이그레이션).

**참고 원본(읽고 이식):**
- krctech: `mobile/capacitor.config.ts`, `mobile/app.config.json`, `mobile/scripts/apply-native-config.mjs`, `mobile/scripts/render-assets.mjs`, `mobile/www/offline.html`, `src/lib/native/bridge.ts`, `src/components/native/NativeRuntime.tsx`, `src/components/native/BootSplash.tsx`, `mobile/ios/App/App/SceneDelegate.swift`, `mobile/android/.../MainActivity.java`
- TerraX: `web/lib/apple-auth.ts`(exchange/revoke), `web/lib/auth-client.ts`(nativeLogin + nonce)
- krcglobal: `assets/js/native-bridge.js` 349–405(푸시 등록), `backend/services/push.py`(FCM v1), `docs/모바일앱_배포.md` §1.4–6
- dgs: `src/lib/native-init.ts`(appUrlOpen, 뒤로가기)

## Global Constraints

- appId `com.ddkker.app`, 앱 이름 `딸깍테크닉`, URL 스킴 `com.ddkker.app`, OAuth 복귀 URL `com.ddkker.app://auth-callback`.
- `server.url = https://ddkker.com`, `appendUserAgent: 'DdkkerApp'`, `errorPath: 'offline.html'`, `allowNavigation: []`.
- iPhone 전용(`TARGETED_DEVICE_FAMILY=1`), 세로 고정. 버전 `1.0.0`, build/versionCode `1`.
- Sign in with Apple 버튼은 iOS에서만 노출.
- frontend에 `@capacitor/*` 설치 금지. 모든 네이티브 호출은 `isNative()` 가드 + 웹 폴백.
- 쓸 플러그인은 1.0 바이너리에 모두 포함(이후 추가는 스토어 업데이트 필요).
- APNs 키는 Sandbox+Production 겸용 .p8.
- 비밀값(Apple .p8, FCM 서비스 계정, keystore)은 git에 넣지 않는다 — Vercel env와 `mobile/keystore.properties`(gitignore).

## Review Focus

- 앱을 완전히 종료한 상태에서 OAuth 복귀 링크로 열려도(콜드 스타트) 로그인이 완료돼야 한다 → Task 3 `App.getLaunchUrl` 처리 + 수동 검증 항목.
- 오프라인에서 앱을 켜면 흰 화면이 아니라 오프라인 페이지, 연결되면 "다시 시도"로 복귀 → Task 1 검증.
- 외부 링크(유튜브, `target="_blank"`, 결제 아닌 타 도메인)가 앱 WebView 안에서 열려 빠져나올 수 없게 되면 안 된다 → Task 2 `classifyLink` 테스트.
- Android 뒤로가기: 열린 시트/모달 먼저 닫고, 홈에서만 종료 → Task 2 검증.
- 로그아웃·탈퇴 후 그 기기로 푸시가 가면 안 된다 → Task 6 토큰 해제 테스트.

---

### Task 1: `mobile/` 스캐폴드 + 오프라인 페이지

**Files:**
- Create: `mobile/package.json`, `mobile/app.config.json`(`{ appId, appName, serverUrl, urlScheme }`), `mobile/capacitor.config.ts`, `mobile/www/offline.html`(딸깍테크닉 색·문구 `인터넷 연결이 필요합니다` + `다시 시도`), `mobile/scripts/apply-native-config.mjs`, `mobile/README.md`(개발·빌드 명령), `mobile/.gitignore`(keystore, `GoogleService-Info.plist`·`google-services.json`은 커밋 여부: 커밋하지 않음)
- Generated: `mobile/ios/`, `mobile/android/` (`npx cap add ios|android`)

- [ ] **Step 1:** krctech 파일을 복사하고 앱 ID·이름·스킴·URL을 Global Constraints 값으로 치환. `CAP_SERVER_URL` 개발 전환 유지.
- [ ] **Step 2:** `cd mobile && npm i && npx cap add ios && npx cap add android && npx cap sync && node scripts/apply-native-config.mjs`. apply 스크립트가 넣는 것: Info.plist `CFBundleURLTypes`(com.ddkker.app), `ITSAppUsesNonExemptEncryption=false`, `CFBundleDevelopmentRegion=ko`, 세로 고정, iPhone 전용; AndroidManifest intent-filter(scheme com.ddkker.app, host auth-callback), 세로 고정. 두 번 실행해도 결과 동일.
- [ ] **Step 3:** Xcode 서명 팀 H5WZ94S364, 번들 ID 확인.
- [ ] **Step 4:** 검증 — iOS 시뮬레이터·Android 에뮬레이터에서 ddkker.com 로드, UA에 `DdkkerApp` 포함(가격 미노출·`/premium`→`/courses` 확인), 비행기 모드로 실행 시 오프라인 페이지, 복구 후 다시 시도로 사이트 로드. `apply-native-config.mjs` 재실행 후 `git diff` 변화 없음.
- [ ] **Step 5:** Commit `feat(mobile): Capacitor 앱 셸과 오프라인 페이지`.

### Task 2: 웹 네이티브 브리지 + NativeRuntime

**Files:**
- Create: `frontend/src/lib/native/bridge.ts`, `frontend/src/lib/native/links.ts`, `frontend/src/lib/native/links.test.ts`
- Create: `frontend/src/components/native/NativeRuntime.tsx`
- Create: `frontend/src/components/ui/ShareButton.tsx`
- Modify: `frontend/src/app/layout.tsx`(앱 요청일 때만 렌더), `app/courses/[slug]/page.tsx`, `app/community/[id]/page.tsx`

**Interfaces:**
- Produces(`bridge.ts`): `isNative(): boolean`, `platform(): 'ios' | 'android' | 'web'`, `plugin<T>(name: string): T | null`, `openExternal(url: string): Promise<void>`(Browser.open, 웹은 window.open), `share(opts: { title?: string; url?: string; text?: string }): Promise<void>`.
- Produces(`links.ts`): `classifyLink(href: string, currentOrigin: string): 'internal' | 'external' | 'download' | 'scheme'` — 같은 origin이고 `/api/resources/download/`면 `download`, 같은 origin이면 `internal`, `http(s)` 타 origin이면 `external`, `mailto:`·`tel:` 등은 `scheme`.

- [ ] **Step 1:** 테스트 — `classifyLink('/courses', 'https://ddkker.com')`→internal, `('https://www.youtube.com/@x', ...)`→external, `('https://ddkker.com/api/resources/download/3', ...)`→download, `('mailto:a@b.c', ...)`→scheme, `('https://ddkker.com/community', ...)`→internal.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** `NativeRuntime`(클라이언트, `isNative()`일 때만 동작): `<html>`에 `is-ios`/`is-android`; 문서 클릭 캡처로 external·download → `openExternal`(다운로드는 시스템 브라우저로 열어 저장), scheme → `window.location`; Android `backButton`: 열린 `[data-sheet-open]`/`[role=dialog]` 있으면 닫기 이벤트 발행(`ddkker:close-overlay`), 아니면 `canGoBack ? history.back() : exitApp()`(홈에서만 종료); StatusBar 스타일 Light 배경 `#faf9f5`; Network 끊김 시 토스트 `오프라인 상태입니다`. Plan A의 시트/모달 컴포넌트(CurriculumSheet, TopNav 드로어, 탈퇴 확인 모달)가 `ddkker:close-overlay`를 듣고 닫히게 수정. 강의 상세·커뮤니티 글에 공유 버튼 추가(`components/ui/ShareButton.tsx`: 앱은 `share()`로 네이티브 공유 시트, 웹은 `navigator.share` 없으면 링크 복사 + 토스트 `링크를 복사했습니다`).
- [ ] **Step 4:** 검증 — 에뮬레이터에서 유튜브 링크가 시스템 브라우저로 열림, 자료 다운로드가 브라우저로 열림, 목차 시트 열린 상태 뒤로가기 → 시트만 닫힘, 홈에서 뒤로가기 → 종료.
- [ ] **Step 5:** Commit `feat(app): 네이티브 브리지·링크 처리·뒤로가기`.

### Task 3: 앱 안 Google·Kakao 로그인

**Files:**
- Create: `frontend/src/lib/native/oauth.ts`, `frontend/src/lib/native/oauth.test.ts`
- Modify: `frontend/src/components/auth/GoogleLoginButton.tsx`, 카카오 로그인 버튼(로그인 페이지), `frontend/src/app/api/auth/kakao/route.ts`(`?app=1` → 쿠키 `kakao_oauth_app=1`), `frontend/src/app/api/auth/kakao/callback/route.ts`, `frontend/src/components/native/NativeRuntime.tsx`
- 체크포인트(사용자): Supabase Auth → Redirect URLs에 `com.ddkker.app://auth-callback` 추가.

**Interfaces:**
- Produces: `parseAuthCallback(url: string): { kind: 'code'; code: string; next: string } | { kind: 'otp'; tokenHash: string; next: string } | null` — `com.ddkker.app://auth-callback?...`만 인정, `next`는 Plan A `safeNext` 적용.
- Produces: `startNativeGoogleLogin(next: string): Promise<void>` — `signInWithOAuth({ provider: 'google', options: { skipBrowserRedirect: true, redirectTo: 'com.ddkker.app://auth-callback?next=…' } })` → `openExternal(data.url)`.
- 카카오: 앱에선 `openExternal('/api/auth/kakao?app=1&next=…')`(절대 URL). 콜백이 `kakao_oauth_app=1`이면 `/auth/callback` 대신 `com.ddkker.app://auth-callback?token_hash=…&type=magiclink&next=…`로 302.
- NativeRuntime: `App.addListener('appUrlOpen')` + 시작 시 `App.getLaunchUrl()` → `parseAuthCallback` → code면 `exchangeCodeForSession`, otp면 `verifyOtp({ type: 'magiclink', token_hash })` → `Browser.close()` → `router.replace(next)` + `router.refresh()`.

- [ ] **Step 1:** 테스트 — code 케이스, otp 케이스, 다른 스킴 `https://ddkker.com/auth-callback?code=x`→null, `next=//evil.com`→`'/'`, 파라미터 없음→null.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 버튼 분기 구현(`isNative()`면 네이티브 경로, 아니면 기존).
- [ ] **Step 4:** 검증(실기기 또는 시뮬레이터) — Google·Kakao 로그인 후 앱으로 복귀해 로그인 상태. 앱 강제 종료 후 복귀 링크로 콜드 스타트해도 로그인 완료. 웹 브라우저 로그인은 기존대로.
- [ ] **Step 5:** Commit `feat(app): 시스템 브라우저 OAuth(Google·Kakao)와 앱 복귀`.

### Task 4: Sign in with Apple + 탈퇴 시 revoke + 계정 연결

**Files:**
- Create: `frontend/src/lib/server/apple-auth.ts`(TerraX 이식: `appleClientSecret()`, `exchangeAppleCode(code): Promise<string | null>`, `revokeAppleToken(refreshToken): Promise<boolean>`)
- Create: `frontend/src/app/api/auth/apple/token/route.ts` (POST `{ authorizationCode }`, 로그인 필수 → refresh token 저장)
- Create: `supabase/migrations/012_apple_push.sql` — `apple_tokens(user_id PK → profiles CASCADE, refresh_token text, created_at)` RLS 활성 + 정책 없음(service role 전용); `device_tokens(id bigserial, user_id → profiles CASCADE, token text UNIQUE, platform text CHECK in ('ios','android'), app_version text, last_seen_at timestamptz default now())` 같은 방식(Task 6에서 사용). 체크포인트(사용자): SQL Editor에서 012 실행
- Create: `frontend/src/lib/native/apple.ts`
- Modify: 로그인 페이지(iOS에서만 Apple 버튼), `components/account/LinkedAccounts.tsx`(iOS에서 Apple 연결), `frontend/src/lib/server/account-deletion.ts`(`beforeDeleteHooks`에 Apple revoke 추가), `frontend/package.json`(supabase-js를 `linkIdentity`의 ID 토큰 연결을 지원하는 최신 2.x로 업그레이드)
- 체크포인트(사용자): Apple Developer에서 App ID에 Sign in with Apple 켜기, Sign in with Apple 키(.p8) 발급 → Vercel env `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`, `APPLE_CLIENT_ID=com.ddkker.app`; Supabase Apple provider 활성화(Client ID `com.ddkker.app`). Xcode capability Sign in with Apple.

**Interfaces:**
- Produces: `nativeAppleSignIn(mode: 'login' | 'link'): Promise<void>` — `@capgo/capacitor-social-login`로 nonce(원문)·sha256(nonce) 전달 → `idToken`, `authorizationCode` 수신 → login이면 `signInWithIdToken({ provider: 'apple', token: idToken, nonce })`, link면 `linkIdentity({ provider: 'apple', token: idToken, nonce })` → `POST /api/auth/apple/token`.
- Apple이 처음 로그인에서만 이름을 주므로 받은 이름이 있으면 `profiles.display_name`을 그때만 설정.

- [ ] **Step 1:** 구현. supabase-js 업그레이드 후 `npm test && npm run type-check && npm run build` PASS 확인(회귀).
- [ ] **Step 2:** 검증(iOS 실기기 또는 시뮬레이터 Apple ID 로그인) — Apple 로그인 성공, `apple_tokens` 행 생성, 탈퇴 시 revoke 호출 200 로그 확인 후 행 삭제(Cascade). 이메일 계정에서 Apple 연결 후 Apple 로그인 시 같은 계정. Android·웹엔 Apple 버튼 없음.
- [ ] **Step 3:** Commit `feat(app): Sign in with Apple·연결·탈퇴 시 토큰 철회`.

### Task 5: 아이콘·스플래시·BootSplash

**Files:**
- Create: `mobile/resources/icon-source.svg`(루트 `icons/` 자산 기반), `mobile/resources/splash-source.html`, `mobile/scripts/render-assets.mjs`(krctech 이식)
- Create: `frontend/src/components/native/BootSplash.tsx`, `frontend/src/lib/native/boot-splash.ts`
- Modify: `mobile/ios/App/App/SceneDelegate.swift`, `mobile/android/app/src/main/java/com/ddkker/app/MainActivity.java`(krctech 방식: `window.__ddkkerAppReady` 확인 후 네이티브 스플래시 제거, 최소 1.2초, 최대 5초 안전장치)

- [ ] **Step 1:** 구현 후 `cd mobile && npm run assets`(render → `capacitor-assets generate`).
- [ ] **Step 2:** 검증 — 콜드 스타트 영상 녹화(시뮬레이터 `xcrun simctl io booted recordVideo`)에서 네이티브 스플래시 → 웹 오버레이 → 첫 화면 사이 흰 화면 0프레임. Android 12+ 스플래시 아이콘 정상.
- [ ] **Step 3:** Commit `feat(app): 아이콘·스플래시와 깜빡임 없는 전환`.

### Task 6: 푸시 알림

**Files:**
- Consumes: Task 4의 012 마이그레이션 `device_tokens` 테이블
- Create: `frontend/src/lib/server/push.ts`, `frontend/src/lib/server/push.test.ts`
- Create: `frontend/src/app/api/devices/route.ts` (POST 등록·갱신, DELETE 해제)
- Create: `frontend/src/lib/native/push.ts`
- Create: `frontend/src/app/admin/push/page.tsx`(수동 발송: 제목·본문·이동 경로, 전체 대상, 발송 결과 성공/실패 수)
- Modify: `frontend/src/app/api/comments/route.ts`(내 글에 남의 댓글 → 글쓴이에게), `frontend/src/app/admin/inquiries/page.tsx`(상태 변경 서버 액션 → 의뢰인에게), `frontend/src/lib/server/account-deletion.ts`(훅: 토큰 삭제), 로그아웃 처리(클라이언트에서 `DELETE /api/devices` 후 signOut), `frontend/src/components/native/NativeRuntime.tsx`, `frontend/src/app/admin/layout.tsx`
- Mobile: `mobile/ios/App/App/GoogleService-Info.plist`, `mobile/android/app/google-services.json`(gitignore), Xcode capability Push Notifications·Background Modes(remote notifications)
- 체크포인트(사용자): Firebase 프로젝트 생성(iOS 앱 `com.ddkker.app`, Android 앱 `com.ddkker.app`), APNs .p8(Sandbox+Production) 업로드, 서비스 계정 JSON → Vercel env `FCM_SERVICE_ACCOUNT_JSON`.

**Interfaces:**
- Produces: `buildFcmMessage(token: string, n: { title: string; body: string; path: string }): object` — `message.token`, `notification{title,body}`, `data.path`, `apns.headers['apns-collapse-id']`.
- Produces: `sendPush(userIds: string[] | 'all', n: { title: string; body: string; path: string }): Promise<{ sent: number; failed: number }>` — FCM HTTP v1, `UNREGISTERED`/`INVALID_ARGUMENT` 응답 토큰은 삭제.
- Produces: `registerPush(): Promise<void>`(권한 요청 → 토큰 → `POST /api/devices {token, platform, appVersion}`; 로그인 상태에서만, 24시간마다 재등록), 알림 탭 시 `data.path`로 `router.push`.
- 발송 문구: 댓글 `새 댓글: {글 제목 30자}` / 본문 `{댓글 앞 50자}` / path `/community/{id}`; 의뢰 `외주 의뢰 상태가 '{상태 라벨}'(으)로 바뀌었습니다` / path `/mypage`.

- [ ] **Step 1:** 테스트 — `buildFcmMessage` 결과에 token·data.path·collapse-id 포함; `sendPush`(fetch 모킹)에서 UNREGISTERED 응답 토큰이 삭제 목록에 들어가고 sent/failed 집계 정확.
- [ ] **Step 2:** FAIL → 구현 → PASS.
- [ ] **Step 3:** 등록·해제 API, 발송 연결, 관리자 발송 화면, 앱 측 등록 구현. 자기 글에 자기 댓글은 발송 안 함.
- [ ] **Step 4:** 검증(실기기 필수 — iOS 시뮬레이터 푸시 제약) — 관리자 발송 수신·탭 시 경로 이동, 다른 계정 댓글 시 수신, 로그아웃 후 발송 시 미수신(`device_tokens` 행 삭제 확인), TestFlight 빌드에서도 수신(Production APNs).
- [ ] **Step 5:** Commit `feat(app): FCM 푸시(댓글·의뢰 상태·관리자 공지)`.

### Task 7: 기기 QA 패스

- [ ] **Step 1:** iPhone 실기기 + Android 실기기(또는 에뮬레이터)에서 체크리스트 수행, 결과를 `mobile/store/qa-1.0.0.md`에 기록: 가입·4종 로그인·로그아웃·탈퇴 / 무료 강의 재생(전체화면·회전 후 복귀) / 구매 계정으로 유료 강의 재생 / 가격·구매 노출 0 / 커뮤니티 글·댓글·신고·차단 / 외주 의뢰 접수 / 마이페이지 연결 / 푸시 3종 / 오프라인 / 외부 링크 / 뒤로가기 / safe-area(노치·홈바 겹침 없음) / 키보드가 입력창 가림 없음.
- [ ] **Step 2:** 발견 문제는 해당 Task 범위에서 수정 커밋.
- [ ] **Step 3:** Commit `docs(mobile): 1.0.0 QA 결과`.
