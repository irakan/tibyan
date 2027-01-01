// The knowledge layer (D85): the reason tag from al-Muharrar's verdict;
// the lists in «الفهرس» and the bar that walks one from a verse; the who/what lines; what the Quran leaves unnamed
// and what comes from the books of the Jews and Christians, each with the card that says how such things are taken;
// the cards of a group of people, a place and a story; another verse's comparison of this one. Verses with who
// lines and the story card are fixtures (tests/fixtures/build.ts); the rest is the real content, read from the build.
/* oxlint-disable no-await-in-loop -- one case after another, on purpose */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { explainers } from '../../src/lib/content/explainers.ts';
import { CARDS_TAB, IN_LISTS, ISR_TAG, LIST_NEXT, LIST_PREV, LISTS_TAB, REASON_TAG, UNNAMED_FOLD, UNNAMED_TAG } from '../../src/lib/content/labels.ts';
import { builtContent, idSel } from './helpers.ts';

test.describe.configure({ timeout: 30_000 });

const xTitle = (id: string) => explainers.find((x) => x.id === id)!.title;
const verseLists = (s: number, a: number) =>
  JSON.parse(readFileSync(path.join(builtContent, 'fihris', 'verse-lists', `${s}-${a}.json`), 'utf8')) as {
    lists: { id: string; group: number; i: number; n: number; prev?: string; next?: string }[];
    back?: { from: string; point: string }[];
  };

/** the verse page with its later part drawn (the glance line comes with it) */
async function verse(page: Page, s: number, a: number, query = ''): Promise<void> {
  await page.goto(`/${s}/${a}${query}`);
  await page.locator('.panel .glance').waitFor();
}

/** a point opened (a long verse shows its questions folded) */
async function openPoint(page: Page, id: string) {
  const pt = page.locator(`.panel ${idSel(id)}`);
  // a closed point has no «open» attribute; an open one has it empty
  if ((await pt.evaluate((el) => el.tagName)) === 'DETAILS' && (await pt.getAttribute('open')) === null) await pt.locator(':scope > summary').click();
  return pt;
}

test.describe('C1: the reason tag follows al-Muharrar’s verdict', () => {
  test('2:158 (established) carries «سبب نزول الآية» in the glance line, not again under its question', async ({ page }) => {
    await verse(page, 2, 158);
    await expect(page.locator('.panel .glance a.jump', { hasText: REASON_TAG })).toHaveCount(1);
    // on its point the heading says it («ما الحادثة التي نزلت الآية بسببها؟»): no tag repeats it
    await expect(page.locator('.panel #p0 .tag')).toHaveCount(0);
  });
  test('2:115 (not established) carries no tag at all', async ({ page }) => {
    await verse(page, 2, 115);
    await expect(page.locator('.panel .glance')).not.toContainText(REASON_TAG);
    await expect(page.locator('.panel #p0 .tag')).toHaveCount(0);
  });
});

test.describe('C4: the lists in «الفهرس», and the bar that walks one', () => {
  test('«نداء» → «يا أيها الذين آمنوا» → 2:153; «التالية» goes to 2:172; the bar is a named nav', async ({ page }) => {
    await page.goto('/fihris');
    await page.getByRole('button', { name: LISTS_TAB }).click();
    await page.locator('a.f-row', { hasText: 'نداء' }).click();
    await expect(page).toHaveURL(/\/fihris\?by=list&l=call$/);
    await expect(page.locator('#list-h')).toBeFocused();
    const group = page.locator('details.f-group').first();
    // «يا أيها الذين آمنوا», its eleven verses
    await expect(group.locator(':scope > summary')).toContainText('﴿');
    await expect(group.locator(':scope > summary')).toContainText('١١ آية');
    await group.locator('summary').click();
    await expect(page).toHaveURL(/\/fihris\?by=list&l=call&g=0$/);
    await group.locator('a.f-q', { hasText: 'البقرة ١٥٣' }).click();
    await expect(page).toHaveURL(/\/2\/153\?l=call&g=0/);

    const bar = page.getByRole('navigation', { name: /^من قائمة «نداء»/ });
    await expect(bar).toBeVisible();
    const at = verseLists(2, 153).lists.find((x) => x.id === 'call' && x.group === 0)!;
    await expect(bar).toContainText(`${String(at.i).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!)} من`);
    await expect(bar.getByRole('link', { name: new RegExp(`^${LIST_PREV}`) })).toHaveAttribute('rel', 'prev');
    const next = bar.getByRole('link', { name: new RegExp(`^${LIST_NEXT}`) });
    // the screen reader hears where it goes
    await expect(next).toHaveAccessibleName(/في القائمة: البقرة ١٧٢/);
    await next.click();
    await expect(page).toHaveURL(/\/2\/172\?l=call&g=0$/);
    await expect(page.getByRole('navigation', { name: /^من قائمة «نداء»/ })).toBeVisible();
  });

  test('«هذه الآية في قوائم الفهرس:» names each list once and links its page; a card list by its own group', async ({ page }) => {
    await verse(page, 2, 158);
    const line = page.getByRole('navigation', { name: 'قوائم الفهرس التي فيها هذه الآية' });
    await expect(line).toContainText(IN_LISTS);
    await expect(line.getByRole('link', { name: REASON_TAG })).toHaveAttribute('href', /\/fihris\?by=list&l=reason&g=0$/);
    // the places the verse names: «الصفا», «المروة», «الكعبة», each its own group of «أماكن سمّاها القرآن»
    await expect(line.getByRole('link', { name: 'الصفا' })).toHaveAttribute('href', /\/fihris\?by=cards&l=place&g=[0-9]+$/);
  });

  test('«قصص وأشخاص وأماكن»: a place’s group lists its verses', async ({ page }) => {
    await page.goto('/fihris');
    await page.getByRole('button', { name: CARDS_TAB }).click();
    await page.locator('a.f-row', { hasText: 'أماكن سمّاها القرآن' }).click();
    const kaaba = page.locator('details.f-group', { hasText: 'الكعبة' });
    await kaaba.locator('summary').click();
    // one row per verse, even where the verse names it twice (2:125: «البيت» and «بيتي»)
    await expect(kaaba.locator('a.f-q', { hasText: 'البقرة ١٢٥' })).toHaveCount(1);
    await expect(kaaba.locator('a.f-q', { hasText: 'البقرة ١٥٨' })).toBeVisible();
  });

  test('at 200 % zoom (a phone 206 px wide) the list page and the bar reflow with no sideways scroll', async ({ page }) => {
    await page.setViewportSize({ width: 206, height: 460 });
    await page.goto('/fihris?by=list&l=call&g=0');
    await page.locator('details.f-group[open] a.f-q').first().waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
    await verse(page, 2, 153, '?l=call&g=0');
    const bar = page.getByRole('navigation', { name: /^من قائمة «نداء»/ });
    await bar.scrollIntoViewIfNeeded();
    await expect(bar).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});

/** the who/what lines that link a point */
const lines = (page: Page) => page.locator('.panel .who .wl');

test.describe('C5: who speaks, who is addressed, who is meant', () => {
  test('2:30: the story’s line first, then the speaker as written and a disagreement; three lines at most', async ({ page }) => {
    await verse(page, 2, 30);
    await expect(lines(page)).toHaveCount(3);
    await expect(lines(page).nth(0)).toHaveText(/^هذه الآية من قصة آدم عليه السلام والملائكة وإبليس \(الآيات ٣٠–٣٩\)/);
    await expect(lines(page).nth(1)).toContainText('القائل هنا: الملائكة، يخاطبون ربهم.');
    await expect(lines(page).nth(2)).toContainText(/^للعلماء في المقصود بـ?﴿.+﴾ أربعة أقوال/);
  });
  test('1:7: who is meant, as written', async ({ page }) => {
    await verse(page, 1, 7);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page).first()).toContainText(/^المقصود بـ?﴿/);
    await expect(lines(page).first()).toContainText('اليهود');
  });
  test('2:6: the disagreement line opens p0 and goes there', async ({ page }) => {
    await verse(page, 2, 6);
    const line = lines(page).first();
    await expect(line).toContainText(/^للعلماء في المقصود بـ?﴿.+﴾ ثلاثة أقوال/);
    await expect(line).toHaveAttribute('href', /#p0$/);
    await line.click();
    await expect(page.locator('.panel #p0')).toHaveAttribute('open', '');
    await expect(page.locator('.panel #p0 h3')).toBeInViewport();
  });
  test('2:120: the addressee, from a lesson; and the block is clean for axe', async ({ page }) => {
    await verse(page, 2, 120);
    await expect(lines(page)).toHaveCount(1);
    await expect(lines(page).first()).toContainText('موجَّه إلى النبي ﷺ');
    await expect(lines(page).first()).toHaveAttribute('href', /#l5$/);
    const { violations } = await new AxeBuilder({ page }).include('.panel .who').analyze();
    expect(violations.map((v) => v.id)).toEqual([]);
  });
});

test.describe('C6: what the Quran leaves unnamed; what comes from the books of the Jews and Christians', () => {
  test('2:73 p2: the lead shows, the views fold under «(٦)», Enter opens them, and the card says why', async ({ page }) => {
    await verse(page, 2, 73);
    const pt = await openPoint(page, 'p2');
    await expect(pt.locator('.tag')).toHaveText(UNNAMED_TAG.m);
    await expect(pt.locator('.body > .para, .body > p').first()).toBeVisible();
    // the verdict sentence closes the lead with no tag after it
    await expect(pt.locator('.body > .para .isr-tag')).toHaveCount(0);
    const fold = pt.locator('details.ufold');
    await expect(fold.locator(':scope > summary')).toHaveText(`${UNNAMED_FOLD.m} (٦)`);
    await expect(fold).not.toHaveAttribute('open', '');
    await fold.locator(':scope > summary').focus();
    await page.keyboard.press('Enter');
    await expect(fold).toHaveAttribute('open', '');
    await expect(fold.locator('ol.views > li')).toHaveCount(6);

    const why = pt.getByRole('button', { name: xTitle('unnamed') });
    await why.click();
    const sheet = page.getByRole('dialog', { name: xTitle('unnamed') });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.quote').first()).toBeVisible();
    await expect(sheet.locator('.src').first()).toContainText('«مقدمة في أصول التفسير»');
    // opened from the page, the card is the only one: closing it brings focus back to the line that opened it
    await expect(sheet.getByRole('button', { name: 'رجوع' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(why).toBeFocused();
  });

  test('2:35: a tag after the sentences that report it opens «ما يُنقل من كتب اليهود والنصارى: هل نصدّقه؟»', async ({ page }) => {
    await verse(page, 2, 35);
    const pt = await openPoint(page, 'p2');
    const tag = pt.locator('.para .isr-tag').first();
    await tag.scrollIntoViewIfNeeded();
    await expect(tag).toHaveText(ISR_TAG);
    await tag.click();
    await expect(page.getByRole('dialog', { name: xTitle('isr') })).toBeVisible();
  });

  test('a reconciling point links «هل يمكن أن تختلف آيات القرآن؟»', async ({ page }) => {
    await verse(page, 2, 6);
    const pt = await openPoint(page, 'p3');
    await pt.getByRole('button', { name: xTitle('conflict') }).click();
    const card = page.getByRole('dialog', { name: xTitle('conflict') });
    await expect(card).toBeVisible();
    // the verses it quotes are drawn, never left as their codes (outsider review 2026-12-30)
    await expect(card.locator('.qr .dk').first()).toBeVisible();
    await expect(card).not.toContainText('⟦');
  });

  test('2:29: «هل في القرآن آيات لا يُفهم معناها؟» draws the verses of other surahs it quotes', async ({ page }) => {
    // a point that carries it (content/verses/2/29.json, `explainer: "muhkam"`)
    await verse(page, 2, 29);
    const pt = await openPoint(page, 'p1');
    const open = pt.getByRole('button', { name: xTitle('muhkam') });
    await open.scrollIntoViewIfNeeded();
    await open.click();
    const card = page.getByRole('dialog', { name: xTitle('muhkam') });
    await expect(card).toBeVisible();
    await expect(card).not.toContainText('⟦');
    // 5:64, 42:11 and 20:5 are loaded when the card opens: none is left as «…»
    await expect(card.locator('.qr .dk', { hasText: /^…$/ })).toHaveCount(0);
    expect(await card.locator('.qr .dk').count()).toBeGreaterThanOrEqual(3);
  });
});

test.describe('C7: the cards of a group of people, a place, a story', () => {
  test('2:8: «المنافقين» opens the card of «المنافقون»; the reader never sees “community”', async ({ page }) => {
    await verse(page, 2, 8);
    const name = page.locator('.panel .pn', { hasText: 'المنافقين' }).first();
    await expect(name).toBeVisible();
    await name.click();
    const sheet = page.getByRole('dialog', { name: 'المنافقون' });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('.quote').first()).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/community|الجماعات/i);
  });

  test('2:158: the word sheet of «حَجَّ ٱلْبَيْتَ» leads to the card of «الكعبة», and «رجوع» comes back', async ({ page }) => {
    await verse(page, 2, 158);
    await page.locator('.panel .verse .hw', { hasText: 'ٱلْبَيْتَ' }).click();
    const sheet = page.getByRole('dialog');
    await sheet.getByRole('button', { name: 'عن هذا المكان' }).click();
    await expect(sheet).toHaveAccessibleName('الكعبة');
    await expect(sheet.locator('.cx-named li')).toHaveCount(3);
    await expect(sheet.locator('.cx-named a[aria-current="page"]')).toHaveText('البقرة ١٥٨');
    await sheet.getByRole('button', { name: 'رجوع' }).click();
    await expect(sheet).toHaveAccessibleName('معنى الكلمة');
  });

  test('2:8: a place the Quran does not name in these surahs («المدينة») opens its card, with no list of verses', async ({ page }) => {
    await verse(page, 2, 8);
    await page.locator('.panel .pn', { hasText: 'المدينة' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'المدينة' });
    await expect(sheet.locator('.quote').first()).toBeVisible();
    await expect(sheet.locator('.cx-named')).toHaveCount(0);
    await expect(sheet).not.toContainText('التي فيها اسم هذا المكان');
  });

  test('a disputed place says the scholars differ, and that line goes to the point', async ({ page }) => {
    await verse(page, 2, 125);
    await page.locator('.panel .pn', { hasText: 'مقام إبراهيم' }).first().click();
    const sheet = page.getByRole('dialog', { name: 'مقام إبراهيم' });
    await sheet.getByRole('link', { name: 'اختلف العلماء في تحديد هذا المكان' }).click();
    await expect(sheet).toBeHidden();
    await expect(page.locator('.panel #p7')).toHaveAttribute('open', '');
  });

  test('2:69: the story line opens «قصة البقرة», with its verses', async ({ page }) => {
    await verse(page, 2, 69);
    await page.locator('.panel .who button', { hasText: 'قصة البقرة' }).click();
    const sheet = page.getByRole('dialog', { name: 'قصة البقرة' });
    await expect(sheet.locator('.cx-kind')).toHaveText('قصة في البقرة ٦٧–٧٣');
    await expect(sheet.locator('.cx-verses a')).toHaveCount(7);
    await expect(sheet.locator('.cx-verses a[aria-current="page"]')).toHaveText('البقرة ٦٩');
  });
});

test('C9: another verse’s comparison of this one shows in «ما قاله العلماء في ألفاظ الآية» and goes to that point', async ({ page }) => {
  // 2:38's wording point compares its verse with 2:36 (its `compares`, D92)
  const { from, point } = verseLists(2, 36).back![0]!;
  const a = Number(from.split(':')[1]);
  await verse(page, 2, 36);
  const item = page.locator('.panel ul.back a').first();
  await expect(item).toContainText(`بين لفظ هذه الآية ولفظ الآية ${String(a).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!)} من سورة البقرة`);
  await item.click();
  await expect(page).toHaveURL(new RegExp(`/2/${a}#${point}$`));
  await expect(page.locator(`.panel #${point}`)).toHaveAttribute('open', '');
});
