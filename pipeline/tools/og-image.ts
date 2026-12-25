// Write static/og.png, the picture a link to the site shows when it is shared (WhatsApp, Telegram, X): the wordmark
// (brand/wordmark.svg) and the tagline (config.ts), at 1200 × 630, the size those apps expect. Run it after the
// logo or the tagline changes; brand.ts writes the wordmark first.
// Usage: node pipeline/tools/og-image.ts
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { chromium } from '@playwright/test';
import { appTagline } from '../../src/lib/config.ts';
import { repoRoot } from '../lib/paths.ts';

const wordmark = readFileSync(path.join(repoRoot, 'brand/wordmark.svg'), 'utf8');
const font = readFileSync(path.join(repoRoot, 'static/fonts/sans.woff2')).toString('base64');
const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><style>
  @font-face { font-family: Sans; src: url(data:font/woff2;base64,${font}) format('woff2'); }
  html, body { margin: 0; inline-size: 1200px; block-size: 630px; background: #f5f5f5; }
  body { display: grid; place-content: center; justify-items: center; gap: 44px; font-family: Sans; color: #1e1e1e; }
  svg { block-size: 220px; inline-size: auto; }
  p { margin: 0; font-size: 46px; font-weight: 600; color: #444; }
</style></head><body>${wordmark}<p>${appTagline}</p></body></html>`;

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
await page.setContent(html);
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: path.join(repoRoot, 'static/og.png') });
await browser.close();
console.log('wrote static/og.png');
