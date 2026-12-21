/**
 * `cap sync` 뒤에 네이티브 설정을 맞춘다(여러 번 돌려도 같은 결과).
 *
 * iOS  Info.plist      : 로그인 복귀용 URL scheme, 암호화 수출 신고 면제, 표시 언어(한국어), 화면 방향
 * iOS  project.pbxproj : iPhone 전용, 서명 팀, 버전·빌드 번호, entitlements
 * iOS  App.entitlements: Sign in with Apple, 푸시(aps-environment)
 * Android Manifest     : 로그인 복귀용 intent-filter (scheme://auth-callback), 세로 고정, 알림 권한
 * Android build.gradle : 버전 이름·코드
 *
 * 버전은 package.json 의 version, 빌드 번호는 app.config.json 의 build 한 곳에서 관리한다.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const app = JSON.parse(readFileSync(join(root, 'app.config.json'), 'utf8'));
const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
const SCHEME = app.urlScheme; // com.ddkker.app://auth-callback
const VERSION = pkg.version;
const BUILD = String(app.build ?? 1);
const TEAM = app.appleTeamId;

const write = (path, next) => {
  if (readFileSync(path, 'utf8') !== next) writeFileSync(path, next);
};

// ── iOS ────────────────────────────────────────────────────────────────────
const plistPath = join(root, 'ios/App/App/Info.plist');
if (existsSync(plistPath)) {
  let plist = readFileSync(plistPath, 'utf8');
  const setKey = (key, valueXml) => {
    const re = new RegExp(`[ \\t]*<key>${key}</key>\\n\\s*(?:<(string|true|false)\\s*/?>(?:[^<]*</\\1>)?|<array>[\\s\\S]*?\\n\\t</array>|<dict>[\\s\\S]*?\\n\\t</dict>)\\n`);
    const block = `\t<key>${key}</key>\n\t${valueXml}\n`;
    plist = re.test(plist) ? plist.replace(re, block) : plist.replace(/<\/dict>\s*<\/plist>\s*$/, `${block}</dict>\n</plist>\n`);
  };
  const removeKey = (key) => {
    plist = plist.replace(new RegExp(`[ \\t]*<key>${key}</key>\\n\\s*<array>[\\s\\S]*?\\n\\t</array>\\n`), '');
  };
  setKey(
    'CFBundleURLTypes',
    `<array>\n\t\t<dict>\n\t\t\t<key>CFBundleURLName</key>\n\t\t\t<string>${app.appId}</string>\n\t\t\t<key>CFBundleURLSchemes</key>\n\t\t\t<array>\n\t\t\t\t<string>${SCHEME}</string>\n\t\t\t</array>\n\t\t</dict>\n\t</array>`
  );
  // 표준 암호화(HTTPS)만 쓴다 — 올릴 때마다 묻는 수출 규정 질문을 건너뛴다.
  setKey('ITSAppUsesNonExemptEncryption', '<false/>');
  setKey('CFBundleDevelopmentRegion', '<string>ko</string>');
  // 아이폰: 화면은 세로 고정이다(AppDelegate 가 앱 창을 세로로 묶는다).
  // 가로 방향을 남겨 두는 이유: 강의 영상을 전체 화면으로 볼 때만 가로로 돌릴 수 있게.
  setKey(
    'UISupportedInterfaceOrientations',
    '<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>'
  );
  // 아이패드: 모든 방향 지원(분할 화면도 네 방향이 다 있어야 한다). AppDelegate 도 아이패드는 고정하지 않는다.
  setKey(
    'UISupportedInterfaceOrientations~ipad',
    '<array>\n\t\t<string>UIInterfaceOrientationPortrait</string>\n\t\t<string>UIInterfaceOrientationPortraitUpsideDown</string>\n\t\t<string>UIInterfaceOrientationLandscapeLeft</string>\n\t\t<string>UIInterfaceOrientationLandscapeRight</string>\n\t</array>'
  );
  // 푸시를 받았을 때 백그라운드에서 깨어날 수 있게
  setKey('UIBackgroundModes', '<array>\n\t\t<string>remote-notification</string>\n\t</array>');
  write(plistPath, plist);

  const entPath = join(root, 'ios/App/App/App.entitlements');
  const ent =
    `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>aps-environment</key>
	<string>development</string>
	<key>com.apple.developer.applesignin</key>
	<array>
		<string>Default</string>
	</array>
</dict>
</plist>
`;
  if (!existsSync(entPath) || readFileSync(entPath, 'utf8') !== ent) writeFileSync(entPath, ent);

  const pbxPath = join(root, 'ios/App/App.xcodeproj/project.pbxproj');
  let pbx = readFileSync(pbxPath, 'utf8');
  // 아이폰 + 아이패드(1,2). 한 번 아이패드를 지원해 출시하면 다시 뺄 수 없다.
  pbx = pbx.replace(/TARGETED_DEVICE_FAMILY = [^;]*;/g, 'TARGETED_DEVICE_FAMILY = "1,2";');
  pbx = pbx.replace(/MARKETING_VERSION = [^;]*;/g, `MARKETING_VERSION = ${VERSION};`);
  pbx = pbx.replace(/CURRENT_PROJECT_VERSION = [^;]*;/g, `CURRENT_PROJECT_VERSION = ${BUILD};`);
  // 앱 타깃 빌드 설정(= CODE_SIGN_STYLE 이 있는 블록)에만 팀·entitlements 를 넣는다.
  pbx = pbx.replace(/\n\t\t\t\t(?:DEVELOPMENT_TEAM|CODE_SIGN_ENTITLEMENTS) = [^;]*;/g, '');
  pbx = pbx.replace(
    /(\n\t\t\t\tCODE_SIGN_STYLE = Automatic;)/g,
    `\n\t\t\t\tCODE_SIGN_ENTITLEMENTS = App/App.entitlements;$1${TEAM ? `\n\t\t\t\tDEVELOPMENT_TEAM = ${TEAM};` : ''}`
  );

  // 푸시(Firebase) 설정 파일을 앱 번들에 넣는다. 파일은 git 에 없다(Firebase 콘솔에서 받는다) —
  // 있을 때만 프로젝트에 등록하고, 없으면 등록을 지워 빌드가 깨지지 않게 한다(그 빌드는 푸시가 안 된다).
  const FB_REF = 'DD4B0001FEDC1A000F3C39B1';
  const FB_BUILD = 'DD4B0002FEDC1A000F3C39B1';
  pbx = pbx.replace(new RegExp(`\\n[^\\n]*(?:${FB_REF}|${FB_BUILD})[^\\n]*`, 'g'), '');
  if (existsSync(join(root, 'ios/App/App/GoogleService-Info.plist'))) {
    pbx = pbx
      .replace(
        '/* End PBXBuildFile section */',
        `\t\t${FB_BUILD} /* GoogleService-Info.plist in Resources */ = {isa = PBXBuildFile; fileRef = ${FB_REF} /* GoogleService-Info.plist */; };\n/* End PBXBuildFile section */`
      )
      .replace(
        '/* End PBXFileReference section */',
        `\t\t${FB_REF} /* GoogleService-Info.plist */ = {isa = PBXFileReference; lastKnownFileType = text.plist.xml; path = "GoogleService-Info.plist"; sourceTree = "<group>"; };\n/* End PBXFileReference section */`
      )
      .replace(
        /(\n\t\t\t\t[0-9A-F]+ \/\* Info\.plist \*\/,)/,
        `$1\n\t\t\t\t${FB_REF} /* GoogleService-Info.plist */,`
      )
      .replace(
        /(\n\t\t\t\t[0-9A-F]+ \/\* config\.xml in Resources \*\/,)/,
        `$1\n\t\t\t\t${FB_BUILD} /* GoogleService-Info.plist in Resources */,`
      );
  } else {
    console.warn('주의: ios/App/App/GoogleService-Info.plist 가 없습니다 — 이 빌드는 푸시 알림이 동작하지 않습니다.');
  }
  write(pbxPath, pbx);
  console.log('iOS 설정 완료');
}

// ── Android ────────────────────────────────────────────────────────────────
const manifestPath = join(root, 'android/app/src/main/AndroidManifest.xml');
if (existsSync(manifestPath)) {
  let xml = readFileSync(manifestPath, 'utf8');
  const marker = '<!-- auth-callback -->';
  const filter = `            ${marker}
            <!-- 로그인 뒤 앱으로 복귀: ${SCHEME}://auth-callback -->
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="${SCHEME}" android:host="auth-callback" />
            </intent-filter>
`;
  if (xml.includes(marker)) {
    xml = xml.replace(new RegExp(`\\s*${marker}[\\s\\S]*?</intent-filter>\\n`), `\n${filter}`);
  } else {
    // 첫 번째 <activity> (MainActivity) 의 닫는 태그 앞에 넣는다.
    xml = xml.replace(/(\n\s*<\/activity>)/, `\n${filter.replace(/\n$/, '')}$1`);
  }
  // 휴대폰 세로 고정(전체 화면 영상만 MainActivity 가 잠깐 풀어 준다).
  // 태블릿은 MainActivity 가 res/values-sw600dp 의 lock_portrait=false 를 보고 고정을 푼다.
  if (!xml.includes('android:screenOrientation=')) {
    xml = xml.replace('android:name=".MainActivity"', 'android:name=".MainActivity"\n            android:screenOrientation="portrait"');
  }
  // Android 13+ 알림 권한
  if (!xml.includes('android.permission.POST_NOTIFICATIONS')) {
    xml = xml.replace(
      '<uses-permission android:name="android.permission.INTERNET" />',
      '<uses-permission android:name="android.permission.INTERNET" />\n    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />'
    );
  }
  // 알림 아이콘·색(scripts/render-notification-icon.mjs 가 만든 리소스). 없으면 런처 아이콘이 흰 동그라미로 보인다.
  if (existsSync(join(root, 'android/app/src/main/res/drawable-xxhdpi/ic_stat_notify.png')) && !xml.includes('default_notification_icon')) {
    xml = xml.replace(
      '    </application>',
      '        <meta-data android:name="com.google.firebase.messaging.default_notification_icon" android:resource="@drawable/ic_stat_notify" />\n' +
        '        <meta-data android:name="com.google.firebase.messaging.default_notification_color" android:resource="@color/notification_accent" />\n' +
        '    </application>'
    );
  }
  write(manifestPath, xml);

  const gradlePath = join(root, 'android/app/build.gradle');
  let gradle = readFileSync(gradlePath, 'utf8');
  gradle = gradle.replace(/versionCode \d+/, `versionCode ${BUILD}`).replace(/versionName "[^"]*"/, `versionName "${VERSION}"`);
  write(gradlePath, gradle);
  console.log('Android 설정 완료');
}
