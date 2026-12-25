// Performance budgets (docs/spec.md «Quality bar», ADR 0021) on a throttled mid-range
// phone: Lighthouse's mobile profile, 4× CPU slowdown, 150 ms round trip, 1.6 Mbps down. Chromium only (CDP).
//
// - First visit (no service worker, empty cache): first-load JS ≤ 60 KB gzip and CSS ≤ 20 KB gzip, counted as
//   what the page fetched before its main content was on screen (what is fetched later, when idle, is not
//   first-load); CLS ≤ 0.02; LCP is printed, and must be ≤ 2.5 s where the page needs no Quran font.
// - Repeat visit (the installed app: service worker and precache): LCP ≤ 1.8 s, CLS ≤ 0.02.
// - Interactions: the worst tap → next paint ≤ 100 ms; recitation highlighting: no long animation frames.
//   Measured without a Playwright trace, which runs in the page and would be counted as the app's work.
// The numbers are printed ("[budget] …") for the report.
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fulfillAudio, longVerse, silentWav } from './helpers.ts';

test.skip(({ browserName }) => browserName !== 'chromium', 'CDP throttling is Chromium-only');
// One retry: on a busy machine a single frame can stall for reasons that are not the app's (no script, no
// rendering in it); a real regression fails twice, and a retried pass is reported as flaky, not hidden.
test.describe.configure({ timeout: 180_000, retries: 1 });
// No Playwright trace here: its screencast and DOM snapshots run in the page and would be measured as the app's
// own long frames (they were: 8–13 frames of 50–500 ms during recitation, none without the trace).
test.use({ trace: 'off' });

const buildDir = path.resolve(import.meta.dirname, '..', '..', 'build-test');
const phone = { viewport: { width: 412, height: 823 }, deviceScaleFactor: 2.625, isMobile: true, hasTouch: true };

async function throttle(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', {
    offline: false,
    latency: 150,
    downloadThroughput: (1.6 * 1024 * 1024) / 8,
    uploadThroughput: (750 * 1024) / 8,
  });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
}

/** loaf: every long animation frame's duration; why: for those over 50 ms, what took the time (for the report) */
type Perf = {
  lcp: number;
  cls: number;
  events: { name: string; duration: number }[];
  loaf: number[];
  loafStart: number[];
  why: { start: number; text: string }[];
};

/** A phone context that collects LCP, CLS, interaction durations and long animation frames into window.tibyanPerf. */
async function phoneContext(browser: Browser, serviceWorkers: 'allow' | 'block'): Promise<BrowserContext> {
  const context = await browser.newContext({ ...phone, serviceWorkers });
  // the first visit over, so home shows no note
  await context.addInitScript(() => localStorage.setItem('tibyan:welcomed', '1'));
  // the first frame in which each page's main content is present
  await context.addInitScript(
    (selectors: string[]) => {
      const ready: Record<string, number> = {};
      (window as unknown as { tibyanReady: Record<string, number> }).tibyanReady = ready;
      const poll = () => {
        for (const sel of selectors) if (!(sel in ready) && document.querySelector(sel)) ready[sel] = performance.now();
        if (Object.keys(ready).length < selectors.length && performance.now() < 15_000) requestAnimationFrame(poll);
      };
      requestAnimationFrame(poll);
    },
    pages.map((x) => x.ready),
  );
  await context.addInitScript(() => {
    const perf: Perf = { lcp: 0, cls: 0, events: [], loaf: [], loafStart: [], why: [] };
    (window as unknown as { tibyanPerf: Perf }).tibyanPerf = perf;
    // runs in the page (serialised by addInitScript), so it cannot live in the module scope
    // oxlint-disable-next-line consistent-function-scoping
    const watch = (type: string, each: (e: PerformanceEntry) => void, extra = {}) =>
      new PerformanceObserver((l) => l.getEntries().forEach(each)).observe({ type, buffered: true, ...extra });
    watch('largest-contentful-paint', (e) => (perf.lcp = e.startTime));
    watch('layout-shift', (e) => {
      const s = e as PerformanceEntry & { value: number; hadRecentInput: boolean };
      if (!s.hadRecentInput) perf.cls += s.value;
    });
    watch('event', (e) => perf.events.push({ name: e.name, duration: e.duration }), { durationThreshold: 16 });
    watch('long-animation-frame', (e) => {
      perf.loaf.push(e.duration);
      perf.loafStart.push(e.startTime);
      if (e.duration <= 50) return;
      const f = e as PerformanceEntry & {
        renderStart: number;
        styleAndLayoutStart: number;
        scripts: { invoker: string; sourceURL: string; duration: number }[];
      };
      const render = f.renderStart ? e.startTime + e.duration - f.renderStart : 0;
      const scripts = f.scripts.map((x) => `${x.invoker} ${x.sourceURL.split('/').pop()} ${Math.round(x.duration)}ms`).join(', ');
      perf.why.push({ start: e.startTime, text: `${Math.round(e.duration)}ms: render ${Math.round(render)}ms${scripts ? `; ${scripts}` : ''}` });
    });
  });
  return context;
}
const perf = (page: Page) => page.evaluate(() => (window as unknown as { tibyanPerf: Perf }).tibyanPerf);

/** gzip bytes of the JS and CSS fetched before `until` (ms since navigation), read from the build. */
async function firstLoad(page: Page, until: number) {
  const urls = await page.evaluate(
    (t) =>
      performance
        .getEntriesByType('resource')
        .filter((e) => e.startTime <= t)
        .map((e) => new URL(e.name).pathname),
    until,
  );
  let js = 0;
  let css = 0;
  for (const u of new Set(urls)) {
    if (!/\.(js|css)$/.test(u) || u === '/service-worker.js') continue;
    const size = gzipSync(readFileSync(path.join(buildDir, u)), { level: 9 }).length;
    if (u.endsWith('.js')) js += size;
    else css += size;
  }
  return { js, css };
}
const kb = (n: number) => (n / 1024).toFixed(1);

const long = longVerse();
const pages = [
  { name: 'home', url: '/', ready: '.list .srow', quranFont: false },
  { name: 'reader (al-Baqara)', url: '/2', ready: '.flow-root .text .w', quranFont: true },
  { name: 'explanation (2:255)', url: '/2/255', ready: '.panel .verse', quranFont: true },
  // a long verse, folded to its questions (D68): its layout must hold as the folded sections arrive
  { name: `long explanation (${long.s}:${long.a})`, url: `/${long.s}/${long.a}`, ready: '.panel .verse', quranFont: true },
  { name: 'index', url: '/fihris', ready: '.fihris .f-row', quranFont: false },
];

for (const p of pages) {
  test(`budget: ${p.name}`, async ({ browser }) => {
    // first visit
    const cold = await phoneContext(browser, 'block');
    let page = await cold.newPage();
    await throttle(page);
    await page.goto(p.url);
    await page.locator(p.ready).first().waitFor();
    // when the main content first appeared, timed in the page (polled every frame), not when the test noticed
    const readyAt = await page.evaluate((sel) => {
      const seen = (window as unknown as { tibyanReady?: Record<string, number> }).tibyanReady?.[sel];
      return seen ?? performance.now();
    }, p.ready);
    await page.waitForTimeout(1000);
    const first = await perf(page);
    const bytes = await firstLoad(page, readyAt);
    await cold.close();

    // repeat visit, as the installed app: service worker active, precache filled
    const warm = await phoneContext(browser, 'allow');
    page = await warm.newPage();
    await page.goto(p.url);
    await page.evaluate(() => navigator.serviceWorker.ready);
    await page.waitForLoadState('networkidle');
    await page.close();
    page = await warm.newPage();
    await throttle(page);
    await page.goto(p.url);
    await page.locator(p.ready).first().waitFor();
    await page.waitForTimeout(1000);
    const repeat = await perf(page);
    await warm.close();

    console.log(
      `[budget] ${p.name}: LCP first visit ${Math.round(first.lcp)} ms, repeat ${Math.round(repeat.lcp)} ms; ` +
        `CLS ${first.cls.toFixed(3)} / ${repeat.cls.toFixed(3)}; first-load JS ${kb(bytes.js)} KB gz, CSS ${kb(bytes.css)} KB gz`,
    );
    expect.soft(bytes.js, 'first-load JS (gzip)').toBeLessThanOrEqual(60 * 1024);
    expect.soft(bytes.css, 'first-load CSS (gzip)').toBeLessThanOrEqual(20 * 1024);
    expect.soft(first.cls, 'CLS, first visit').toBeLessThanOrEqual(0.02);
    expect.soft(repeat.cls, 'CLS, repeat visit').toBeLessThanOrEqual(0.02);
    expect.soft(repeat.lcp, 'LCP, repeat visit').toBeLessThanOrEqual(1800);
    if (!p.quranFont) expect.soft(first.lcp, 'LCP, first visit').toBeLessThanOrEqual(2500);
  });
}

test('budget: taps answer within 100 ms; recitation highlighting has no long frames', async ({ browser }) => {
  const context = await phoneContext(browser, 'block');
  const page = await context.newPage();
  const audio = silentWav(400);
  await page.route('https://download.quranicaudio.com/**', (route) => fulfillAudio(route, audio));
  await page.goto('/2');
  await page.locator('.flow-root .text .w').first().waitFor();
  await page.waitForLoadState('networkidle');
  await page.waitForTimeout(1500); // the idle-time prefetch is done: measure taps, not downloads
  await throttle(page);

  // taps: a verse (opens the explanation), Back, the page view and back. CSS selectors only: role queries walk
  // the whole surah's DOM in the page and would show up as long frames themselves.
  await page.locator('.text a.v').nth(4).tap();
  await page.locator('.panel .verse').waitFor();
  await page.goBack();
  await expect(page.locator('.panel')).toHaveCount(0);
  await page.locator('.view-switch button:nth-child(2)').tap();
  await page.locator('.mushaf .line').first().waitFor();
  await page.locator('.view-switch button:nth-child(1)').tap();
  await page.locator('.flow-root .text .w').first().waitFor();
  await page.waitForTimeout(500);

  // recitation: the Listen tap (a tap like the others), then 6 s of word highlighting while the view follows it,
  // counted from the first highlighted word
  await page.locator('.bar button.tool').tap();
  await page.waitForFunction(() => (CSS.highlights.get('recite')?.size ?? 0) > 0);
  const from = await page.evaluate(() => performance.now());
  await page.waitForTimeout(6000);
  const after = await perf(page);
  const taps = after.events.filter((e) => ['pointerup', 'click', 'keydown'].includes(e.name));
  // frames that began once highlighting had (entries arrive late, so they are told apart by start time)
  const loaf = after.loaf.filter((_, i) => after.loafStart[i]! >= from);
  const why = after.why.filter((w) => w.start >= from).map((w) => w.text);
  const worst = Math.max(0, ...taps.map((e) => e.duration));
  console.log(
    `[budget] taps: worst ${Math.round(worst)} ms (${taps.map((e) => `${e.name} ${Math.round(e.duration)}`).join(', ')}); ` +
      `long frames during recitation: ${loaf.filter((d) => d > 50).length} (longest ${Math.round(Math.max(0, ...loaf))} ms)` +
      why.map((w) => `\n  ${w}`).join(''),
  );
  expect.soft(worst, 'worst tap → next paint').toBeLessThanOrEqual(100);
  expect
    .soft(
      loaf.filter((d) => d > 50),
      'long animation frames during recitation',
    )
    .toHaveLength(0);
  await context.close();
});
