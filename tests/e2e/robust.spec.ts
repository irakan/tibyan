/* oxlint-disable no-await-in-loop -- pages are visited one after another */
// Regressions for the app red-team findings: storage that refuses writes, hosts that
// answer data requests with HTML or a sign-in redirect, broken or hostile content, imports with impossible
// records, security headers, focus, error pages, and new versions.
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { builtContent, readerReady, unpreparedVerse } from './helpers.ts';

const meta = JSON.parse(readFileSync(path.join(builtContent, 'quran', 'meta.json'), 'utf8')) as { surahs: { s: number; name: string }[] };
const surahName = (s: number) => meta.surahs.find((x) => x.s === s)!.name;

/** Installs the service worker and waits until it controls the page. */
async function controlled(page: Page): Promise<void> {
  await page.goto('/');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
}

async function fillQuota(context: BrowserContext, page: Page): Promise<void> {
  const cdp = await context.newCDPSession(page);
  await cdp.send('Storage.overrideQuotaForOrigin', { origin: new URL(page.url()).origin, quotaSize: 1 });
}

test.describe('storage that refuses writes', () => {
  test.use({ serviceWorkers: 'block' });

  test('«فهمتُها» and the bookmark show as saved only when they were saved, and say why not', async ({ page, context }) => {
    await page.goto('/1/1');
    await fillQuota(context, page);
    const understood = page.locator('#done .understood');
    await understood.click();
    await expect(page.locator('.panel [role="status"]')).toContainText('مساحة التخزين');
    await expect(page.locator('.panel .toast')).toContainText('مساحة التخزين');
    await expect(understood).toHaveAttribute('aria-pressed', 'false');
    await page.getByRole('button', { name: 'أضف الآية إلى المفضّلة' }).click();
    await expect(page.getByRole('button', { name: 'أضف الآية إلى المفضّلة' })).toHaveAttribute('aria-pressed', 'false');
    await page.reload();
    await expect(page.locator('#done .understood')).toHaveAttribute('aria-pressed', 'false');
  });
});

test('the settings screen says whether the app is saved for offline use, and why not', async ({ page, context }) => {
  await page.goto('/settings');
  const offline = page.locator('section', { hasText: 'القراءة دون اتصال' }).getByRole('status');
  await expect(offline).toContainText('يعمل دون اتصال', { timeout: 20_000 });

  // a device out of space: the worker cannot install
  const fresh = await context.browser()!.newContext();
  const p2 = await fresh.newPage();
  await p2.goto('/settings');
  await fillQuota(fresh, p2);
  await p2.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.unregister());
  await p2.evaluate(() => caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))));
  await p2.reload();
  const status = p2.locator('section', { hasText: 'القراءة دون اتصال' }).getByRole('status');
  await expect(status).toContainText('لم يُحفظ', { timeout: 20_000 });
  await expect(status).toContainText('ممتلئة');
  await expect(p2.getByRole('button', { name: 'جرّب مرة أخرى' })).toBeVisible();
  await fresh.close();
});

test('a host that answers data requests with its HTML page never poisons the cache', async ({ page, context }) => {
  await controlled(page);
  const a = unpreparedVerse();
  const html = '<!doctype html><html><body>app</body></html>';
  await context.route(`**/content/{verses,sources,hardwords}/**`, (r) => r.fulfill({ status: 200, contentType: 'text/html', body: html }));
  await page.goto(`/2/${a}`);
  await expect(page.locator('.panel')).toContainText('لم يُعدّ الشرح بعد');
  await context.unrouteAll();
  const cached = await page.evaluate(async () => {
    const out: string[] = [];
    for (const name of await caches.keys()) for (const req of await (await caches.open(name)).keys()) if (req.url.includes('/content/')) out.push(req.url);
    return out;
  });
  expect(cached.filter((u) => /\/content\/(verses|sources|hardwords)\//.test(u))).toEqual([]);
  // with the host fixed, the same verse shows its scholars' texts
  await page.goto(`/2/${a}`);
  await expect(page.locator('.panel details.orig-book').first()).toBeVisible();
});

test('the stored copies carry the same hashes as the build manifest', async ({ page }) => {
  await controlled(page);
  await page.goto('/1');
  await readerReady(page);
  const list = JSON.parse(readFileSync(path.join(builtContent, 'manifest', 'quran.json'), 'utf8')) as Record<string, string>;
  const stored = await page.evaluate(async () => (await (await caches.open('data-v2')).match('/content/quran/surah-1.json'))?.headers.get('x-tibyan-hash'));
  expect(stored).toBe(list['/content/quran/surah-1.json']);
});

test('a connection that hangs still opens a cached page after a few seconds', async ({ page, context }) => {
  await controlled(page);
  await page.goto('/1/1');
  await expect(page.locator('.panel .verse')).toBeVisible();
  await context.route(/\/1\/2$/, async (r) => {
    await new Promise((resolve) => setTimeout(resolve, 15_000));
    await r.continue().catch(() => {});
  });
  const start = Date.now();
  await page.goto('/1/2', { waitUntil: 'commit', timeout: 10_000 });
  await expect(page.locator('.panel .verse')).toBeVisible({ timeout: 8000 });
  expect(Date.now() - start).toBeLessThan(8000);
});

test.describe('an expired sign-in at the host', () => {
  test('navigations reach the sign-in page instead of the cached app', async ({ page, context }) => {
    await controlled(page);
    await page.goto('/1/1');
    await context.route('http://signin.invalid/**', (r) => r.fulfill({ status: 200, contentType: 'text/html', body: '<title>sign in</title>' }));
    await context.route(/localhost:\d+\/(?!.*signin)/, (r) => r.fulfill({ status: 302, headers: { location: 'http://signin.invalid/login' } }));
    await page.goto('/1/2');
    await expect(page).toHaveURL(/signin\.invalid/);
  });

  test.describe('data requests', () => {
    test.use({ serviceWorkers: 'block' });
    test('say to sign in again, not «offline»', async ({ page, context }) => {
      await page.goto('/1');
      await readerReady(page);
      await context.route('**/content/{verses,sources}/**', (r) => r.fulfill({ status: 302, headers: { location: 'http://signin.invalid/login' } }));
      await page.goto('/1/3');
      await expect(page.getByRole('alert')).toContainText('انتهت جلسة الدخول');
      await expect(page.getByRole('button', { name: 'أعد التحميل' })).toBeVisible();
    });
  });
});

test.describe('broken or hostile content', () => {
  test.use({ serviceWorkers: 'block' });
  const own = JSON.parse(readFileSync(path.join(builtContent, 'verses', '1', '1.json'), 'utf8')) as {
    connections: { verses: { key: string }[] };
    summary: unknown[];
  };

  test('a duplicate link renders; a truncated or malformed file falls back to the original texts', async ({ page }) => {
    const twice = structuredClone(own);
    twice.connections.verses = [...twice.connections.verses, ...twice.connections.verses];
    await page.route('**/content/verses/1/1.json', (r) => r.fulfill({ json: twice }));
    await page.goto('/1/1');
    await expect(page.locator('.panel .summary')).toBeVisible();

    for (const body of [JSON.stringify(own).slice(0, 300), JSON.stringify({ ...own, summary: 'x', points: 7 }), '{}']) {
      await page.unrouteAll();
      await page.route('**/content/verses/1/1.json', (r) => r.fulfill({ status: 200, contentType: 'application/json', body }));
      await page.goto('/1');
      await page.goto('/1/1');
      await expect(page.locator('.panel')).toContainText('لم يُعدّ الشرح بعد');
    }
  });

  test('a page that does not exist, or a crash, shows an Arabic page with a way home', async ({ page }) => {
    for (const url of ['/115/1', '/2/abc', '/nonexistent']) {
      await page.goto(url);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText('هذه الصفحة غير موجودة');
      await expect(page.getByRole('link', { name: 'الرئيسية' })).toBeVisible();
      expect(await page.title()).toContain('غير موجودة');
    }
  });
});

test.describe('imports', () => {
  test.use({ serviceWorkers: 'block' });
  test('a backup with impossible records imports the good ones and the home screen stays up', async ({ page }) => {
    await page.goto('/settings');
    const file = {
      app: 'tibyan',
      schemaVersion: 1,
      exportedAt: 'x',
      done: [{ key: '1:1', updatedAt: 5 }, { key: '1:8', updatedAt: 5 }, ...Array.from({ length: 50 }, (_, i) => ({ key: `200:${i + 1}`, updatedAt: 1 }))],
      bookmarks: [{ key: '200:1', updatedAt: 1 }],
      position: { s: 999, a: 1, view: 'flow', at: 9e15 },
      settings: { speed: 100, scale: 0 },
    };
    await page.locator('input[type="file"]').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(file)) });
    await expect(page.locator('.message')).toContainText('وتُرك من الملف ما لا يُقرأ');
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.locator('.continue .label')).toHaveText('ابدأ القراءة');
    await expect(page.locator('.whole')).toContainText('تقدّمك: ١ من ٢٩٣ آية مشروحة');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--r').trim())).toBe('1');
  });
});

test('security headers and a policy that the app itself never trips', async ({ page, request }) => {
  const res = await request.get('/');
  const h = res.headers();
  expect(h['content-security-policy']).toContain("frame-ancestors 'none'");
  expect(h['x-content-type-options']).toBe('nosniff');
  expect(h['referrer-policy']).toBe('no-referrer');
  expect(h['permissions-policy']).toContain('camera=()');
  expect(await res.text()).toContain('http-equiv="content-security-policy"');

  await page.addInitScript(() => {
    (window as unknown as { violations: string[] }).violations = [];
    addEventListener('securitypolicyviolation', (e) =>
      (window as unknown as { violations: string[] }).violations.push(`${e.violatedDirective} ${e.blockedURI}`),
    );
  });
  for (const url of ['/', '/1', '/2/255', '/2/intro', `/2/${unpreparedVerse()}`, '/search?q=2:255', '/settings', '/method']) {
    await page.goto(url);
    await page.waitForLoadState('networkidle');
    expect(await page.evaluate(() => (window as unknown as { violations: string[] }).violations), url).toEqual([]);
  }
});

test('every page refers to the app files by absolute path (a host fallback page still boots)', () => {
  const root = path.dirname(builtContent);
  const pages = readdirSync(root, { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.html'));
  expect(pages.length).toBeGreaterThan(3);
  for (const f of pages) expect(readFileSync(path.join(root, f), 'utf8'), f).not.toMatch(/(src|href)="\.\.?\/|import\("\.\.?\//);
});

test.describe('on a phone', () => {
  test.use({ serviceWorkers: 'block' });
  test('closing an explanation returns focus to its verse; the reader has a title', async ({ page }) => {
    await page.goto('/2');
    await readerReady(page);
    expect(await page.title()).toContain(surahName(2));
    const marker = page.locator('.text a.v').first();
    await marker.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('.panel .verse')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator('.panel')).toHaveCount(0);
    await expect(marker).toBeFocused();
  });
});

test.describe('a new version', () => {
  test.use({ serviceWorkers: 'block' });
  test('shows a quiet prompt, and the next navigation loads it', async ({ page }) => {
    await page.goto('/settings');
    await page.route('**/_app/version.json', (r) => r.fulfill({ json: { version: 'next' } }));
    await page.evaluate(() => dispatchEvent(new Event('focus')));
    await expect(page.getByRole('status').filter({ hasText: 'تحديث متاح' })).toBeVisible();
    await page.evaluate(() => ((window as unknown as { before: boolean }).before = true));
    await page.getByRole('link', { name: /كيف كُتب الشرح/ }).click();
    await expect(page).toHaveURL(/\/method$/);
    await expect.poll(() => page.evaluate(() => (window as unknown as { before?: boolean }).before ?? false)).toBe(false);
  });
});
