import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { CapacitorConfig } from '@capacitor/cli';

/**
 * 딸깍테크닉 앱 설정
 *
 * 앱은 화면을 묶어 넣지 않고 운영 사이트(server.url)를 그대로 띄운다.
 *  - 화면을 고칠 때마다 스토어 심사를 다시 받지 않기 위해서다.
 *  - 사이트는 User-Agent 의 `DdkkerApp` 으로 앱 요청을 알아보고 가격·구매 화면을 숨긴다
 *    (frontend/src/lib/app-context.ts).
 *  - 앱 안에서만 필요한 일(로그인 복귀, 외부 링크, 공유, 푸시)은
 *    frontend/src/lib/native/bridge.ts 가 맡는다.
 *
 * 앱 식별 정보는 app.config.json 한 곳에서 관리한다(appId 는 스토어에 올리면 바꿀 수 없다).
 * 개발 중 로컬 서버로 띄우려면: CAP_SERVER_URL=http://192.168.x.x:3000 npx cap run ios
 */
const app = JSON.parse(readFileSync(join(__dirname, 'app.config.json'), 'utf8')) as {
  appId: string;
  appName: string;
  serverUrl: string;
  urlScheme: string;
};

const SITE = (process.env.CAP_SERVER_URL || app.serverUrl).replace(/\/$/, '');
const isDev = !!process.env.CAP_SERVER_URL;
const BG = '#FAF9F5';

const config: CapacitorConfig = {
  appId: app.appId,
  appName: app.appName,
  webDir: 'www', // 연결이 안 될 때 보여 줄 offline.html 만 들어 있다
  backgroundColor: BG,
  appendUserAgent: 'DdkkerApp',
  server: {
    url: SITE,
    cleartext: isDev, // 출시 빌드는 https 만
    errorPath: 'offline.html',
    // 사이트 밖 주소는 앱 안에서 열지 않는다. 로그인·외부 링크는 시스템 브라우저로 연다.
    // 예외는 우리 도메인의 www 없는 주소뿐이다(ddkker.com → www.ddkker.com 으로 넘어간다).
    // server.url 이 www 인 이유: Capacitor 는 server.url 로 시작하지 않는 주소를 바깥 브라우저로 내보낸다.
    allowNavigation: isDev ? [] : [new URL(SITE).host.replace(/^www\./, '')],
  },
  ios: {
    contentInset: 'never', // 노치·홈 표시줄 여백은 CSS env(safe-area-inset-*) 로 처리
    backgroundColor: BG,
    webContentsDebuggingEnabled: isDev,
  },
  android: {
    backgroundColor: BG,
    allowMixedContent: false,
    webContentsDebuggingEnabled: isDev,
  },
  plugins: {
    // Android 12+ 기본 OS 스플래시는 즉시 넘기고,
    // MainActivity.java(Android) · SceneDelegate.swift(iOS) 가 같은 풀스크린 스플래시를 보여 준다.
    SplashScreen: {
      launchShowDuration: 0,
      backgroundColor: BG,
      showSpinner: false,
      androidScaleType: 'CENTER_CROP',
    },
    // 안드로이드 상태바·내비게이션바: 밝은 화면에 맞춘 어두운 아이콘, 안전 영역 값은 CSS env() 로 전달
    SystemBars: {
      insetsHandling: 'css',
      style: 'LIGHT',
      initialViewportFitValueHint: 'cover',
    },
    StatusBar: {
      style: 'LIGHT', // 밝은 배경 위 어두운 글자
      backgroundColor: BG,
    },
    // 로그인: Sign in with Apple(iOS)만 네이티브로 쓴다. 구글·카카오는 시스템 브라우저로 한다.
    // 쓰지 않는 제공자의 SDK 는 앱에 넣지 않는다.
    SocialLogin: {
      providers: { google: false, apple: true, facebook: false, twitter: false },
      logLevel: 1,
    },
    // 푸시: 앱을 보고 있을 때도 알림을 띄운다(배너·소리·배지).
    FirebaseMessaging: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
    Keyboard: {
      resize: 'native',
      resizeOnFullScreen: true,
    },
  },
};

export default config;
