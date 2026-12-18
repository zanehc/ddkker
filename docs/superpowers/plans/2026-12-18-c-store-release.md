# Plan C — 스토어 출시 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 딸깍테크닉 1.0.0을 App Store와 Play Store에 출시한다.

**Architecture:** 스토어 자료는 `mobile/store/`에 문서·이미지로 두고(theway `docs/store/listing.md`, krctech `mobile/store/review-notes.md`·`store-listing.md`, TerraX `mobile/store/release-checklist.md` 이식), 빌드는 xcodebuild·gradle 수동 파이프라인. 콘솔 작업은 사용자 체크포인트.

**Tech Stack:** Xcode `xcodebuild archive/-exportArchive`, Gradle `bundleRelease`(JDK 21), 헤드리스 Chrome 캡처.

**Spec:** `docs/superpowers/specs/2026-12-18-mobile-app-and-ux-upgrade-design.md` (5.9, 6, 9장)

**선행:** Plan B 완료, `mobile/store/qa-1.0.0.md` 전 항목 통과.

## Global Constraints

- 앱 이름 `딸깍테크닉`, 카테고리 교육(Education), 판매 국가 대한민국, 가격 무료, 인앱 구매 없음.
- 버전 `1.0.0`, iOS build `1`, Android versionCode `1`. 재업로드마다 build/versionCode +1.
- 심사 메모에 반드시: 앱 내 판매 없음, 웹에서 구매한 기존 콘텐츠 열람(가이드라인 3.1.3(b) Multiplatform Services), 데모 계정, 계정 삭제 경로(마이페이지 → 회원 탈퇴), UGC 신고·차단·운영자 처리, 4.2 대응 기능(푸시·Apple 로그인·오프라인·진도·공유).
- 개인정보 처리방침 `https://ddkker.com/privacy`, 계정 삭제 URL `https://ddkker.com/account-deletion`, 지원 URL `https://ddkker.com/faq`.
- 스크린샷: iOS 6.9"(1320×2868), 6.3"(1206×2622), Android 1080×1920, Play 아이콘 512×512, 그래픽 1024×500. 스크린샷에 가격·구매 화면 금지.
- 업로드 keystore와 비밀번호는 git 밖(`mobile/keystore.properties`, gitignore) + 사용자 별도 백업.

## Review Focus

- 데모 계정이 심사 시점에 만료된 수강권을 갖고 있으면 유료 시청을 못 보여준다 → Task 2에서 `expires_at = null`로 부여.
- 심사자가 Apple ID로 직접 로그인하면 빈 계정 → 무료 강의·커뮤니티는 볼 수 있어야 함(심사 메모에 명시) → Task 1.
- 스크린샷·설명에 가격이나 "웹에서 구매" 문구가 들어가면 3.1.1 반려 → Task 1·3 검토 단계.
- 재업로드 시 build 번호 미증가로 업로드 거부 → Task 4 체크.
- Play 비공개 테스트 14일 기준은 "12명 이상이 계속 참여"이므로 중간 이탈 시 기간 재계산 → Task 5에서 15명 이상 모집.

---

### Task 1: 스토어 문서

**Files:**
- Create: `mobile/store/listing.md`(이름·부제 30자·홍보 문구·설명·키워드 100자, Play 짧은 설명 80자·전체 설명), `mobile/store/review-notes.md`(영문 App Review Notes + Play 심사 안내), `mobile/store/privacy-labels.md`(App Privacy: 이메일·이름·사용자 ID·사용자 콘텐츠·기기 ID(푸시 토큰) — 앱 기능 목적, 추적 없음 / Play Data Safety 동일 매핑, 전송 중 암호화, 삭제 요청 가능), `mobile/store/release-checklist.md`(콘솔 단계 체크리스트)

- [ ] **Step 1:** 참고 원본을 읽고 딸깍테크닉 내용으로 작성. 설명에는 무료 강의·커뮤니티·외주 의뢰·진도·푸시를 중심으로, 가격·구매 언급 없음.
- [ ] **Step 2:** 검토 — `grep -n "원\|가격\|구매\|결제\|price\|purchase" mobile/store/listing.md` 결과가 심사 메모의 "no in-app purchase" 설명 외 0건.
- [ ] **Step 3:** **체크포인트:** 사용자에게 문안 검토 요청.
- [ ] **Step 4:** Commit `docs(store): 스토어 등록 문서와 심사 메모`.

### Task 2: 데모 계정

- [ ] **Step 1:** **체크포인트(사용자 또는 관리자 화면):** 이메일 계정 `review@ddkker.com`(비밀번호는 콘솔에만 기재, 문서엔 `<콘솔 참고>`) 생성 → `/admin/members`에서 유료 강의 1개 수동 부여(만료 없음).
- [ ] **Step 2:** 검증 — 앱에서 해당 계정 로그인 → 유료 강의 재생 가능, 가격 노출 없음.

### Task 3: 스크린샷·그래픽·시연 영상

**Files:**
- Create: `mobile/scripts/capture-store-screens.mjs`(헤드리스 Chrome, UA에 `DdkkerApp`, 3x DPR, 데모 계정 쿠키로 로그인 상태 캡처), `mobile/store/screenshots/{ios-6.9,ios-6.3,android}/`, `mobile/store/graphics/play-feature-1024x500.png`, `mobile/store/graphics/play-icon-512.png`

- [ ] **Step 1:** 캡처 대상 5장: 홈, 강의 목록, 레슨 재생(진도), 커뮤니티, 내 강의실. 각 장 상단 한 줄 카피는 `listing.md`에서.
- [ ] **Step 2:** `node mobile/scripts/capture-store-screens.mjs` → 크기가 Global Constraints와 정확히 일치하는지 `sips -g pixelWidth -g pixelHeight`로 확인.
- [ ] **Step 3:** 실기기 화면 녹화로 심사용 시연 영상(로그인 → 무료 강의 → 커뮤니티 신고·차단 → 탈퇴 경로) `mobile/store/review-demo.mp4`(git LFS 없으면 gitignore, 사용자 보관).
- [ ] **Step 4:** Commit `docs(store): 스토어 스크린샷·그래픽`.

### Task 4: 릴리스 빌드

**Files:**
- Modify: `mobile/README.md`(빌드 명령), `mobile/android/app/build.gradle`(서명 설정: `keystore.properties` 읽기)
- 체크포인트(사용자): `keytool -genkeypair -v -keystore ~/keys/ddkker-upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000` 생성·백업, `mobile/keystore.properties` 작성.

- [ ] **Step 1:** iOS — `cd mobile && npx cap sync ios && node scripts/apply-native-config.mjs && xcodebuild -workspace ios/App/App.xcworkspace -scheme App -configuration Release -archivePath build/App.xcarchive archive -allowProvisioningUpdates` 후 `-exportArchive`(ExportOptions: method app-store-connect, destination upload, teamID H5WZ94S364). Expected: `** EXPORT SUCCEEDED **`, App Store Connect에 build 1 처리 완료.
- [ ] **Step 2:** Android — `JAVA_HOME=$(/usr/libexec/java_home -v 21) ./gradlew bundleRelease`(mobile/android). Expected: `app/build/outputs/bundle/release/app-release.aab` 생성, `jarsigner -verify` 통과.
- [ ] **Step 3:** Commit `chore(mobile): 릴리스 서명 설정과 빌드 문서`.

### Task 5: 제출

- [ ] **Step 1:** **체크포인트(사용자, App Store Connect):** 앱 레코드 생성(com.ddkker.app), `listing.md`·`privacy-labels.md`·스크린샷 입력, 연령 등급 설문, 수출 규정(암호화 면제), TestFlight 내부 테스트로 build 1 설치 확인.
- [ ] **Step 2:** **체크포인트(사용자, Play Console):** 앱 생성, 스토어 등록정보·Data Safety·콘텐츠 등급·광고 없음·타깃 연령·계정 삭제 URL 입력, 내부 테스트에 aab 업로드 → 비공개 테스트 트랙 생성, 테스터 15명 이상 초대(구글 그룹 또는 이메일 목록) 후 시작.
- [ ] **Step 3:** iOS 심사 제출(심사 메모·데모 계정·시연 영상 첨부). 같은 날 Play 비공개 테스트 시작일 기록(`release-checklist.md`).
- [ ] **Step 4:** 반려 시: 사유를 `mobile/store/review-log.md`에 기록 → 웹으로 고칠 수 있으면 웹 배포 후 재제출(빌드 불필요), 네이티브 변경이면 build +1 재업로드.
- [ ] **Step 5:** iOS 승인 → 출시. Play 14일 경과(12명 이상 유지) → 프로덕션 액세스 신청 → 승인 후 출시.
- [ ] **Step 6:** 출시 후 웹 Footer·홈에 앱스토어/플레이스토어 배지 링크 추가(웹에서만 노출), Commit `feat: 앱 다운로드 배지`.
