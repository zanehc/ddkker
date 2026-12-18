# 딸깍테크닉 모바일 앱 출시 + UI/UX 고도화 설계

작성일: 2026-12-18 · 브랜치 기준: `main` (4a9500a 이후, 중첩 `ddkker/` 제거된 구조)

## 1. 의도와 이유

- **왜:** 새 수강생 유입과 브랜드 신뢰. 앱스토어·플레이스토어에 "딸깍테크닉"이 정식 앱으로 존재하고, 처음 본 사람이 무료 강의·커뮤니티·외주 의뢰를 앱에서 바로 경험하게 한다.
- **벤치마크:** 사용자가 이미 출시한 5개 프로젝트(theway, dgs, krctech, TerraX, krcglobal). 모두 Capacitor 8 + 원격 사이트(`server.url`) 구조로 심사를 통과했다. 검증된 코드·스크립트·심사 문서를 최대한 그대로 가져온다.

## 2. 목표 / 비목표 / 반(反)목표

**목표**
1. iOS(App Store)·Android(Play Store) 앱 1.0 출시.
2. 앱에서 정상 동작: 회원가입·로그인(이메일, Google, Kakao, Apple), 무료 강의 시청, 이미 구매한 강의 시청(내 강의실), 커뮤니티, 외주 의뢰, 마이페이지, 계정 삭제, 푸시 알림.
3. 웹·앱 공통 모바일 UX 개선(하단 탭바, 반응형, 터치 영역, 스플래시·오프라인).
4. 출시를 막는 기존 버그 수정(카카오 로그인).

**비목표 (이번 범위 아님)**
- 인앱결제(IAP). 2차 업데이트에서 별도 설계. 계약·세금·상품 등록 준비만 병행 가능.
- 영상 호스팅 교체(Cloudflare Stream/HLS/DRM). 현재 `<video>` + `video_url` 유지.
- 외주 파이프라인 Phase 2(카톡 알림), YouTube API 연동.
- 태블릿 전용 레이아웃(iPhone 전용 `TARGETED_DEVICE_FAMILY=1`, 세로 고정).

**반목표 (기술적으로 돌아가도 실패인 것)**
- 앱(iOS·Android) 안에 결제 버튼·가격·"웹에서 구매하세요" 안내가 보이는 것 → 3.1.1 / Play 결제 정책 반려.
- 웹사이트를 그냥 감싼 것처럼 보여 4.2(최소 기능)로 반려되는 것.
- 웹 사용자 경험이 앱 작업 때문에 나빠지는 것(웹 결제 흐름 회귀 등).
- 앱 전용 기능 때문에 `@capacitor/*` 가 웹 번들에 들어가 웹이 무거워지는 것.

## 3. 제약

- 스택: Next.js 14 app router(SSR) on Vercel, Supabase(Auth/DB/RLS), PortOne V2(KPN), Cloudflare R2. 정적 export 불가 → 원격 URL 방식만 가능.
- 판매 상품은 디지털 강의(15만/30만/50만 원, 결제일+12개월) → 앱 안에서는 구매 노출 금지.
- Google OAuth는 임베디드 WebView 차단(`disallowed_useragent`) → 시스템 브라우저로 로그인 후 앱 스킴 복귀.
- 소셜 로그인을 제공하므로 iOS는 Sign in with Apple 필수(4.8), 계정 삭제 시 Apple 토큰 revoke(5.1.1(v)).
- 계정 생성이 있으므로 앱 내 계정 삭제 필수(5.1.1(v)), Play는 계정 삭제 URL 필수.
- 커뮤니티(UGC)가 있으므로 신고·차단·운영자 처리 필요(1.2).
- 네이티브 설정(플러그인·스킴·권한·아이콘)은 스토어 업데이트로만 바뀜 → 쓸 플러그인은 1.0 바이너리에 모두 포함.
- Android 빌드는 JDK 21. iOS는 기존 팀 계정(다른 프로젝트들이 쓰는 H5WZ94S364) 사용 예정 — 사용자 확인 필요(9장).

## 4. 접근 방식 (검토한 것과 선택)

| 방식 | 내용 | 장단점 |
|---|---|---|
| **A. Capacitor + 원격 사이트 (선택)** | 앱은 ddkker.com을 띄우는 셸, `www`엔 오프라인 페이지만. krctech 구조 복제 | 웹 배포 = 앱 화면 갱신. SSR·API 그대로. 5개 프로젝트에서 심사 통과 검증. 4.2 대응은 네이티브 기능(푸시·공유·오프라인·애플 로그인)으로 |
| B. 정적 export 번들 | Next를 static export해 앱에 내장 | SSR·API·미들웨어 전면 재작성 필요. 배포마다 스토어 심사. 기각 |
| C. React Native/Expo 재작성 | 네이티브 UI 새로 개발 | 몇 달 소요, 웹과 이중 유지. 목표 대비 과함. 기각 |

결제 처리 방식은 사용자 결정: **앱에서는 결제 UI를 숨김**(구매는 웹에서만, 앱은 로그인해 구매한 강의 시청 가능). IAP는 2차.

## 5. 설계

### 5.1 저장소 구조
- `mobile/` 신규 (krctech `mobile/` 복제·치환): `capacitor.config.ts`, `app.config.json`(appId·앱 이름·서버 URL 단일 출처), `www/`(오프라인 페이지), `resources/`, `scripts/apply-native-config.mjs`, `scripts/render-assets.mjs`, `store/`(listing·review-notes·release-checklist), `ios/`, `android/`.
- 웹 쪽 네이티브 코드는 `frontend/src/lib/native/`, `frontend/src/components/native/`.

### 5.2 앱 셸 (Capacitor 8)
- `appId`: `com.ddkker.app` (내 판단 — 9장 확인), 앱 이름 "딸깍테크닉".
- `server.url = https://ddkker.com`, `errorPath` 오프라인 페이지, `appendUserAgent: 'DdkkerApp'`, `CAP_SERVER_URL`로 로컬 개발 전환.
- `allowNavigation`은 비움(dgs 방식, Android 브리지 노출 방지). 결제 도메인 처리는 하지 않음(앱에서 결제 없음).
- 플러그인: app, browser, status-bar, splash-screen, keyboard, share, network, haptics, `@capacitor-firebase/messaging`, `@capgo/capacitor-social-login`, assets(dev).
- 웹은 `window.Capacitor.Plugins`로만 접근(krctech `bridge.ts` 방식) → 웹 번들에 의존성 없음. 모든 네이티브 호출은 가드 + 웹 폴백.

### 5.3 앱 판별과 결제 숨김
- 판별: User-Agent의 `DdkkerApp`(서버) + `window.Capacitor.isNativePlatform()`(클라이언트). 미들웨어가 UA를 보고 `x-ddkker-app` 헤더/쿠키를 세팅해 서버 컴포넌트에서도 분기.
- 앱에서 숨길 것: `/premium` 가격·구매 버튼, `PurchaseButton`, 상단·하단 메뉴의 "프리미엄", 강의 상세의 가격·구매 CTA, 홈의 가격 노출, `/premium/complete`, 환불 안내 중 구매 유도 문구.
- 앱에서 잠긴 유료 강의는 "수강 중인 계정으로 로그인하면 시청할 수 있습니다" 같은 중립 문구만(구매 유도·외부 링크 금지).
- 서버 방어: 앱 UA로 결제 API 호출 시 거부할 필요는 없음(웹 결제 흐름 회귀 위험) — UI 숨김만.

### 5.4 로그인
- 기존 카카오 콜백 버그 수정: `generateLink`의 `hashed_token`을 `/auth/callback`에서 `verifyOtp({ type: 'magiclink', token_hash })`로 처리(현재 `exchangeCodeForSession`에 넘겨 실패). `provider` 하드코딩(`google`) 수정, `listUsers()` 1페이지 조회 문제를 `profiles`/메타데이터 조회로 교체.
- 앱 Google: `signInWithOAuth({ skipBrowserRedirect: true, redirectTo: 'com.ddkker.app://auth-callback' })` → `Browser.open` → `appUrlOpen` → `exchangeCodeForSession`(PKCE). 콜드 스타트는 `App.getLaunchUrl`.
- 앱 Kakao: 커스텀 라우트를 시스템 브라우저로 열고, 콜백 마지막에 앱 스킴으로 토큰 해시를 넘겨 WebView에서 `verifyOtp`.
- Apple(iOS만 노출): `@capgo/capacitor-social-login` 네이티브 시트 → `signInWithIdToken({ provider: 'apple', token, nonce })`. Apple refresh token 저장 후 계정 삭제 시 revoke(TerraX `apple-auth.ts` 참조). Supabase Apple provider 설정 필요.
- 비로그인 둘러보기 유지(무료 강의·커뮤니티 목록 열람) — TerraX 5.1.1 교훈.

### 5.5 계정 삭제 / UGC
- 마이페이지에 "회원 탈퇴" → `DELETE /api/account`: 확인 단계 → Apple revoke → 푸시 토큰·프로필 개인정보 삭제 → `auth.admin.deleteUser`. 결제·수강 기록은 법정 보관 위해 익명화 보존.
- 공개 `/account-deletion` 페이지(Play 제출용).
- 커뮤니티: 게시글·댓글 신고, 작성자 차단(내 화면에서 숨김), 관리자 신고 처리 목록(`/admin`). 신규 테이블 `reports`, `user_blocks` + RLS.

### 5.6 푸시
- FCM으로 iOS·Android 통합(`@capacitor-firebase/messaging`, krcglobal 방식). APNs 키는 Sandbox+Production 겸용(.p8) — krcglobal의 401 교훈.
- `device_tokens` 테이블(user_id, token unique, platform, app_version, last_seen_at) + `POST /api/devices`, 로그아웃 시 해제.
- 1.0 발송 시나리오(최소): 내 게시글에 댓글, 외주 의뢰 상태 변경, 관리자 공지(새 무료 강의). 알림 탭 → `data.path`로 이동.
- 서버 발송: FCM HTTP v1 서비스 계정(Vercel env).

### 5.7 네이티브 느낌
- 스플래시: 네이티브 스플래시 → 동일한 웹 BootSplash 오버레이 → 첫 화면(깜빡임 없음, krctech 방식). 원본 SVG/HTML 하나로 아이콘·스플래시 생성(`render-assets.mjs`).
- `NativeRuntime`: `<html>`에 `is-native-app`/`is-ios`, 외부 링크·`target="_blank"`는 시스템 브라우저, 리소스 다운로드는 공유 시트, Android 뒤로가기(모달 닫기 → 뒤로 → 홈에서 종료), 상태바 색 헤더와 일치, 오프라인 토스트.
- 앱에서는 푸터 숨김, 하단 탭바 노출.

### 5.8 UI/UX 고도화 (웹·앱 공통)
- **하단 탭바(모바일 <768px, 웹·앱 공통):** 홈 · 강의 · 내 강의실 · 커뮤니티 · 마이. 인증·강의 재생 화면에선 숨김. z-index 계층: 탭 50 / 드로어 60 / 모달 70.
- **반응형 정비:** `/premium`(웹), 강의 상세·레슨, 커뮤니티, 마이페이지, 외주 의뢰, 관리자 레이아웃(고정 `w-48` 사이드바 → 모바일 상단 드로어, 넓은 표 → 카드).
- **기본 모바일 품질:** safe-area 변수(`env(safe-area-inset-*)`), `100dvh`, 입력 16px(iOS 확대 방지), 터치 영역 44px, `viewport`/`themeColor` export, 웹 manifest + 아이콘.
- **레슨 화면:** 이전/다음 레슨 이동, 강의 목차 시트, 레슨 완료·진도율 저장(내 강의실에 진도 표시).
- **디자인 문서 정합성:** DESIGN.md의 폰트(Noto Serif KR)와 실제(학교안심 알림장) 불일치 → 실제 사용 중인 쪽으로 DESIGN.md 갱신. 006 시드의 "영구 수강" 문구를 12개월로 정정.
- **인앱 브라우저 안내:** 카카오톡 등 인앱 브라우저에서 Google 로그인 시 외부 브라우저 열기 안내(krctech `10094c9`).

### 5.9 스토어 출시
- 문서: `mobile/store/listing.md`(이름·부제·설명·키워드·카테고리 교육), `review-notes.md`(영문, 데모 계정, 계정 삭제 경로, "앱 내 판매 없음, 기존 구매 콘텐츠 열람(3.1.3(b))" 명시, 4.2 대응 기능 목록), 개인정보 라벨·Data Safety 표, `release-checklist.md`.
- 스크린샷: 헤드리스 Chrome 3x 캡처(iOS 6.9"/6.3", Android 1080×1920, Play 그래픽 1024×500). 심사용 시연 영상.
- 데모 계정: 이메일 로그인 계정 + 유료 강의 1개 수동 부여(관리자 수동 부여 기능 이미 있음).
- 빌드: iOS `xcodebuild archive/-exportArchive` 업로드, Android `bundleRelease`(JDK 21, 업로드 키스토어는 git 밖). 버전 1.0.0 / build 1.
- 순서: 내부 테스트(TestFlight·Play 내부) → iOS 심사 제출, Play 비공개 테스트(개인 계정이면 12명·14일) → 프로덕션.

## 6. 사용자만 할 수 있는 일 (계획에 체크포인트로 포함)
- Apple Developer / Google Play Console 계정 접근, 앱 레코드 생성, 개인정보 라벨 제출.
- Firebase 프로젝트 생성, APNs .p8 키 업로드, Supabase Apple·Google 클라이언트 설정과 Redirect URL 추가, Kakao 개발자 콘솔 Redirect 추가.
- Android 업로드 키스토어 생성·보관, Play 테스터 12명 모집(개인 계정일 경우).
- 실기기 확인, 심사 제출 버튼.

## 7. 빌더에게 맡기는 것
- 컴포넌트 분할·파일명, 탭 아이콘 선택, 푸시 문구, 신고 사유 목록, 오프라인 페이지 문구, 스크린샷에 쓸 화면 선택.
- 테스트 범위는 프로젝트 관례(RLS 테스트 SQL, 타입체크·빌드) 따름.

## 8. 단계(출시 순서)
1. 웹 버그·기반: 카카오 로그인 수정, 앱 판별, 결제 숨김, 계정 삭제, UGC 신고·차단, 시드 문구.
2. UI/UX: 하단 탭바, 반응형·관리자 모바일, 레슨 이동, manifest/viewport.
3. 앱 셸: `mobile/` 구성, 로그인(Google/Kakao/Apple), NativeRuntime, 스플래시·아이콘, 오프라인.
4. 푸시.
5. 스토어 자료·빌드·내부 테스트 → 제출.

## 9. 빌더 체크 후 결정 사항

**내 판단 (작성자 결정, 사용자 검토 대상)**
- **기준 브랜치:** 작업은 `feat/portone-kpn`(main 위로 rebase 완료) 위에서 시작. KPN 수정은 이 작업의 첫 PR로 먼저 main에 합친다. 결제 숨김은 KPN 반영된 `PurchaseButton` 기준.
- **결제 숨김 범위:** 나열한 화면에 한정하지 않고, 앱에서는 "구매로 이어지는 모든 것"을 숨긴다 — `/premium` 링크, 가격, 홈 `PremiumCourses` 등 가격 섹션, `/resources`·`/youtube`·FAQ의 구매 유도 문구 포함. 앱에서 `/premium*` 직접 진입 시 `/courses`로 리다이렉트.
- **관리자 공지 푸시:** 관리자 화면에 수동 발송 폼(제목·본문·이동 경로, 전체 대상). 강의 공개 시 자동 발송은 범위 밖.
- **탈퇴 시 기록 보존:** 전자상거래법상 대금결제·공급 기록 5년. `payments`·`enrollments`의 FK를 `ON DELETE SET NULL`로 바꾸고 금액·PortOne ID·강의·일시는 남기되 사용자 연결만 끊는다. `posts`/`comments.user_id`는 NULL 허용으로 바꾸고 "탈퇴한 회원"으로 표시. 개인정보(이름·전화·이메일)는 삭제.
- **배포:** 별도 스테이징 없음. 웹 변경은 단계별로 프로덕션에 바로 배포(웹에도 이득인 개선). 앱 전용 UI는 앱에서만 보이므로 웹 사용자 영향 없음. TestFlight·내부 테스트 빌드도 프로덕션 URL을 본다. 로컬 확인은 `CAP_SERVER_URL`.
- **미추적 `ddkker/` 폴더:** 이전 구조의 잔여물. 이 작업에서 건드리지 않는다.

**사용자 결정 (2026-12-18)**
- **앱 ID:** `com.ddkker.app` 확정. URL 스킴 `com.ddkker.app://auth-callback`.
- **스토어 계정:** 다른 앱과 같은 계정 사용 — 애플 팀 H5WZ94S364, 기존 구글 Play 계정. krctech 문서상 Play는 12명·14일 비공개 테스트 조건이 적용되는 계정이므로, iOS 심사와 Play 비공개 테스트를 같은 날 시작하고 Android 프로덕션은 그 뒤에 연다. 테스터 모집 체크포인트를 5단계 초입에 둔다.
- **계정 연결:** 같은 인증 이메일이면 자동 연결(Supabase 기본 동작, 카카오 커스텀 플로우도 이메일 일치 시 기존 사용자로 로그인). 이메일이 다르면(애플 이메일 가리기, 카카오 이메일 미제공) 마이페이지 "로그인 방식 연결"로 합친다 — Supabase manual linking(`linkIdentity`) 활성화, 카카오는 커스텀 플로우라 서버에서 기존 계정에 kakao_id를 매핑하는 별도 연결 엔드포인트. 앱 로그인 화면에 "웹에서 쓰던 방식으로 로그인하면 구매한 강의가 그대로 보입니다" 안내 병기.
- **일정:** 정해진 날짜 없음. 품질 우선, 단계별 진행. 레슨 이전/다음과 진도율 저장까지 포함.
