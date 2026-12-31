// The explanation page's shape (D68, design A): its order, «في هذه الآية», folding on a long verse and the sticky
// question, a source line on every answer, disputed hard words, and the reading place kept while reading on. The verses are picked
// from the build's data (helpers.ts), so the tests follow the content as it grows.
/* oxlint-disable no-await-in-loop -- checks one element after another, on purpose */
import { expect, test, type Page } from '@playwright/test';
import { bookById } from '../../src/lib/content/books.ts';
import { deviceById } from '../../src/lib/content/devices.ts';
import { disputedWord, heldAndChosenView, idSel, leadVerse, longVerse, readerReady } from './helpers.ts';

/** Arabic-Indic digits (arabic.ts can't be loaded here: it reads a Vite module) */
const ar = (n: number) => String(n).replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!);

const isOpen = (page: Page, id: string) => page.locator(`details${idSel(id)}`).evaluate((d: HTMLDetailsElement) => d.open);
const openCount = (page: Page, prefix: string) =>
  page.locator(`.panel details.pt[id^="${prefix}"]`).evaluateAll((ds) => ds.filter((d) => (d as HTMLDetailsElement).open).length);

test('the explanation reads in its order, every answer ends with its source line, the books’ texts say what was left out', async ({ page }) => {
  await page.goto('/2/255');
  const panel = page.locator('.panel');
  await expect(panel.getByRole('heading', { name: 'نصوص الكتب' })).toBeVisible();
  await expect(panel.locator('h2.sec-h')).toHaveText([
    'تفصيل المعاني',
    'ما استنبطه العلماء من الآية',
    'ما قاله العلماء في ألفاظ الآية',
    'معاني الكلمات',
    'آيات استشهد بها العلماء',
    'نصوص الكتب',
  ]);

  // a short verse: every question open, and every answer ends with its books and «بعبارة الذكاء الاصطناعي»
  const points = await panel.locator('details.pt').count();
  expect(points).toBeGreaterThan(3);
  await expect(panel.locator('details.pt[open]')).toHaveCount(points);
  await expect(panel.locator('details.pt .body > .src-line')).toHaveCount(points);
  for (const src of await panel.locator('details.pt .body > .src-line').all()) await expect(src).toContainText(/^\s*من:.*بعبارة الذكاء الاصطناعي/);

  // an answer's quotes open in a sheet, every sentence of it with the books' words
  await panel.locator('details.pt .src-line .ans').first().click();
  const sheet = page.getByRole('dialog', { name: 'نصوص هذه الإجابة' });
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('blockquote').first()).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // «ما قاله العلماء في ألفاظ الآية» names its device; the name opens what it is, a scholar's definition, and the index
  const named = deviceById.get('istifham')!;
  const book = bookById.get(named.definition!.book)!;
  await expect(panel.getByText('اسم الأسلوب عند العلماء:')).toBeVisible();
  await panel.getByRole('button', { name: named.label }).click();
  const device = page.getByRole('dialog', { name: named.label });
  await device.locator('.cx-def summary').click();
  await expect(device.locator('blockquote')).toHaveText(named.definition!.quote);
  await expect(device.locator('.cx-def .src')).toHaveText(`${book.by ?? book.author}، «${book.title}»، الصفحة ${ar(named.definition!.page)}`);
  await expect(device.getByRole('link', { name: 'مواضعه في الفهرس' })).toHaveAttribute('href', '/fihris?by=device&d=istifham');
  await page.keyboard.press('Escape');
  await expect(device).toBeHidden();

  // the books' texts: what the explanation leaves out on purpose is still there, and the method page says why
  await expect(panel.getByText(/^\s*كما هي في الكتب، وفيها ما تركه الشرح عمدًا/)).toBeVisible();
  await expect(panel.getByRole('link', { name: 'ما الذي يُترك ولماذا' })).toHaveAttribute('href', '/method#omitted');
});

test('a verse that continues the one before opens with how they connect, before the summary', async ({ page }) => {
  const v = leadVerse();
  await page.goto(`/${v.s}/${v.a}`);
  const lead = page.locator('.panel .prevl');
  await expect(lead).toContainText('صلتها بما قبلها');
  expect(await lead.evaluate((el) => !!(el.compareDocumentPosition(document.querySelector('.panel .summary')!) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
});

test('a long verse folds its questions; «في هذه الآية» goes to them; an open question sticks under the bar; folds are kept', async ({ page }) => {
  const v = longVerse();
  await page.goto(`/${v.s}/${v.a}`);
  const panel = page.locator('.panel');
  const glance = panel.getByRole('navigation', { name: 'في هذه الآية' });
  await expect(glance.getByRole('link', { name: 'تفصيل المعاني' })).toBeVisible();
  await expect(glance).toContainText(/أسئلة|سؤال/);
  await expect(glance).toContainText(/منها أكثر من قول/);
  // each count says the very heading of the section it opens
  const counts = await glance.locator('.item a').all();
  expect(counts.length).toBeGreaterThan(1);
  for (const link of counts) await expect(link).toHaveText((await panel.locator(`#${(await link.getAttribute('href'))!.slice(1)}`).textContent())!);

  // every point and lesson folded to its question
  await expect(panel.locator('details.pt[id^="p"]')).toHaveCount(v.points);
  await expect(panel.locator('details.pt[id^="l"]')).toHaveCount(v.lessons);
  expect(await openCount(page, 'p')).toBe(0);

  // «في هذه الآية» goes to the points' heading, with focus
  await glance.getByRole('link', { name: 'تفصيل المعاني' }).click();
  await expect(panel.locator('#h-points')).toBeFocused();
  await expect(panel.locator('#h-points')).toBeInViewport();

  // a question opens its answer, which ends with its source line
  const first = panel.locator('details.pt[id^="p"]').first();
  const id = (await first.getAttribute('id'))!;
  await first.locator('summary').click();
  expect(await isOpen(page, id)).toBe(true);
  await expect(first.locator('.body > .src-line')).toBeVisible();

  // read past its question: the question stays under the bar with «أغلق», which folds it and goes back to it
  const stick = page.locator('.stick');
  const scrolled = await page.evaluate((pid) => {
    const d = document.getElementById(pid)!;
    const scroller = document.querySelector('.panel')!;
    const bar = document.querySelector('.panel .bar')!.getBoundingClientRect().bottom;
    const room = d.getBoundingClientRect().bottom - d.querySelector('summary')!.getBoundingClientRect().bottom;
    if (room < 400) return false;
    scroller.scrollBy({ top: d.querySelector('summary')!.getBoundingClientRect().bottom - bar + 80, behavior: 'instant' });
    return true;
  }, id);
  if (scrolled) {
    await expect(stick).toHaveClass(/\bon\b/);
    await expect(stick).toContainText((await first.locator('summary .q').textContent())!.trim().slice(0, 12));
    await stick.getByRole('button', { name: 'أغلق' }).click();
    await expect.poll(() => isOpen(page, id)).toBe(false);
    await expect(first.locator('summary')).toBeFocused();
    await expect(first.locator('summary')).toBeInViewport();
    await first.locator('summary').click();
  }

  // kept on this device: after a reload the same questions are open
  await page.reload();
  await expect(panel.locator(`details${idSel(id)}`)).toBeAttached();
  await expect.poll(() => isOpen(page, id)).toBe(true);

  // «افتح الكل» opens every point of the section, «أغلق الكل» folds them again
  const all = panel.locator('section[aria-labelledby="h-points"] .fold-all');
  await all.click();
  await expect(all).toHaveText(/أغلق الكل/);
  await expect(all).toHaveAttribute('aria-expanded', 'true');
  expect(await openCount(page, 'p')).toBe(v.points);
  await all.click();
  await expect(all).toHaveText(/افتح الكل/);
  expect(await openCount(page, 'p')).toBe(0);
});

test('a link to a point of a long verse opens that point and goes to it', async ({ page }) => {
  const v = longVerse();
  const id = `p${v.points - 1}`;
  await page.goto(`/${v.s}/${v.a}#${id}`);
  const point = page.locator(`.panel details${idSel(id)}`);
  await expect.poll(() => isOpen(page, id)).toBe(true);
  await expect(point.locator('summary')).toBeInViewport();
  expect(await openCount(page, 'p')).toBe(1);
});

test('the setting «افتح الكل دائمًا» shows long verses open', async ({ page }) => {
  await page.goto('/settings');
  await page.getByLabel('افتح الكل دائمًا').check();
  const v = longVerse();
  await page.goto(`/${v.s}/${v.a}`);
  await expect(page.locator('.panel details.pt[id^="p"]')).toHaveCount(v.points);
  await expect.poll(() => openCount(page, 'p')).toBe(v.points);
});

test('a hard word whose meaning is disputed says so and links to the views', async ({ page }) => {
  const w = disputedWord();
  await page.goto(`/${w.s}/${w.a}`);
  // the verse's words carry nothing (spec §2): the row under it opens the word
  const run = await page.locator(`.panel ${idSel(`x${w.s}:${w.a}:${w.p}`)}`).evaluate((el) => Number(el.closest<HTMLElement>('.hw')!.dataset.run));
  await page.locator('.panel .hw-row .hwb').nth(run).click();
  const card = page.getByRole('dialog', { name: 'معنى الكلمة' });
  await expect(card).toContainText('في معناها أكثر من قول.');
  await card.getByRole('button', { name: 'اعرض الأقوال' }).click();
  await expect(card).toBeHidden();
  const heading = page.locator(`.panel ${idSel(w.point)} .q`);
  await expect(heading).toBeFocused();
  await expect(heading).toBeInViewport();
});

test('reading on through explanations moves the reading place; the reader comes back to the last one, marked', async ({ page }) => {
  await page.goto('/2?a=2');
  await readerReady(page);
  await page.locator('.reader a.v[data-v="2:2"]').click();
  await expect(page).toHaveURL(/\/2\/2$/);
  for (const n of [3, 4]) {
    await page.getByRole('link', { name: 'الآية التالية' }).click();
    await expect(page).toHaveURL(new RegExp(`/2/${n}$`));
  }
  await expect(page.locator('.panel .verse')).toBeVisible();
  // the system Back gesture, not the panel's own button
  await page.goBack();
  await expect(page).toHaveURL(/\/2\?a=4$/);
  const marked = (a: number) => page.locator(`.reader a.v[data-v="2:${a}"] .n`).evaluate((el) => getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)');
  await expect.poll(() => marked(4)).toBe(true);
  expect(await marked(2)).toBe(false);

  await page.goto('/');
  await expect(page.locator('a.continue')).toHaveAttribute('href', '/2?a=4');
});

test('a view held and chosen by the same person names them once, in the view and in the map', async ({ page }) => {
  const { s, a, point, view, name } = heldAndChosenView();
  await page.goto(`/${s}/${a}`);
  const all = page.locator('.panel .fold-all');
  if ((await all.count()) && (await all.getAttribute('aria-expanded')) === 'false') await all.click();
  const v = page.locator(idSel(view));
  await expect(v.locator('.view-h .who').first()).toContainText(`قاله ${name}`);
  await expect(v.locator('.view-h .who').first()).toContainText('واختاره');
  await expect(v.locator('.view-h')).not.toContainText('قال به');
  await expect(v.locator('.who.pref')).toHaveCount(0);
  // the map's row: «· اختاره الطبري» alone, not «· الطبري · اختاره الطبري»
  const row = page.locator(`${idSel(point)} .vmap a[href="#${view}"]`);
  await expect(row.locator('.pref')).toContainText(`اختاره ${name}`);
  await expect(row.locator('.w')).toHaveCount(0);
});
