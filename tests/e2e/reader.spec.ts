import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { PageLayout, Surah } from '../../src/lib/quran/types.ts';
import { builtContent, fulfillAudio, highlighted, readerReady, silentWav } from './helpers.ts';

const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);
const layout = (p: number) => JSON.parse(readFileSync(path.join(builtContent, 'quran', `page-${p}.json`), 'utf8')) as PageLayout;

const shown = (p: number) => `الصفحة ${ar(p)} من ٦٠٤`;
/** A finger drawn 160px to the right across the page view, which turns to the next page (UX 12). */
async function swipeRight(page: Page) {
  const box = (await page.locator('.spread').boundingBox())!;
  const y = box.y + box.height / 2;
  const cdp = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x: number) =>
    cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await touch('touchStart', box.x + 60);
  // oxlint-disable-next-line no-await-in-loop -- a finger moves one step after another
  for (const x of [100, 140, 180, 220]) await touch('touchMove', box.x + x);
  await touch('touchEnd', box.x + 220);
}
test('switching views keeps the place, and the page view turns with keys and swipes', async ({ page }) => {
  await page.goto('/2?a=255');
  await readerReady(page);
  await page.getByRole('button', { name: 'صفحات المصحف' }).click();
  const mushaf = page.locator('.mushaf');
  await expect(mushaf.locator('.line')).toHaveCount(15);
  await expect(page.locator('.pager .label')).toHaveText('الصفحة ٤٢ من ٦٠٤');
  await expect(page.locator('#m2\\:255\\:1')).toBeVisible();

  await page.keyboard.press('ArrowLeft'); // the next page is to the left in a right-to-left book
  await expect(page.locator('.pager .label')).toHaveText('الصفحة ٤٣ من ٦٠٤');
  await expect(page).toHaveURL(/\/2\?a=257$/);
  await page.getByRole('button', { name: 'السابقة' }).click();
  await expect(page.locator('.pager .label')).toHaveText('الصفحة ٤٢ من ٦٠٤');
  await expect(page).toHaveURL(/\/2\?a=253$/);
  // a swipe to the right draws in the next page, as a printed right-to-left page turns (UX 12)
  await swipeRight(page);
  await expect(page.locator('.pager .label')).toHaveText('الصفحة ٤٣ من ٦٠٤');
  await expect(page).toHaveURL(/\/2\?a=257$/);

  // the choice is remembered
  await page.reload();
  await expect(page.locator('.mushaf .line')).toHaveCount(15);
  await page.getByRole('button', { name: 'آيةً بعد آية' }).click();
  await readerReady(page);
  await expect(page.locator('#f2\\:257\\:1')).toBeInViewport();
});

test('the mushaf view links to the surah’s introduction, and a page turned from its foot starts at its top', async ({ page }) => {
  await page.goto('/2?a=255');
  await readerReady(page);
  await page.getByRole('button', { name: 'صفحات المصحف' }).click();
  await expect(page.locator('.mushaf .line')).toHaveCount(15);
  await expect(page.getByRole('link', { name: 'عن سورة البقرة' })).toBeVisible();
  // the pager is under the page: turned from there, the next page is shown from its first line, under the bar
  await page.getByRole('button', { name: 'التالية' }).click();
  await expect(page.locator('.pager .label')).toHaveText('الصفحة ٤٣ من ٦٠٤');
  await expect.poll(() => page.locator('.spread').evaluate((e) => Math.round(e.getBoundingClientRect().top))).toBeGreaterThanOrEqual(56);
  await expect(page.locator('.mushaf .line').first()).toBeInViewport();
  await page.getByRole('link', { name: 'عن سورة البقرة' }).click();
  await expect(page).toHaveURL(/\/2\/intro$/);
});

test.describe('on a laptop', () => {
  // a mouse and a wide screen: the phone project's device without touch
  test.use({ viewport: { width: 1280, height: 800 }, isMobile: false, hasTouch: false });

  test('the mushaf shows two facing pages, or one larger page by choice, remembered', async ({ page }) => {
    await page.goto('/2?a=255');
    await readerReady(page);
    await page.getByRole('button', { name: 'صفحات المصحف' }).click();
    await expect(page.locator('.mushaf')).toHaveCount(2);
    const two = await page
      .locator('.mushaf')
      .first()
      .evaluate((e) => e.getBoundingClientRect().width);
    await page.getByRole('button', { name: 'اعرض صفحة واحدة بخط أكبر' }).click();
    await expect(page.locator('.mushaf')).toHaveCount(1);
    expect(await page.locator('.mushaf').evaluate((e) => e.getBoundingClientRect().width)).toBeGreaterThan(two * 1.4);
    await page.reload();
    await expect(page.locator('.mushaf .line')).toHaveCount(15);
    await expect(page.locator('.mushaf')).toHaveCount(1);
    await page.getByRole('button', { name: 'اعرض صفحتين متقابلتين' }).click();
    await expect(page.locator('.mushaf')).toHaveCount(2);
  });

  test('the play button keeps its filled circle under the mouse', async ({ page }) => {
    await page.route('https://download.quranicaudio.com/**', (route) => fulfillAudio(route, silentWav(50)));
    await page.goto('/1');
    await readerReady(page);
    await page.getByRole('button', { name: 'استمع' }).click();
    const play = page.getByRole('region', { name: 'التلاوة' }).locator('.play');
    await play.hover();
    // the circle is in the ink and the icon in the paper colour: a light wash under the light icon hid it (1.1:1)
    await expect.poll(() => play.evaluate((b) => getComputedStyle(b.querySelector('.pc-i')!).backgroundColor === getComputedStyle(b).color)).toBe(true);
  });
});

test('two quick swipes turn two pages: a swipe while the last turn is still fading in is not lost', async ({ page }) => {
  // the turn once played a view transition, and while one plays the browser cancels every touch on the page
  await page.addInitScript(() => localStorage.setItem('tibyan:settings', JSON.stringify({ view: 'page' })));
  await page.goto('/2?a=255');
  await expect(page.locator('.pager .label')).toHaveText(shown(42));
  await expect(page.locator('#m2\\:255\\:1')).toBeVisible();
  await swipeRight(page);
  await expect(page.locator('.pager .label')).toHaveText(shown(43));
  await swipeRight(page);
  await expect(page.locator('.pager .label')).toHaveText(shown(44));
});

test('a verse opens on its page, and each page draws every word on it', async ({ page }) => {
  // in the last juz' the layout drawn (QCF V4, 1441H) carries the end of a surah over to the next page more often
  // than the older layout whose page numbers QUL and Quran.com give per verse: the page view once used those, and
  // opened such a verse on the wrong page and left it out of its own. Surah 80's last verse is one.
  const s = 80;
  const verses = (JSON.parse(readFileSync(path.join(builtContent, 'quran', `surah-${s}.json`), 'utf8')) as Surah).verses;
  const last = verses.at(-1)!;
  // the page view already chosen (the last verse of a short surah cannot reach the top of the flowing view)
  await page.addInitScript(() => localStorage.setItem('tibyan:settings', JSON.stringify({ view: 'page' })));
  await page.goto(`/${s}?a=${last.a}`);
  await expect(page.locator('.pager .label')).toHaveText(shown(last.words[0]!.page));
  await expect(page.locator(`#m${s}\\:${last.a}\\:1`)).toBeVisible();
  for (let p = last.words[0]!.page; p < last.words[0]!.page + 12; p++) {
    // oxlint-disable-next-line no-await-in-loop -- the pages are turned one after another
    await expect(page.locator('.pager .label')).toHaveText(shown(p));
    // oxlint-disable-next-line no-await-in-loop -- the pages are turned one after another
    await expect(page.locator('.mushaf [data-w]')).toHaveCount(layout(p).lines.reduce((n, l) => n + l.words.length, 0));
    // oxlint-disable-next-line no-await-in-loop -- the pages are turned one after another
    await page.keyboard.press('ArrowLeft');
  }
});

test('the opening pages are centred, with the surah banner drawn by the app', async ({ page }) => {
  await page.goto('/1');
  await readerReady(page);
  await page.getByRole('button', { name: 'صفحات المصحف' }).click();
  await expect(page.locator('.mushaf.opening .line')).toHaveCount(8);
  await expect(page.locator('.mushaf .banner')).toHaveCount(1);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('.mushaf .banner')).toHaveCount(1);
  await expect(page.locator('.mushaf .basmala')).toHaveCount(1);
});

test('navigation by juz and page', async ({ page }) => {
  await page.goto('/1');
  await readerReady(page);
  await page.locator('.bar .where').click();
  const dialog = page.getByRole('dialog', { name: 'انتقل إلى' });
  await dialog.getByRole('tab', { name: 'الأجزاء' }).click();
  await dialog.getByRole('button', { name: 'الجزء ٣', exact: true }).click();
  await expect(page).toHaveURL(/\/2\?a=253$/);
  await expect(page.locator('#f2\\:253\\:1')).toBeInViewport();
});

test('recitation highlights the word being recited and follows it', async ({ page }) => {
  await page.route('https://download.quranicaudio.com/**', (route) => fulfillAudio(route, silentWav(50)));
  await page.goto('/1');
  await readerReady(page);
  await page.getByRole('button', { name: 'استمع' }).click();
  const bar = page.getByRole('region', { name: 'التلاوة' });
  await expect(bar).toBeVisible();
  await expect(bar).toContainText('العفاسي');
  await expect.poll(() => highlighted(page, 'recite'), { timeout: 10_000 }).toEqual([expect.stringMatching(/^1:1:\d$/)]);

  // speed and reciter
  await bar.getByRole('button', { name: /^السرعة/ }).click();
  await expect(bar.getByRole('button', { name: /^السرعة/ })).toContainText('١٫٢٥×');
  await bar.getByRole('button', { name: 'الآية التالية' }).click();
  await expect.poll(() => highlighted(page, 'recite')).toEqual([expect.stringMatching(/^1:2:\d$/)]);

  // the recitation keeps going across navigation (the player is a module singleton, not part of a page)
  await page.locator('a.v[data-v="1:2"]').click();
  await expect(page).toHaveURL(/\/1\/2$/);
  await page.goBack();
  await expect(bar).toBeVisible();
  await expect(bar.getByRole('button', { name: 'إيقاف مؤقت' })).toBeVisible();
  await expect.poll(() => highlighted(page, 'recite'), { timeout: 10_000 }).toEqual([expect.stringMatching(/^1:[3-7]:\d+$/)]);
  await bar.getByRole('button', { name: 'إيقاف مؤقت' }).click();
  await expect(bar.getByRole('button', { name: 'تشغيل' })).toBeVisible();
  const paused = await highlighted(page, 'recite');
  await page.waitForTimeout(1500);
  expect(await highlighted(page, 'recite')).toEqual(paused);
});

test('each verse is one link to its explanation, named by its words; the verse you come back from is shaded', async ({ page }) => {
  await page.goto('/2');
  await readerReady(page);
  // the one-time hint says where the hard words are explained
  await expect(page.locator('.r-hint')).toContainText('الكلمات الصعبة تُشرح في صفحة الآية');
  const verse = page.locator('a.v[data-v="2:2"]');
  await expect(verse).toHaveAttribute('href', '/2/2');
  // its words are its name (the Quran read exactly), what it does follows
  const name = await verse.evaluate((el) => el.textContent!.replace(/\s+/g, ' ').trim());
  expect(name).toMatch(/، اعرض الشرح$/);
  // (the hidden hint is its own box, so the name may have a space before it)
  const words = name.replace(/، اعرض الشرح$/, '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  await expect(verse).toHaveAccessibleName(new RegExp(`^${words} ?، اعرض الشرح$`));
  // a tap on any word of it
  await page.locator('#f2\\:2\\:3').click();
  await expect(page).toHaveURL(/\/2\/2$/);
  await expect(page.locator('.panel .summary')).toBeVisible();
  // the shade lasts 1.9 s: recorded as it is put on, so a slow machine cannot miss it
  await page.evaluate(() => {
    const w = window as unknown as { shaded?: boolean };
    w.shaded = false;
    new MutationObserver((changes) => {
      for (const c of changes) if ((c.target as Element).matches('a.v[data-v="2:2"].shade')) w.shaded = true;
    }).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] });
  });
  await page.goBack();
  await expect.poll(() => page.evaluate(() => (window as unknown as { shaded?: boolean }).shaded)).toBe(true);
  await expect(page.locator('.r-hint')).toHaveCount(0);
  await page.reload();
  await readerReady(page);
  await expect(page.locator('.r-hint')).toHaveCount(0);
});

test('on a mushaf page a tap anywhere on a line chooses its verse, with a bar to its explanation and recitation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('tibyan:settings', JSON.stringify({ view: 'page' })));
  await page.goto('/2?a=6');
  const mushaf = page.locator('.mushaf');
  await expect(mushaf.locator('.line')).toHaveCount(15);
  // the glyphs are for the eye; the page's words are there in Unicode for screen readers
  await expect(page.locator('.sheet .sr-only[lang="ar"] p').first()).not.toBeEmpty();
  await page.locator('#m2\\:6\\:2').click();
  const bar = page.getByRole('group', { name: 'الآية المختارة' });
  await expect(bar).toContainText('البقرة ٦');
  // every word of the verse is washed, and only those
  const on = await mushaf.locator('.on').evaluateAll((els) => [...new Set(els.map((el) => (el as HTMLElement).dataset.w!.split(':').slice(0, 2).join(':')))]);
  expect(on).toEqual(['2:6']);
  // each line is at least 44 px tall: the line is the target
  const h = await mushaf
    .locator('.line')
    .first()
    .evaluate((el) => el.getBoundingClientRect().height);
  expect(h).toBeGreaterThanOrEqual(43.5);
  await page.keyboard.press('Escape');
  await expect(bar).toBeHidden();
  await page.locator('#m2\\:6\\:2').click();
  await bar.getByRole('link', { name: 'اعرض الشرح' }).click();
  await expect(page).toHaveURL(/\/2\/6$/);
});
