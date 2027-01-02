// The way back (lib/nav/back.ts; the owner's rule: going deep, «رجوع» retraces every step). The arrow on a screen's bar
// does what the phone's Back does, named after the screen it returns to, and adds no history entry; a list comes back
// open where it was; a card opened from another card steps back to it. Cases from the build's data, never typed here.
import { expect, test, type Page } from '@playwright/test';
import { CARDS_TAB } from '../../src/lib/content/labels.ts';
import { commonWord } from './helpers.ts';

test.describe.configure({ timeout: 30_000 });

const entries = (page: Page) => page.evaluate(() => history.length);
const scrolled = (page: Page) => page.evaluate(() => Math.round(scrollY));

/** home → «الفهرس» → «قصص وأشخاص وأماكن» → the stories, with the last story open and scrolled into the middle */
async function storyList(page: Page) {
  await page.goto('/');
  await page.locator('a[href="/fihris"]').first().click();
  await page.getByRole('button', { name: CARDS_TAB }).click();
  await page.locator('a.f-row[href="/fihris?by=cards&l=story"]').click();
  const story = page.locator('details.f-group').last();
  await story.locator('summary').click();
  await expect(story).toHaveAttribute('open', '');
  const row = story.locator('a.f-q').first();
  await row.evaluate((el) => scrollTo(0, el.getBoundingClientRect().top + scrollY - innerHeight / 2));
  await page.waitForTimeout(200);
  return { story, row, y: await scrolled(page), url: page.url() };
}

test('from a story, the verse’s «‹ الفهرس» goes back to the story, open where it was, then step by step home', async ({ page }) => {
  const { row, y, url } = await storyList(page);
  const n = await entries(page);
  await row.click();
  await expect(page).toHaveURL(/\/2\/\d+\?l=story&g=\d+/);
  const bar = page.locator('.ex .bar a.back');
  await expect(bar).toHaveText('الفهرس');

  await bar.click();
  await expect(page).toHaveURL(url);
  await expect(page.locator('details.f-group').last()).toHaveAttribute('open', '');
  await expect.poll(() => scrolled(page)).toBe(y);
  expect(await entries(page)).toBe(n + 1);

  // the list's own arrow, then the tab's: each a step back, none a new entry
  await page.locator('a.back').click();
  await expect(page).toHaveURL(/\/fihris\?by=cards$/);
  await expect(page.locator('a.back')).toHaveText('الرئيسية');
  await page.locator('a.back').click();
  await expect(page).toHaveURL(/\/$/);
  expect(await entries(page)).toBe(n + 1);
});

test('the way back holds through a reload, and the phone’s Back brings the story back open', async ({ page }) => {
  const { row, y, url } = await storyList(page);
  await row.click();
  await expect(page).toHaveURL(/\/2\/\d+\?l=story/);
  // the screen records where it was opened from just after it arrives: reload only once it has
  await expect(page.locator('.ex .bar a.back')).toHaveText('الفهرس');
  await page.reload();
  await expect(page.locator('.ex .bar a.back')).toHaveText('الفهرس');
  await page.goBack();
  await expect(page).toHaveURL(url);
  await expect(page.locator('details.f-group').last()).toHaveAttribute('open', '');
  await expect.poll(() => scrolled(page)).toBe(y);
});

test('Back and Forward within the index: each list comes back open where it was', async ({ page }) => {
  const { y, url } = await storyList(page);
  // opening a group rewrites the list's entry (no entry of its own), so Back is the tab
  await page.goBack();
  await expect(page).toHaveURL(/\/fihris\?by=cards$/);
  await page.goForward();
  await expect(page).toHaveURL(url);
  await expect(page.locator('details.f-group').last()).toHaveAttribute('open', '');
  await expect.poll(() => scrolled(page)).toBe(y);
});

test('a verse opened from search goes back to the results, the words still in the box', async ({ page }) => {
  const word = commonWord();
  await page.goto('/search');
  await page.getByRole('searchbox').fill(word);
  await expect(page).toHaveURL(/\/search\?q=/);
  const hit = page.locator('main a[href^="/2/"]').first();
  await hit.click();
  const bar = page.locator('.ex .bar a.back');
  await expect(bar).toHaveText('البحث');
  await bar.click();
  await expect(page).toHaveURL(/\/search\?q=/);
  await expect(page.getByRole('searchbox')).toHaveValue(word);
});

test('a verse opened from outside the app goes to its surah, as before', async ({ page }) => {
  await page.goto('/2/5');
  const bar = page.locator('.ex .bar a.back');
  await expect(bar).toHaveText('البقرة');
  await bar.click();
  await expect(page).toHaveURL(/\/2\?a=5$/);
});

test('a card opened from another card: Escape (and Android Back) steps back to it, then closes the sheet', async ({ page }) => {
  await page.goto('/2/282');
  // «فرض كفاية» sits in a folded lesson: its mark is tapped as the reader would, once shown
  await page.locator('.ex button.term', { hasText: 'فرض كفاية' }).first().dispatchEvent('click');
  const sheet = page.locator('dialog[open]');
  const first = await sheet.locator('h2').textContent();
  await sheet.locator('button.term').first().click();
  await expect(sheet.locator('h2')).not.toHaveText(first!);
  await expect(sheet.getByRole('button', { name: 'رجوع' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet.locator('h2')).toHaveText(first!);
  await page.keyboard.press('Escape');
  await expect(page.locator('dialog[open]')).toHaveCount(0);
  await expect(page).toHaveURL(/\/2\/282$/);
});
