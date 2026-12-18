/**
 * 아이콘·시작 화면 원본을 만든다 (resources/*.png → `npm run assets` 가 각 크기로 펼친다).
 *
 * 원본 로고는 루트의 icons/icon.png 하나다(톱니바퀴 + 커서). 이 파일은 배경이 투명하지 않고
 * 체크무늬가 그려져 있어서, 색이 있는 부분만 떼어 내(mark) 다시 배경 위에 올린다.
 *
 *   resources/icon-only.png        iOS·구형 Android 아이콘 (보라 바탕 + 흰 마크)
 *   resources/icon-foreground.png  Android 적응형 아이콘 전경 (가운데 안전 영역 안)
 *   resources/icon-background.png  Android 적응형 아이콘 배경
 *   resources/splash.png           시작 화면 2732×2732 (크림 바탕 + 색 마크 + 이름)
 *   ../frontend/public/icons/*     웹 아이콘(홈 화면 추가·파비콘)도 같은 그림으로 맞춘다
 *
 * 시작 화면은 Chrome headless 로 그린다 — 사이트와 같은 글꼴(학교안심 알림장)을 쓰기 위해서다.
 */
import sharp from 'sharp';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const mobileDir = join(dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = join(mobileDir, '..');
const out = join(mobileDir, 'resources');
const webIcons = join(repoRoot, 'frontend/public/icons');
mkdirSync(out, { recursive: true });

const CREAM = '#FAF9F5';
const INK = '#141413';
const MUTED = '#6C6A64';
const PRIMARY = '#5B4FD9';
const SPARK = [255, 184, 77]; // 보라 바탕 위에서 잘 보이는 주황

// 1) 로고에서 마크만 떼어 낸다 ---------------------------------------------------
// 배경(흰색·연회색 체크무늬)은 무채색, 마크는 유채색이다 → 채도로 알파를 만들고 가장자리 색을 되돌린다.
const { data, info } = await sharp(join(repoRoot, 'icons/icon.png')).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
const { width: W, height: H } = info;
const colorPx = Buffer.alloc(W * H * 4);
const whitePx = Buffer.alloc(W * H * 4);
let minX = W, minY = H, maxX = 0, maxY = 0;
for (let i = 0; i < W * H; i++) {
  const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
  const chroma = Math.max(r, g, b) - Math.min(r, g, b);
  let a = Math.min(1, Math.max(0, (chroma - 24) / 60));
  a = a * a * (3 - 2 * a);
  const unmix = (p) => (a > 0.02 ? Math.min(255, Math.max(0, Math.round((p - (1 - a) * 248) / a))) : 0);
  const R = unmix(r), G = unmix(g), B = unmix(b);
  const alpha = Math.round(a * 255);
  colorPx.set([R, G, B, alpha], i * 4);
  whitePx.set(R > B + 40 ? [...SPARK, alpha] : [255, 255, 255, alpha], i * 4); // 주황 불꽃만 색을 남긴다
  if (a > 0.5) {
    const x = i % W, y = (i / W) | 0;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
}
const crop = { left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 };
const cut = (px) => sharp(px, { raw: { width: W, height: H, channels: 4 } }).extract(crop).png().toBuffer();
const markColor = await cut(colorPx);
const markWhite = await cut(whitePx);

const TRANSPARENT = { r: 0, g: 0, b: 0, alpha: 0 };
const fit = (mark, size) => sharp(mark).resize(size, size, { fit: 'contain', background: TRANSPARENT }).png().toBuffer();
const svg = (body, size = 1024) => Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${body}</svg>`);
const PURPLE_BG = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6C5FEA"/><stop offset="1" stop-color="#4338CA"/></linearGradient></defs><rect width="1024" height="1024" fill="url(#g)"/>`;

/** 보라 바탕 + 흰 마크. scale = 캔버스 대비 마크 크기 */
async function icon(scale, size = 1024, withBg = true) {
  const base = withBg ? sharp(svg(PURPLE_BG)) : sharp({ create: { width: 1024, height: 1024, channels: 4, background: TRANSPARENT } });
  const full = await base.composite([{ input: await fit(markWhite, Math.round(1024 * scale)), gravity: 'center' }]).png().toBuffer();
  return size === 1024 ? full : sharp(full).resize(size, size).png().toBuffer();
}

// 2) 앱 아이콘 원본 ---------------------------------------------------------------
await sharp(await icon(0.62)).flatten({ background: PRIMARY }).toFile(join(out, 'icon-only.png')); // iOS 는 투명을 허용하지 않는다
await sharp(await icon(0.44, 1024, false)).toFile(join(out, 'icon-foreground.png')); // 적응형 안전 영역(지름 66%) 안
await sharp(svg(PURPLE_BG)).png().toFile(join(out, 'icon-background.png'));
console.log('만듦: icon-only / icon-foreground / icon-background');

// 3) 웹 아이콘 — 앱과 같은 그림. 마크가 가운데 80% 안에 있어 maskable 로도 잘리지 않는다.
if (existsSync(webIcons)) {
  for (const [name, size] of [['icon-192.png', 192], ['icon-512.png', 512], ['apple-touch-icon.png', 180]]) {
    await sharp(await icon(0.62, size)).flatten({ background: PRIMARY }).toFile(join(webIcons, name));
  }
  console.log('만듦: frontend/public/icons');
}

// 4) 시작 화면 --------------------------------------------------------------------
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

function renderHtmlToPng({ html, width, height, outPath }) {
  const tmpHtml = join(tmpdir(), `ddkker-splash-${Date.now()}.html`);
  writeFileSync(tmpHtml, html, 'utf8');
  try {
    execFileSync(
      findChrome(),
      ['--headless=new', '--disable-gpu', '--hide-scrollbars', '--force-device-scale-factor=1', `--window-size=${width},${height}`, `--screenshot=${outPath}`, `file://${tmpHtml}`],
      { stdio: 'pipe' }
    );
  } finally {
    rmSync(tmpHtml, { force: true });
  }
}

const font = (file) => readFileSync(join(repoRoot, 'frontend/public/fonts', file)).toString('base64');
const markUri = `data:image/png;base64,${(await fit(markColor, 520)).toString('base64')}`;

// 2732×2732 를 기기 화면에 꽉 채워(cover) 보여 준다 → 세로 폰에서는 가운데 약 1260px 폭만 보인다.
// 내용은 가운데 1000px 안에 둔다.
const splashHtml = `<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: 'Hakgyoan'; font-weight: 700; src: url('data:font/otf;base64,${font('HakgyoanSimAllimjang-B.otf')}') format('opentype'); }
  @font-face { font-family: 'Hakgyoan'; font-weight: 400; src: url('data:font/otf;base64,${font('HakgyoanSimAllimjang-R.otf')}') format('opentype'); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 2732px; height: 2732px; overflow: hidden; background: ${CREAM}; }
  body { display: flex; flex-direction: column; align-items: center; justify-content: center;
    font-family: 'Hakgyoan', 'Apple SD Gothic Neo', sans-serif; -webkit-font-smoothing: antialiased; text-align: center; }
  .glow { position: absolute; left: 50%; top: 46%; width: 1500px; height: 1500px; transform: translate(-50%, -50%);
    background: radial-gradient(closest-side, rgba(91, 79, 217, 0.10), rgba(91, 79, 217, 0)); }
  .mark { position: relative; width: 400px; height: 400px; margin-bottom: 72px; }
  h1 { position: relative; font-size: 148px; font-weight: 700; letter-spacing: -0.02em; color: ${INK}; line-height: 1.15; }
  p { position: relative; margin-top: 36px; font-size: 62px; font-weight: 400; color: ${MUTED}; line-height: 1.4; }
  p b { color: ${PRIMARY}; font-weight: 700; }
</style>
</head>
<body>
  <div class="glow"></div>
  <img class="mark" src="${markUri}" alt="" />
  <h1>딸깍테크닉</h1>
  <p>AI와 대화만으로 <b>SaaS를 만든다</b></p>
</body>
</html>`;
renderHtmlToPng({ html: splashHtml, width: 2732, height: 2732, outPath: join(out, 'splash.png') });
// 사이트에 다크 모드가 없으므로 기기가 다크여도 같은 화면을 쓴다(없으면 도구가 검은 바탕을 만든다).
await sharp(join(out, 'splash.png')).toFile(join(out, 'splash-dark.png'));
console.log('만듦: splash.png / splash-dark.png');
