# 딸깍테크닉 모바일 앱 (iOS · Android)

앱은 운영 사이트 `https://www.ddkker.com` 을 그대로 띄우는 껍데기다(Capacitor 8).
화면을 고치면 웹 배포만으로 앱에도 반영된다. **스토어에 다시 올려야 하는 때**는
플러그인·권한·아이콘·앱 설정(`capacitor.config.ts`, `ios/`, `android/`)을 바꿀 때뿐이다.

사이트는 User-Agent 의 `DdkkerApp` 으로 앱 요청을 알아보고 **가격·구매 화면을 숨긴다**
(`frontend/src/lib/app-context.ts`). 1.0 은 앱 안 결제가 없다 — 구매는 웹에서만.

| 위치 | 내용 |
|---|---|
| `app.config.json` | 앱 ID `com.ddkker.app`, 이름, 띄울 주소, 빌드 번호, Apple 팀. **앱 ID 는 스토어에 한 번 올리면 바꿀 수 없다** |
| `package.json` 의 `version` | 앱 버전(스토어에 보이는 번호) |
| `capacitor.config.ts` | Capacitor 설정(User-Agent, 허용 도메인, 상태바, 시작 화면) |
| `www/offline.html` | 서버에 연결되지 않을 때 화면 |
| `scripts/apply-native-config.mjs` | `cap sync` 뒤 네이티브 설정 맞춤(로그인 복귀 URL scheme, 세로 고정, 버전, 서명 팀 등) |
| `scripts/render-assets.mjs` | 아이콘·시작 화면 원본 생성 → `npm run assets` |
| `../frontend/src/lib/native/` | 앱 안에서만 켜지는 코드 — 로그인 복귀, 외부 링크, 공유, 푸시 |
| `../frontend/src/components/native/` | 앱 전용 동작(뒤로가기 버튼, 링크 처리, 시작 화면) |
| `store/` | 스토어 등록 문구·심사 메모·체크리스트 |

## 빌드

```bash
cd mobile
npm install                 # 처음 한 번
npm run sync                # 플러그인·설정을 ios/android 에 반영
npm run open:ios            # Xcode 열기
npm run open:android        # Android Studio 열기
```

- Android 는 **JDK 21** 이 필요하다:
  `export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home`
  `export ANDROID_HOME=$HOME/Library/Android/sdk`
- 명령줄 확인 빌드:
  - iOS 시뮬레이터: `cd ios/App && xcodebuild -project App.xcodeproj -scheme App -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build`
  - Android: `cd android && ./gradlew assembleDebug`
- 개발 중 로컬 서버를 띄우려면: `CAP_SERVER_URL=http://192.168.x.x:3000 npm run ios`
  (이때만 http 와 웹뷰 디버깅이 켜진다. 끝나면 `npm run sync` 로 운영 주소로 되돌린다)

## 앱 기능

| 기능 | 동작 |
|---|---|
| 로그인(Google·Kakao) | 시스템 브라우저로 열고 `com.ddkker.app://auth-callback` 으로 복귀. Supabase Redirect URLs 에 이 주소가 등록돼 있어야 한다 |
| 로그인(Apple) | iOS 에서만. 네이티브 Sign in with Apple |
| 외부 링크 | 유튜브 등 바깥 주소와 자료 내려받기는 시스템 브라우저로 |
| 뒤로가기(Android) | 열린 시트·모달 먼저 닫기 → 앞 화면 → 홈에서만 종료 |
| 화면 방향 | 세로 고정. 강의 영상 전체 화면에서만 가로 허용 |
| 푸시 | FCM(iOS 는 APNs 경유). 댓글·의뢰 상태·관리자 공지 |
| 계정 삭제 | 마이페이지 맨 아래 — 스토어 요건 |

## 올릴 때마다

`app.config.json` 의 `build` 를 1 올리고(버전을 바꾸면 `package.json` 의 `version` 도) `npm run sync`.
