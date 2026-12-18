#!/usr/bin/env node
/**
 * Android 알림 아이콘(상태바에 뜨는 작은 아이콘)을 만든다.
 *   node scripts/render-notification-icon.mjs
 * 상태바 아이콘은 투명 바탕 + 흰색 실루엣이어야 한다(색이 있으면 흰 네모·동그라미로 보인다).
 * 앱 아이콘의 마크(resources/icon-foreground.png)에서 모양만 남긴다.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const res = join(root, 'android/app/src/main/res');
const SIZES = { mdpi: 24, hdpi: 36, xhdpi: 48, xxhdpi: 72, xxxhdpi: 96 };
const PRIMARY = '#5B4FD9';

// 마크만 잘라 낸 뒤 색을 모두 흰색으로 바꾼다(알파는 그대로).
const trimmed = await sharp(join(root, 'resources/icon-foreground.png')).ensureAlpha().trim().toBuffer();
const { data, info } = await sharp(trimmed).raw().toBuffer({ resolveWithObject: true });
for (let i = 0; i < info.width * info.height; i++) {
  data[i * 4] = 255;
  data[i * 4 + 1] = 255;
  data[i * 4 + 2] = 255;
}
const white = await sharp(data, { raw: info }).png().toBuffer();

for (const [density, size] of Object.entries(SIZES)) {
  const inner = Math.round(size * 0.84); // 가장자리 여백
  const dir = join(res, `drawable-${density}`);
  mkdirSync(dir, { recursive: true });
  await sharp(white)
    .resize(inner, inner, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .extend({
      top: Math.floor((size - inner) / 2),
      bottom: Math.ceil((size - inner) / 2),
      left: Math.floor((size - inner) / 2),
      right: Math.ceil((size - inner) / 2),
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    })
    .png()
    .toFile(join(dir, 'ic_stat_notify.png'));
}
writeFileSync(
  join(res, 'values/notification.xml'),
  `<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <color name="notification_accent">${PRIMARY}</color>\n</resources>\n`
);
console.log('만듦: android res/drawable-*/ic_stat_notify.png, values/notification.xml');
