# 심사 메모 (1.0.0)

## 제출 전에 반드시 — 강의 콘텐츠

2026-12-18 운영 DB 기준으로 **볼 수 있는 레슨이 하나도 없다.**

- 레슨 22개(유료 강의 3개)가 모두 영상 주소·본문 없이 등록돼 있어 앱에 "준비중"으로만 나온다.
- 무료 강의 4개를 포함한 6개 강의는 레슨이 0개다.
- 커뮤니티 글 0건, 자료 0건.

**2026-12-19 에 이 상태로 App Store 심사에 제출했다**(메모 10번에 콘텐츠 상태를 그대로 적음, 출시는 수동).
이 상태로는 App Store 2.1(미완성·자리표시 콘텐츠)과 4.2(최소 기능)로 반려될 가능성이 높고,
아래 메모의 1·3번("영상 강의를 본다", "데모 계정이 가진 강의를 열어 볼 수 있다")이 사실이 아니게 된다.
제출 전에 최소한 다음을 채운다(관리자 화면 `/admin/lessons`):

- [ ] 무료 강의 1개 이상에 재생되는 레슨(영상 또는 글)
- [ ] 데모 계정에 부여한 강의 `바이브코딩 실무응용`(vibe-coding-advanced)에 재생되는 레슨
- [ ] 커뮤니티에 운영자 안내 글 1건 이상(빈 화면으로 심사받지 않도록)
- [ ] 채운 뒤 `node mobile/scripts/capture-store-screens.mjs` 로 스크린샷을 다시 만든다
      (`LESSON_PATH=/courses/<slug>/lessons/<id>` 를 주면 3번 화면을 레슨 화면으로 찍는다)

## App Store — App Review Information

- **Sign-In Information**: 사용자 이름 `review@ddkker.com` / 비밀번호 `<콘솔 참고 — 문서에 적지 않는다>`
  - 로그인 화면의 **이메일·비밀번호 칸**에 넣는다(Apple·Google 버튼이 아님).
  - 이 계정에는 유료 강의 5개가 모두 만료 없이 들어 있다. **심사가 끝날 때까지 지우지 않는다.**
- **Contact**: 사이트 하단 사업자 정보의 이름·전화번호·이메일
- **Attachment**: 실기기 화면 녹화(로그인 → 무료 강의 → 커뮤니티 신고·차단 → 마이페이지 회원 탈퇴 화면) — 1.0.0 첫 제출에는 첨부하지 않았다
- **Notes** 칸에 아래 영문을 붙인다.

```
1. WHAT THE APP IS
ddkker (딸깍테크닉) is a Korean-language learning app for "vibe coding": building real web services by working with AI coding tools (Claude Code, Codex, Supabase). Users watch video lessons, track their progress, ask questions in a community board, and can send a request for custom development work.

2. HOW TO SIGN IN
- Use the demo account from the Sign-In Information fields in the EMAIL and PASSWORD boxes at the top of the login screen (not the Apple or Google buttons).
- Sign in with Apple, Google and email are available. If you sign in with your own Apple ID you get a new, empty account: free courses and the community work immediately.
- iPhone: bottom tabs 홈 (Home), 강의 (Courses), 내 강의실 (My classroom), 커뮤니티 (Community), 마이 (My page).
- iPad: the same sections are in the menu at the top of the screen (tablet layout).

3. NO PURCHASES IN THE APP
- The app has no in-app purchase and sells nothing. No prices, purchase buttons or links to an external purchase flow are shown in the app.
- Free courses are available to every user.
- Some courses were bought earlier on our website by existing customers. Those users can watch what they already own after signing in (Guideline 3.1.3(b) Multiplatform Services). The demo account owns all such courses so you can see this. A course the user does not own (visible when signed out or with a new account) is simply shown as locked, with no call to action.
- "외주 의뢰" (request custom development) is an inquiry form for a real-world service delivered outside the app; nothing is paid in the app.

4. ACCOUNT DELETION (5.1.1(v))
마이 (My page) > scroll to the bottom > "회원 탈퇴" (Delete account) > type 탈퇴 > confirm. The account is deleted immediately; for Sign in with Apple accounts we also revoke the Apple token. The same steps are described at https://www.ddkker.com/account-deletion.

5. USER-GENERATED CONTENT (1.2)
The community board and lesson comments are written by users.
- Terms of use prohibit objectionable content; users agree to them when signing in.
- Every post and comment has a "⋯" menu with 신고 (Report) and 차단 (Block). Blocking hides that user's posts and comments immediately; blocked users can be reviewed and unblocked in My page.
- Reports go to the operator's admin page, where content is hidden and handled within 24 hours.
- Contact details are published in the app footer and at https://www.ddkker.com/faq.

6. NATIVE FEATURES (4.2)
The app is built with Capacitor and loads our service at https://www.ddkker.com. Beyond the website it provides: push notifications (replies to your posts, status of your request, announcements), Sign in with Apple, an offline screen with retry, the system share sheet, on iPhone a portrait UI with full-screen landscape video, on iPad all orientations and Split View, Android back-button handling, and sign-in through the system browser that returns to the app.

7. PUSH NOTIFICATIONS
Permission is requested only after sign-in. Notifications are optional and the app works without them.

8. EXTERNAL SERVICES
Vercel (hosting), Supabase (authentication and database), Google Firebase Cloud Messaging (push), YouTube (embedded lesson videos), Apple / Google sign-in.

9. REGION
Distributed in South Korea only. The interface is in Korean.

10. CONTENT STATUS
Version 1.0.1 adds iPad support (all orientations). Lesson videos are being published course by course. At the time of submission the course and lesson lists are in place, but individual lessons show "준비중" (in preparation) until their video is published. Published lessons appear in the app without an app update.
```

10번은 2026-12-19 제출 때 레슨이 비어 있어서 넣은 항목이다. 레슨을 채운 뒤 다시 제출할 때는 10번을 지운다.

## Google Play — 앱 액세스 권한(로그인 정보)

- "앱의 일부 기능이 제한됨" 선택 → 안내 이름 `심사용 계정`, 사용자 이름 `review@ddkker.com`, 비밀번호는 콘솔에만 입력.
- 안내 문구:

```
Use the email and password boxes on the login screen (마이 tab > 로그인). The account owns every paid course so all lessons can be opened. No payment is possible in the app.
```

## 반려에 대비

| 조항 | 예상 지적 | 대응 |
|---|---|---|
| 3.1.1 | 앱에서 유료 콘텐츠로 유도 | 앱에는 가격·구매 버튼·결제 링크가 없다. 지적된 화면을 웹에서 고쳐 배포(앱 재빌드 불필요) |
| 3.1.3(b) | 웹 구매 콘텐츠 열람 | 메모 3번. 필요하면 "앱에서는 구매할 수 없음"을 다시 설명 |
| 4.2 | 웹사이트를 감싼 앱 | 메모 6번의 네이티브 기능을 영상으로 보여 준다 |
| 4.8 | 타사 로그인만 제공 | Sign in with Apple 제공(iOS) |
| 5.1.1(v) | 계정 삭제 | 메모 4번 경로, 시연 영상 |
| 1.2 | 사용자 제작 콘텐츠 | 메모 5번(신고·차단·운영자 처리·연락처) |
| 2.1 | 동작하지 않는 기능 | 카카오 로그인은 키가 설정된 환경에서만 보인다. 푸시 발송 설정 전에는 알림이 오지 않지만 앱 동작에는 영향 없음 |

반려되면 사유와 조치를 `review-log.md` 에 적는다.
