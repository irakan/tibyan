// Book names as the reader sees them (the maintainer's decisions, 2026-12-24): Ibn Kathir comes only through «اليسير في
// اختصار تفسير ابن كثير», and «تفسير القرآن العظيم» is shown nowhere but in that book's edition note; no book is named
// by a shortened title («اليسير», «الميسر», «شرح البلاغة»…), so no two read alike, nor by its author's name alone
// («السعدي (المجلد ١…)» names a man, not a book); volume and page are in words, never «ج١ ص٦٠». The cases are picked
// from the built data, never typed by hand.
import { expect, test, type Locator, type Page } from '@playwright/test';
import { bookById } from '../../src/lib/content/books.ts';
import { bookName } from '../../src/lib/content/titles.ts';
import { bookHolderView, ibnKathirInSummary, tapInline, unpreparedVerse } from './helpers.ts';

const YASIR = 'اليسير في اختصار تفسير ابن كثير';
const ibnKathir = bookById.get('ibn-kathir')!;

/** A book named by less than its full title, or a volume or page by its letter: each a way to confuse the reader. */
const SHORTHAND: [string, RegExp][] = [
  ['«اليسير» alone', /اليسير(?! في اختصار تفسير ابن كثير)/],
  ['«الميسر» alone', /(?<!التفسير )الميسر(?! في غريب القرآن)/],
  ['«شرح البلاغة» cut short', /شرح البلاغة(?! من كتاب قواعد اللغة العربية)/],
  ['«السراج» cut short', /السراج(?! في بيان غريب القرآن)/],
  ['«المختصر» cut short', /المختصر(?! في تفسير القرآن الكريم)/],
  ['«لمسات بيانية» cut short', /لمسات بيانية(?! في نصوص من التنزيل)/],
  ['«بلاغة الكلمة» cut short', /بلاغة الكلمة(?! في التعبير القرآني)/],
  ['«أسئلة بيانية» cut short', /أسئلة بيانية(?! في القرآن الكريم)/],
  ['«مراعاة المقام» cut short', /مراعاة المقام(?! في التعبير القرآني)/],
  ['«ج١» or «ص٦٠»', /(^|[\s(،؛:])[جص][٠-٩]/],
  // an author's name where a book is cited: in a list of sources, or followed by the book's pages
  [
    'an author standing for a book',
    /(?<=^|[\s(،؛:و])(?:الطبري|السعدي|ابن كثير|ابن عثيمين|الشنقيطي|الخضيري|خالد المزيني|السامرائي)\s*[(،]\s*(?:المجلد|الصفح)|من:\s*(?:الطبري|السعدي|ابن كثير|ابن عثيمين|الشنقيطي|الخضيري|خالد المزيني|السامرائي)(?![\p{L}])/u,
  ],
];

/**
 * The app's own text in an element: the Quran, the books' verbatim words and the explanation's sentences and
 * headings are taken out (they are the scholars' and the content's words, where «الميسر» is also a word of 2:219).
 */
function ownText(target: Locator): Promise<string> {
  return target.evaluate((root) => {
    const copy = root.cloneNode(true) as HTMLElement;
    const content = '.verse, .mushaf, .flow-root, [data-sentence], .orig, blockquote, .sh-words, .preview, .q, .sh-q, .g-label, .sh-text, .para';
    for (const el of copy.querySelectorAll(content)) el.remove();
    const labels = [...root.querySelectorAll('[aria-label]')].map((el) => el.getAttribute('aria-label')).join(' ');
    return `${copy.textContent} ${labels}`.replace(/\s+/g, ' ');
  });
}

async function noShorthand(target: Locator, where: string) {
  const text = await ownText(target);
  for (const [what, re] of SHORTHAND)
    expect(
      text.match(re)?.[0] ?? null,
      `${where}: ${what} in «${text.slice(Math.max(0, (text.search(re) ?? 0) - 40), (text.search(re) ?? 0) + 40)}»`,
    ).toBeNull();
}

/** «تفسير القرآن العظيم» anywhere on the page, the edition note left out. */
async function noFullTitle(page: Page, where: string) {
  const text = await page.locator('body').evaluate((body) => {
    const copy = body.cloneNode(true) as HTMLElement;
    for (const el of copy.querySelectorAll('[data-edition-note]')) el.remove();
    return copy.textContent ?? '';
  });
  expect(text.includes('تفسير القرآن العظيم'), `${where}: «تفسير القرآن العظيم» shown as a source`).toBe(false);
}

test('the app’s pages name every book by its full title, say volume and page in words, and never show «تفسير القرآن العظيم»', async ({ page }) => {
  for (const url of ['/', '/method', '/settings', '/fihris', '/search']) {
    await page.goto(url);
    await expect(page.locator('main').first()).toBeVisible();
    await noFullTitle(page, url);
    if (url !== '/fihris' && url !== '/search') await noShorthand(page.locator('main').first(), url);
  }
  // the method page says first, by its full title and in plain words, what the book Ibn Kathir is quoted from is
  await page.goto('/method');
  const rule = page.locator('.rules li', { hasText: 'يُنقل كلام ابن كثير' });
  await expect(rule).toContainText(`يُنقل كلام ابن كثير من كتاب «${YASIR}». وهو ${ibnKathir.about}`);
  await rule.getByRole('link', { name: YASIR }).click();
  await expect(page.locator('#ibn-kathir h3')).toHaveText(YASIR);
  await expect(page.locator('#ibn-kathir [data-edition-note]')).toHaveText(ibnKathir.editionNote!);
  // the welcome's example
  await page.goto('/welcome/2');
  await expect(page.locator('.wl-card .src b').last()).not.toBeEmpty();
  await noFullTitle(page, '/welcome');
  await noShorthand(page.locator('main').first(), '/welcome');
});

test('a quote of Ibn Kathir names «اليسير في اختصار تفسير ابن كثير» and its pages, and its card says what the book is', async ({ page }) => {
  const { s, a, sentence } = ibnKathirInSummary();
  await page.goto(`/${s}/${a}`);
  const panel = page.locator('.panel');
  await expect(panel.locator('.src-line').first()).toContainText(new RegExp(`«${YASIR}» \\(المجلد ١، الصفح`));
  await noFullTitle(page, `/${s}/${a}`);
  for (const line of await panel.locator('.src-line, .who').all()) await noShorthand(line, `${s}:${a} source line`);

  // the sentence's quotes: who, the pages in words, the book's full title, and the first time, what it is
  await tapInline(page, panel.locator(`[data-sentence="${sentence}"]`));
  const sheet = page.getByRole('dialog');
  const src = sheet.locator('.src', { hasText: YASIR }).first();
  await expect(src).toContainText(new RegExp(`^\\s*«${YASIR}»، المجلد ١، الصفح`));
  await expect(src).toContainText(ibnKathir.gist!);
  await noShorthand(sheet, 'quotes sheet');
  await noFullTitle(page, 'quotes sheet');

  // its book card: the full title, what it is and who wrote and abridged it, the edition and its note
  await src.locator('.bk').click();
  await expect(sheet.getByRole('heading', { level: 2 })).toHaveText(YASIR);
  await expect(sheet.locator('.cx-line')).toHaveText(ibnKathir.about);
  await expect(sheet.locator('.cx-meta')).toContainText(`اختصره ${ibnKathir.abridgedBy}`);
  await expect(sheet.locator('[data-edition-note]')).toHaveText(ibnKathir.editionNote!);
  await noShorthand(sheet, 'book card');
  await noFullTitle(page, 'book card');

  // Ibn Kathir's own card says the book the explanation takes from him is «اليسير في اختصار تفسير ابن كثير»
  await sheet.locator('.cx-meta button.hd').click();
  await expect(sheet.locator('.cx-rel')).toHaveText(`كتابه الذي يُؤخذ منه الشرح: «${YASIR}»`);
  await noFullTitle(page, 'person card');
});

test('the original texts show Ibn Kathir as «اليسير في اختصار تفسير ابن كثير», with its pages and what its «…» are', async ({ page }) => {
  const a = unpreparedVerse();
  await page.goto(`/2/${a}`);
  const block = page.locator(`[data-seg="ibn-kathir:2:${a}"]`);
  await expect(block.locator('summary')).toContainText(new RegExp(`«${YASIR}»\\s*المجلد ١، الصفح`));
  await block.locator('summary').click();
  await expect(block.locator('.orig-body > .note')).toHaveText(`${ibnKathir.gist} وفي مكان ما حذفه منه علامة «…».`);
  // its page changes are al-Yasir's or none: never the digital copy's
  await expect(block.locator('.pg-mark')).toHaveCount(0);
  // the «…» is hidden from a screen reader, which reads what it stands for instead (a label on a plain paragraph may go unread)
  for (const gap of await block.locator('.gap').all()) {
    await expect(gap.locator('[aria-hidden="true"]')).toHaveText('…');
    await expect(gap.locator('.sr-only')).toHaveText(`هنا كلام حذفه «${YASIR}»`);
  }
  await noShorthand(page.locator('.originals'), 'original texts');
  await noFullTitle(page, 'original texts');
});

test('a view held by «التفسير الميسر» names it in full, in its line and in «مَن هؤلاء؟»', async ({ page }) => {
  const { s, a, point } = bookHolderView();
  await page.goto(`/${s}/${a}`);
  const pt = page.locator(`#${point}`);
  if ((await pt.evaluate((el) => el.tagName)) === 'DETAILS' && !(await pt.getAttribute('open'))) await pt.locator('summary').click();
  const who = pt.locator('.who', { hasText: 'ومن الكتب' }).first();
  await expect(who).toContainText('ومن الكتب: «التفسير الميسر»');
  for (const line of await pt.locator('.who, .w').all()) await noShorthand(line, `${s}:${a} holders`);
});

test('an answer’s source line names each book by its full title and author, never by the author alone', async ({ page }) => {
  // 2:255's summary cites «التفسير الميسر» and al-Sa'di's tafsir (the fixture)
  await page.goto('/2/255');
  const line = page.locator('.panel .src-line').first();
  const saadi = bookName('saadi');
  expect(saadi).toBe('«تيسير الكريم الرحمن في تفسير كلام المنان» للسعدي');
  await expect(line).toContainText(`${saadi} (المجلد`);
  await expect(line).toContainText('«التفسير الميسر» (');
  await expect(line.locator('button.bk')).toHaveText(['«التفسير الميسر»', saadi]);
  // every source line, quote line and word-meaning line on the page
  for (const el of await page.locator('.panel .src-line, .panel .who, .panel .wd .by').all()) await noShorthand(el, '2:255');
  await page.locator('.panel [data-sentence]').first().click();
  await noShorthand(page.getByRole('dialog'), '2:255 quotes sheet');
});
