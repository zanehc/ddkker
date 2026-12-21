#!/usr/bin/env node
/**
 * 스토어 스크린샷과 Play 그래픽을 만든다.
 *
 *   node scripts/capture-store-screens.mjs
 *
 * - 헤드리스 Chrome 으로 운영 사이트를 앱과 같은 환경(UA 에 DdkkerApp)으로 연다 → 가격·구매 화면이 나오지 않는다.
 * - 심사용 데모 계정으로 로그인한 상태를 찍는다. 계정은 store/secrets/review-account.txt(git 제외)
 *   또는 환경 변수 DEMO_EMAIL / DEMO_PASSWORD 에서 읽는다.
 * - 화면 위에 store/listing.md 의 한 줄 문구를 얹어 스토어 규격 크기로 내보낸다.
 *
 * 환경 변수: BASE(기본 https://www.ddkker.com), LESSON_PATH(재생 가능한 레슨 경로. 주면 3번 화면을 레슨으로 찍는다),
 *   ONLY(쉼표로 구분한 규격 폴더 이름. 예: ONLY=ios-13 — 그 규격만 찍고 Play 그래픽은 건너뛴다)
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(root, '..');
const BASE = process.env.BASE || 'https://www.ddkker.com';
const LESSON_PATH = process.env.LESSON_PATH || '';

const CREAM = '#FAF9F5';
const INK = '#141413';
const PRIMARY = '#5B4FD9';
const FONT = pathToFileURL(join(repoRoot, 'frontend/public/fonts/HakgyoanSimAllimjang-B.ttf')).href;
const UA_SUFFIX = ' DdkkerApp';

/** 스토어 규격(픽셀)과 캡처할 때 쓰는 화면 크기(CSS px × 배율). */
const TARGETS = [
  { dir: 'ios-6.9', width: 1320, height: 2868, css: [440, 956], dpr: 3, ua: 'iphone' },
  { dir: 'ios-6.3', width: 1206, height: 2622, css: [402, 874], dpr: 3, ua: 'iphone' },
  { dir: 'android', width: 1080, height: 1920, css: [360, 640], dpr: 3, ua: 'android' },
  // 아이패드 13"(iPad Pro M4/M5) 세로. 앱 웹뷰는 아이패드에서 데스크톱(Mac) UA 로 사이트를 연다.
  { dir: 'ios-13', width: 2064, height: 2752, css: [1032, 1376], dpr: 2, ua: 'ipad', mobile: false, captionScale: 0.6 },
].filter((t) => !process.env.ONLY || process.env.ONLY.split(',').includes(t.dir));

const UAS = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148' + UA_SUFFIX,
  ipad: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko)' + UA_SUFFIX,
  android: 'Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36' + UA_SUFFIX,
};

/** 문구는 listing.md 의 "스크린샷 문구"와 같게 유지한다. */
const SCREENS = [
  { name: '1-home', path: '/', caption: 'AI와 대화만으로 서비스를 만든다' },
  { name: '2-courses', path: '/courses', caption: '무료 강의로 시작하세요' },
  LESSON_PATH
    ? { name: '3-lesson', path: LESSON_PATH, caption: '영상과 글로, 내 속도에 맞춰' }
    : { name: '3-course', path: '/courses/vibe-coding-advanced', caption: '단계별 수업으로 차근차근' },
  { name: '4-community', path: '/community', caption: '막히면 물어보세요' },
  { name: '5-classroom', path: '/classroom', caption: '듣던 곳부터 이어서' },
];

function findChrome() {
  const candidates = [
    process.env.CHROME_PATH,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
  ].filter(Boolean);
  for (const c of candidates) if (existsSync(c)) return c;
  throw new Error('Chrome 실행 파일을 찾을 수 없습니다. CHROME_PATH 환경 변수를 지정해 주세요.');
}

function demoAccount() {
  if (process.env.DEMO_EMAIL && process.env.DEMO_PASSWORD) {
    return { email: process.env.DEMO_EMAIL, password: process.env.DEMO_PASSWORD };
  }
  const file = join(root, 'store/secrets/review-account.txt');
  if (!existsSync(file)) {
    throw new Error('데모 계정이 없습니다. DEMO_EMAIL / DEMO_PASSWORD 를 주거나 store/secrets/review-account.txt 를 만드세요.');
  }
  const lines = Object.fromEntries(
    readFileSync(file, 'utf8')
      .split('\n')
      .filter((l) => l.includes(': '))
      .map((l) => [l.slice(0, l.indexOf(': ')), l.slice(l.indexOf(': ') + 2).trim()])
  );
  return { email: lines['이메일'], password: lines['비밀번호'] };
}

const PRICE = /[0-9][0-9,]{2,}\s*원|₩|구매하기|결제하기/;

/** 문구 + 화면을 스토어 규격 한 장으로 합친다. */
function composeHtml({ width, height, caption, shotUrl, captionScale = 1 }) {
  const captionH = Math.round(height * 0.17 * (captionScale < 1 ? 0.8 : 1));
  const gap = Math.round(height * 0.02);
  const shotH = height - captionH - gap;
  const scale = shotH / height;
  const shotW = Math.round(width * scale);
  const radius = Math.round(width * 0.05 * captionScale);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
    @font-face { font-family: Brand; src: url('${FONT}'); }
    html, body { margin: 0; width: ${width}px; height: ${height}px; background: ${CREAM}; overflow: hidden; }
    .cap { height: ${captionH}px; display: flex; align-items: center; justify-content: center; padding: 0 ${Math.round(width * 0.07)}px;
      font-family: Brand, sans-serif; font-size: ${Math.round(width * 0.062 * captionScale)}px; line-height: 1.3; color: ${INK}; text-align: center; word-break: keep-all; }
    .cap b { color: ${PRIMARY}; font-weight: inherit; }
    .shot { width: ${shotW}px; height: ${shotH + radius}px; margin: 0 auto; border-radius: ${radius}px ${radius}px 0 0; overflow: hidden;
      box-shadow: 0 0 0 ${Math.max(2, Math.round(width * 0.004))}px rgba(20,20,19,.10), 0 ${Math.round(width * 0.02)}px ${Math.round(width * 0.07)}px rgba(20,20,19,.16); background: #fff; }
    .shot img { display: block; width: ${shotW}px; height: ${shotH}px; }
  </style></head><body>
    <div class="cap"><span>${caption}</span></div>
    <div class="shot"><img src="${shotUrl}"></div>
  </body></html>`;
}

async function renderHtml(browser, html, width, height, outPath) {
  const page = await browser.newPage();
  await page.setViewport({ width, height, deviceScaleFactor: 1 });
  // file:// 글꼴·이미지를 읽으려면 문서도 file:// 여야 한다.
  const tmp = join(tmpdir(), `ddkker-store-${process.pid}-${Date.now()}.html`);
  writeFileSync(tmp, html, 'utf8');
  try {
    await page.goto(pathToFileURL(tmp).href, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: outPath, type: 'png' });
  } finally {
    await page.close();
    rmSync(tmp, { force: true });
  }
}

async function assertSize(file, width, height) {
  const meta = await sharp(file).metadata();
  if (meta.width !== width || meta.height !== height) {
    throw new Error(`${file}: ${meta.width}×${meta.height} (기대 ${width}×${height})`);
  }
}

const browser = await puppeteer.launch({ executablePath: findChrome(), headless: 'new', args: ['--no-first-run', '--allow-file-access-from-files'] });
try {
  const account = demoAccount();
  for (const t of TARGETS) {
    const outDir = join(root, 'store/screenshots', t.dir);
    const rawDir = join(root, 'store/screenshots/.raw', t.dir);
    mkdirSync(outDir, { recursive: true });
    mkdirSync(rawDir, { recursive: true });

    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    await page.setUserAgent(UAS[t.ua]);
    await page.setViewport({ width: t.css[0], height: t.css[1], deviceScaleFactor: t.dpr, isMobile: t.mobile ?? true, hasTouch: true });

    await page.goto(BASE + '/auth/login', { waitUntil: 'networkidle2' });
    await page.type('input[type=email]', account.email);
    await page.type('input[type=password]', account.password);
    await Promise.all([page.waitForNavigation({ waitUntil: 'networkidle2', timeout: 30000 }).catch(() => {}), page.click('button[type=submit]')]);

    for (const s of SCREENS) {
      const res = await page.goto(BASE + s.path, { waitUntil: 'networkidle2' });
      if (!res || res.status() >= 400) throw new Error(`${s.path}: HTTP ${res?.status()}`);
      if (new URL(page.url()).pathname.startsWith('/auth/login')) throw new Error(`${s.path}: 로그인이 풀렸습니다.`);
      const text = await page.evaluate(() => document.body.innerText);
      const hit = text.match(PRICE);
      if (hit) throw new Error(`${s.path}: 스크린샷에 가격·구매 문구가 있습니다 ("${hit[0]}")`);
      await page.evaluate(() => window.scrollTo(0, 0));
      await new Promise((r) => setTimeout(r, 600));
      const raw = join(rawDir, `${s.name}.png`);
      await page.screenshot({ path: raw, type: 'png' });

      const out = join(outDir, `${s.name}.png`);
      await renderHtml(browser, composeHtml({ width: t.width, height: t.height, caption: s.caption, shotUrl: pathToFileURL(raw).href, captionScale: t.captionScale }), t.width, t.height, out);
      await assertSize(out, t.width, t.height);
      console.log('만듦:', out.replace(root + '/', ''));
    }
    await ctx.close();
  }

  // Play 그래픽 ------------------------------------------------------------------
  if (!process.env.ONLY) {
  const gfx = join(root, 'store/graphics');
  mkdirSync(gfx, { recursive: true });
  const iconOut = join(gfx, 'play-icon-512.png');
  await sharp(join(root, 'resources/icon-only.png')).resize(512, 512).flatten({ background: PRIMARY }).png().toFile(iconOut);
  await assertSize(iconOut, 512, 512);
  console.log('만듦: store/graphics/play-icon-512.png');

  const mark = pathToFileURL(join(root, 'resources/icon-foreground.png')).href;
  const featureOut = join(gfx, 'play-feature-1024x500.png');
  await renderHtml(
    browser,
    `<!doctype html><html><head><meta charset="utf-8"><style>
      @font-face { font-family: Brand; src: url('${FONT}'); }
      html, body { margin: 0; width: 1024px; height: 500px; background: ${PRIMARY}; overflow: hidden; }
      .wrap { height: 500px; display: flex; align-items: center; padding: 0 72px; gap: 28px; font-family: Brand, sans-serif; color: #fff; }
      img { width: 300px; height: 300px; margin-left: -60px; }
      h1 { margin: 0 0 18px; font-size: 76px; font-weight: normal; letter-spacing: -1px; }
      p { margin: 0; font-size: 34px; opacity: .92; word-break: keep-all; line-height: 1.35; }
    </style></head><body><div class="wrap"><img src="${mark}"><div><h1>딸깍테크닉</h1><p>AI와 대화로 배우는 바이브코딩</p></div></div></body></html>`,
    1024,
    500,
    featureOut
  );
  await assertSize(featureOut, 1024, 500);
  console.log('만듦: store/graphics/play-feature-1024x500.png');
  }
} finally {
  await browser.close();
}
