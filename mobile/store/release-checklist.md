# 출시 체크리스트 (1.0.0)

상태: ✅ 끝남 · ⏳ 진행 중 · ⬜ 남음. 날짜는 한국 시간.

## 0. 준비 (끝난 것)

- ✅ 웹 운영 배포 — main `38b5e79` (2026-12-18). 되돌릴 때는 Vercel 의 이전 배포 `dpl_2jtUFvM9ECR9dWazNX1RSvTV3igr`(2026-07-23)로 롤백
- ✅ 운영 DB 마이그레이션 008(썸네일)·010·011·012 (적용 전 백업: `.superpowers/backup-2026-12-18/`, 개인정보 포함·git 제외)
- ✅ Supabase 인증: 앱 복귀 주소 `com.ddkker.app://auth-callback`, 계정 수동 연결, Apple 로그인(클라이언트 ID `com.ddkker.app`)
- ✅ Firebase: 프로젝트 `project-95d75b07-4c0f-47f2-a50`, Android·iOS 앱 등록, APNs 키 `N2J7NTD43B` 업로드(개발·운영)
- ✅ 푸시 서버 인증: Google Cloud 워크로드 아이덴티티 풀 `vercel`/공급자 `vercel`(Vercel 운영 환경만 허용) + Vercel 환경변수 `GCP_*`
- ✅ 푸시 실제 수신 확인: 릴리스 빌드를 넣은 Android 에뮬레이터에서 운영 서버가 보낸 댓글 알림 수신 → 눌러서 해당 글로 이동
- ✅ 심사용 데모 계정 `review@ddkker.com` (비밀번호: `mobile/store/secrets/review-account.txt`, git 제외) — 유료 강의 5개 모두 만료 없이 부여
- ✅ Android 서명 빌드 `mobile/android/app/build/outputs/bundle/release/app-release.aab` (versionCode 1, Play 내부 테스트에 올림)
- ✅ iOS 서명 빌드 `mobile/build/export/App.ipa` (1.0.0 build 1, App Store 배포용, 푸시·Apple 로그인 권한 포함)
- ✅ 스토어 문안 `listing.md`, 심사 메모 `review-notes.md`, 개인정보 신고 `privacy-labels.md`, 스크린샷·그래픽(임시 — 콘텐츠를 채운 뒤 다시 생성)

## 1. 제출 전에 채울 것 (운영자)

- ⬜ **강의 콘텐츠** — `review-notes.md` 맨 위 참고. 지금은 볼 수 있는 레슨이 0개다. Play 비공개 테스트 검토는 이 상태로 전송했고(반려되면 콘텐츠를 채운 뒤 재전송), App Store 제출과 Play 프로덕션 신청 전에는 반드시 채운다. 앱은 웹을 그대로 보여 주므로 콘텐츠는 빌드를 다시 올리지 않고 관리자 화면에서 채우면 된다
- ⬜ 업로드 키 백업: `~/keys/ddkker-upload.jks` 와 `mobile/android/keystore.properties` 를 안전한 곳에 복사
- ⬜ 개인정보처리방침·이용약관 개정 문구 확인(2026-12-18 개정분: 앱 수집 항목, 알림 발송 위탁, 커뮤니티 신고 처리)
- ⬜ (선택) 카카오 로그인: Vercel 환경변수 `KAKAO_CLIENT_ID`·`KAKAO_CLIENT_SECRET`. 없으면 카카오 버튼이 숨겨진다
- ⬜ Apple 로그인 탈퇴 연동: Apple 개발자 포털 → Keys → Sign in with Apple 키 발급(`com.ddkker.app`) →
  Vercel 환경변수 `APPLE_TEAM_ID=H5WZ94S364`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY`(.p8 내용), `APPLE_CLIENT_ID=com.ddkker.app`.
  없으면 Apple 계정으로 가입한 사용자가 탈퇴할 때 Apple 쪽 연결 해제가 되지 않는다(가이드라인 5.1.1(v) 요구)
- ⬜ Supabase Apple 공급자: 네이티브 로그인만 쓰므로 클라이언트 ID 만으로 동작. 웹에서 Apple 로그인을 열려면 서비스 ID·비밀키 추가

## 2. App Store (남은 항목은 App Store Connect 웹 로그인 필요)

- ✅ 앱 레코드 생성 (2026-12-18) — Xcode Organizer 의 배포 과정에서 만들었다. 앱 ID `6849153195`, 번들 ID `com.ddkker.app`, 기본 언어 한국어, SKU `com.ddkker.app`
  - ⬜ **이름이 임시로 `ddkker` 다.** App Store Connect → 앱 정보 → 이름을 `딸깍테크닉` 으로 바꾼다(Xcode 가 한글 이름을 그대로 보내지 못해 영문으로 만들었다. 이름이 이미 쓰이고 있으면 `딸깍테크닉 - 바이브코딩 강의` 처럼 덧붙인다)
- ✅ 빌드 `1.0.0 (1)` 업로드 (2026-12-18 22:33) — `xcodebuild -exportArchive … -exportOptionsPlist build/UploadOptions.plist`(destination `upload`). 처리 후 TestFlight 에 나타난다
- ⬜ 앱 정보: 카테고리 교육, 콘텐츠 권한(제3자 콘텐츠 없음), 연령 등급 설문(사용자 제작 콘텐츠 있음)
- ⬜ 가격 및 사용 가능 여부: 무료, 대한민국
- ⬜ 앱 개인정보 보호: `privacy-labels.md` 대로. 개인정보 처리방침 URL `https://www.ddkker.com/privacy`
- ⬜ 버전 1.0.0: 부제·홍보 문구·설명·키워드(`listing.md`), 지원 URL `https://www.ddkker.com/faq`, 스크린샷 6.9"·6.3"
- ⬜ 앱 심사 정보: 데모 계정, 연락처, 메모(`review-notes.md` 영문), 시연 영상
- ⬜ 수출 규정: 표준 암호화만 사용(HTTPS) → 면제
- ⬜ TestFlight 내부 테스트로 실기기 확인(`qa-1.0.0.md` 의 실기기 항목) → 심사 제출
- 제출일: ____ / 결과: ____

## 3. Google Play (개발자 계정 CHKOMI)

앱 주소: https://play.google.com/console/u/0/developers/7571646459899644754/app/4972834037408492200/app-dashboard

- ✅ 앱 만들기: `딸깍테크닉`, `com.ddkker.app`, 한국어, 앱, 무료 (2026-12-18)
- ✅ 내부 테스트에 `1 (1.0.0)` 출시 — AAB 접수됨. 테스터를 지정하면 바로 설치할 수 있다(테스트 및 출시 → 내부 테스트 → 테스터)
- ✅ 기본 스토어 등록정보 저장: 이름, 간단한 설명, 자세한 설명, 아이콘 512, 그래픽 1024×500, 휴대전화 스크린샷 4장(임시본 — 콘텐츠를 채운 뒤 교체)
  - ⬜ 저장 화면의 "AI 애셋 선언": 스크린샷에 보이는 강의 썸네일이 AI 로 만든 그림이면 해당 애셋에 라벨을 붙인다
- ✅ 앱 콘텐츠 → 개인정보처리방침 `https://www.ddkker.com/privacy`
- ✅ 앱 콘텐츠 → 광고: 없음
- ✅ 앱 콘텐츠 → 로그인 세부정보: 데모 계정 입력("모든 콘텐츠에 접근 가능" 확인이 필수라 데모 계정에 유료 강의 5개를 모두 부여함)
- ✅ 앱 콘텐츠 → 콘텐츠 등급(IARC): "다른 모든 앱 유형", 사용자 간 콘텐츠 공유 예(차단·신고·검토 있음), 온라인 콘텐츠 제공 예, 교육용 제품 예, 디지털 상품 구매 아니요 → 전체이용가
- ✅ 앱 콘텐츠 → 타겟층 및 콘텐츠: **만 18세 이상**만 선택(청소년까지 넓히려면 여기서 13–15·16–17 을 추가)
- ✅ 앱 콘텐츠 → 데이터 보안: `privacy-labels.md` 표 그대로(수집 9종, 공유 없음, 전송 중 암호화, 계정 삭제 URL)
- ✅ 앱 콘텐츠 → 광고 ID 사용 안 함 / 정부 앱 아님 / 금융 기능 없음 / 건강 기능 없음 / 판매자 상태 적용(계정 기본값) + 서비스 약관 URL
- ✅ 스토어 설정: 앱 카테고리 교육, 연락처 이메일(사이트 하단 사업자 이메일)·웹사이트
- ✅ 비공개 테스트 - Alpha: 국가 대한민국, 테스터 목록 `딸깍소싱 내부`(1명), 버전 `1 (1.0.0)`
- ✅ **검토를 위해 전송 (2026-12-18)** — 변경사항 15개, 상태 "검토 중"(보통 7일 이내). 승인되면 비공개 테스트가 테스터에게 열린다
- ⬜ 비공개 테스트 테스터를 **12명 이상**으로 늘리기(여유 있게 15명): 테스트 및 출시 → 비공개 테스트 → Alpha → 테스터.
  계정에 `KRC 직원`(26명)·`이음카페 회원`(13명) 목록이 이미 있다 — 그 목록을 쓸지 새 목록을 만들지는 운영자가 정한다.
  테스터는 참여 링크 `https://play.google.com/apps/testing/com.ddkker.app` 에서 직접 참여해야 하고, 12명이 14일 연속 참여해야 프로덕션을 신청할 수 있다
- ⬜ 14일이 지나면 대시보드 → 프로덕션 액세스 신청 → 프로덕션 버전 출시
- ⬜ (선택) Play 앱 서명 인증서의 SHA-1·SHA-256 을 Firebase Android 앱에 추가(FCM 은 없어도 동작)
- 내부 테스트 출시일: 2026-12-18 / 비공개 테스트 검토 전송일: 2026-12-18 / 비공개 테스트 시작일(승인일): ____ / 14일 되는 날: ____ / 프로덕션 신청일: ____

## 4. 출시 뒤

- ⬜ 웹 Footer·홈에 스토어 배지(웹에서만 노출)
- ⬜ 1.1 후보: Universal Links·App Links 로 로그인 복귀 전환, 인앱결제 검토

## 다시 올릴 때

`mobile/app.config.json` 의 `build` +1 → `npm run sync` → 두 빌드 다시. 웹만 고치면 되는 반려는 웹 배포만 하고 재제출한다.
반려 사유와 조치는 `review-log.md` 에 적는다.
