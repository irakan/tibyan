// Screenshots of the key screens for design review: phone (390×844), tablet (820×1180) and desktop (1440×900), light
// and dark.
// Usage: node tests/screenshots.ts <out-dir> [base-url]   (serve a build first: node tests/serve.ts 4176 build-test)
/* oxlint-disable no-await-in-loop -- one screen after another, on purpose */
import { chromium, devices, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { commonWord, companionInSummary, fulfillAudio, longVerse, silentWav, unpreparedVerse } from './e2e/helpers.ts';

const out = path.resolve(process.argv[2] ?? 'shots');
const base = process.argv[3] ?? 'http://localhost:4176';
mkdirSync(out, { recursive: true });

// a search query taken from the data (never typed by hand)
const query = commonWord();
const long = longVerse();
const named = companionInSummary();

/** Taps a sentence where a reader would: on its first line. */
async function tapSentence(page: Page, id: string) {
  const s = page.locator(`.panel [data-sentence="${id}"]`);
  await s.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await s.evaluate((el) => {
    const r = el.getClientRects()[0]!;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(box.x, box.y);
}

type Shot = { name: string; url: string; prepare?: (page: Page) => Promise<void> };
const shots: Shot[] = [
  { name: 'welcome-1', url: '/welcome' },
  { name: 'welcome-2', url: '/welcome/2' },
  { name: 'home', url: '/' },
  { name: 'flow-fatiha', url: '/1' },
  { name: 'flow-baqara', url: '/2?a=255' },
  {
    name: 'page-view',
    url: '/2?a=255',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'صفحات المصحف' }).click();
      await page.locator('.mushaf:visible').first().waitFor();
    },
  },
  {
    name: 'page-view-banner',
    url: '/2',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'صفحات المصحف' }).click();
      await page.locator('.mushaf:visible').first().waitFor();
    },
  },
  { name: 'explain-2-255', url: '/2/255' },
  { name: 'explain-2-255-selected', url: '/2/255', prepare: (page) => tapSentence(page, 's1') },
  {
    name: 'explain-2-255-sheet',
    url: '/2/255',
    prepare: async (page) => {
      await tapSentence(page, 's1');
      await page.locator('dialog[open]').waitFor();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'explain-2-255-source',
    url: '/2/255',
    prepare: async (page) => {
      await tapSentence(page, 's1');
      await page.getByRole('button', { name: 'اعرضه في الكتاب' }).first().click();
      await page.waitForTimeout(800);
    },
  },
  {
    name: 'explain-2-255-points',
    url: '/2/255',
    prepare: async (page) => {
      await page.locator('#h-points').evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.waitForTimeout(400);
    },
  },
  { name: 'explain-long', url: `/${long.s}/${long.a}` },
  {
    name: 'explain-long-folds',
    url: `/${long.s}/${long.a}`,
    prepare: async (page) => {
      await page.locator('#h-points').evaluate((el) => el.scrollIntoView({ block: 'start' }));
      await page.locator('.panel details.pt summary').first().click();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'explain-term',
    url: '/2/255',
    prepare: async (page) => {
      await page.locator('.panel button.term').first().click();
      await page.locator('dialog[open]').waitFor();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'page-chosen',
    url: '/2?a=6',
    prepare: async (page) => {
      await page.getByRole('button', { name: 'صفحات المصحف' }).click();
      await page.locator('#m2\\:6\\:2').click();
      await page.waitForTimeout(300);
    },
  },
  {
    name: 'nav-sheet',
    url: '/2',
    prepare: async (page) => {
      await page.locator('.bar .where').click();
      await page.locator('dialog[open]').waitFor();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'player',
    url: '/1',
    prepare: async (page) => {
      const audio = silentWav(60);
      await page.route('https://download.quranicaudio.com/**', (route) => fulfillAudio(route, audio));
      await page.locator('.flow-root .text .w').first().waitFor();
      await page.getByRole('button', { name: 'استمع' }).click();
      await page.waitForTimeout(2500);
    },
  },
  { name: 'explain-1-1', url: '/1/1' },
  {
    name: 'explain-person',
    url: `/${named.s}/${named.a}`,
    prepare: async (page) => {
      await page.locator('.panel .summary .pn', { hasText: named.alias }).first().click();
      await page.locator('dialog[open]').waitFor();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'explain-word',
    url: '/2/255',
    prepare: async (page) => {
      await page.locator('.panel .hw-row button').first().click();
      await page.locator('dialog[open]').waitFor();
      await page.waitForTimeout(400);
    },
  },
  {
    name: 'explain-done',
    url: '/2/255',
    prepare: async (page) => {
      await page.locator('#done').evaluate((el) => el.scrollIntoView({ block: 'center' }));
      await page.waitForTimeout(400);
    },
  },
  { name: 'explain-originals', url: `/2/${unpreparedVerse()}` },
  { name: 'intro-2', url: '/2/intro' },
  { name: 'search', url: `/search?q=${encodeURIComponent(query)}` },
  { name: 'settings', url: '/settings' },
  { name: 'method', url: '/method' },
  { name: 'fihris', url: '/fihris' },
  { name: 'fihris-surah', url: '/fihris?s=2' },
  { name: 'fihris-verse', url: '/fihris?s=2&a=255' },
  { name: 'fihris-device', url: '/fihris?by=device&d=itnab' },
  { name: 'not-found', url: '/2/999' },
];

const browser = await chromium.launch();
for (const [variant, options] of [
  ['phone-light', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, colorScheme: 'light' as const }],
  ['phone-dark', { ...devices['Pixel 7'], viewport: { width: 390, height: 844 }, colorScheme: 'dark' as const }],
  ['tablet-light', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, colorScheme: 'light' as const }],
  ['tablet-dark', { viewport: { width: 820, height: 1180 }, hasTouch: true, isMobile: true, colorScheme: 'dark' as const }],
  ['desktop', { viewport: { width: 1440, height: 900 }, colorScheme: 'light' as const }],
  ['desktop-dark', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' as const }],
] as const) {
  const context = await browser.newContext({ ...options, serviceWorkers: 'block' });
  // the first visit over, so home shows no note (the «كيف يعمل تبيان» screens have shots of their own)
  await context.addInitScript(() => localStorage.setItem('tibyan:welcomed', '1'));
  const page = await context.newPage();
  for (const shot of shots) {
    const dark = [
      'home',
      'flow-baqara',
      'page-view',
      'explain-2-255-selected',
      'explain-2-255-sheet',
      'explain-long-folds',
      'explain-originals',
      'page-chosen',
      'player',
      'fihris',
      'explain-person',
      'explain-done',
    ];
    const wide = [
      'home',
      'flow-baqara',
      'page-view',
      'explain-2-255-source',
      'explain-long-folds',
      'explain-person',
      'player',
      'search',
      'method',
      'fihris-verse',
    ];
    if (variant === 'phone-dark' && !dark.includes(shot.name)) continue;
    if (variant.startsWith('tablet') || variant.startsWith('desktop')) {
      if (!wide.includes(shot.name)) continue;
      if (variant.endsWith('dark') && !dark.includes(shot.name)) continue;
    }
    await page.goto(base + shot.url);
    await shot.prepare?.(page);
    await page.waitForLoadState('networkidle');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `${variant}-${shot.name}.png`) });
    // settings and the reading position persist in localStorage: start each shot afresh
    await page.evaluate(() => {
      localStorage.removeItem('tibyan:settings');
      localStorage.removeItem('tibyan:position');
    });
  }
  await context.close();
}
await browser.close();
console.log(`screenshots in ${out}`);
