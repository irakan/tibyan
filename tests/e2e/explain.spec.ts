import { expect, test } from '@playwright/test';
import { builtVerse, highlighted, readerReady, tapInline, unpreparedVerse } from './helpers.ts';
import { repoUrl } from '../../src/lib/config.ts';

type Cited = { summary: { cites: { seg: string; quote: string }[] }[] };

test('a verse opens its explanation; a sentence highlights its words and shows its sources; Back returns to the same spot', async ({ page }) => {
  await page.goto('/2?a=255');
  await readerReady(page);
  const marker = page.locator('#f2\\:255\\:51');
  await expect(marker).toBeInViewport();
  const before = (await marker.boundingBox())!.y;

  await marker.click();
  await expect(page).toHaveURL(/\/2\/255$/);
  const panel = page.locator('.panel');
  await expect(panel.getByRole('heading', { level: 1 })).toBeFocused();
  await expect(panel.locator('.fixture')).toBeVisible();
  // nothing is drawn on the Quran: its words take no focus, and carry no underline (spec §2)
  await expect(panel.locator('.verse button, .verse [tabindex]')).toHaveCount(0);
  // the summary's source line: its books in the order first cited, one a line by full title, each with its pages in words in brackets, then the AI's wording
  await expect(panel.locator('.src-line').first()).toHaveText(
    /^\s*من:\s*«التفسير الميسر» \((المجلد [٠-٩]+، )?الصفح[^)]+\)\s*«تيسير الكريم الرحمن في تفسير كلام المنان» للسعدي \(المجلد [٠-٩]+، الصفح[^)]+\)\s*بعبارة الذكاء الاصطناعي\.\s*نصوص هذه الإجابة\s*$/,
  );
  // a disagreement says how many views the scholars hold, and who preferred one
  await expect(panel.locator('.pt .tag', { hasText: /^للعلماء فيها ثلاثة أقوال$/ })).toBeVisible();
  await expect(panel.locator('.who.pref', { hasText: 'اختاره الطبري' })).toBeVisible();

  // a sentence that explains words 1–7: tap it
  const sentence = panel.locator('[data-sentence="s1"]');
  await tapInline(page, sentence);
  await expect(sentence).toHaveClass(/\bon\b/);
  await expect.poll(() => highlighted(page, 'explain')).toEqual(['2:255:1', '2:255:2', '2:255:3', '2:255:4', '2:255:5', '2:255:6', '2:255:7']);

  // its quotes open in a sheet: the exact words of each book, where they are printed, and a way to them in the book
  const cites = builtVerse<Cited>(2, 255).summary[1]!.cites;
  const sheet = page.getByRole('dialog', { name: cites.length === 1 ? 'نصّ الكتاب' : 'نصوص الكتب' });
  await expect(sheet).toBeVisible();
  await expect(sheet.getByRole('heading', { level: 2 })).toBeFocused();
  await expect(sheet.locator('blockquote')).toHaveCount(cites.length);
  await expect(sheet.locator('blockquote').first()).toContainText(cites[0]!.quote.slice(0, 30));
  // who, then the volume and page in words (the book's name is its full title, so it is not said twice)
  await expect(sheet.locator('.src').first()).toContainText(/^\s*«التفسير الميسر»،\s*(المجلد [٠-٩]+، )?الصفحة [٠-٩]+/);
  await sheet.getByRole('button', { name: 'اعرضه في الكتاب' }).first().click();
  await expect(sheet).toBeHidden();
  const strong = panel.locator('[data-seg="muyassar:2:255"] .cite.strong').first();
  await expect(strong).toBeInViewport();
  await page.getByRole('button', { name: 'العودة إلى الجملة' }).click();
  await expect(sentence).toBeInViewport();
  await expect(sentence).toBeFocused();

  await page.goBack();
  await expect(page).toHaveURL(/\/2\?a=255$/);
  await expect(panel).toHaveCount(0);
  // the verse where it was on the screen (the one-time hint above the text has gone meanwhile: the browser keeps the
  // text in place, not the scroll offset)
  expect(Math.abs((await marker.boundingBox())!.y - before)).toBeLessThan(2);
});

test('verse-to-verse moves replace the history entry; Escape closes', async ({ page }) => {
  await page.goto('/1');
  await readerReady(page);
  await page.locator('#f1\\:1\\:5').click();
  await expect(page).toHaveURL(/\/1\/1$/);
  await page.getByRole('link', { name: 'الآية التالية' }).click();
  await expect(page).toHaveURL(/\/1\/2$/);
  await page.keyboard.press('Escape');
  // the reader shows the last verse explained (red-team U1-1), and the history holds no extra entries
  await expect(page).toHaveURL(/\/1\?a=2$/);
});

test('an unprepared verse shows the scholars’ original texts', async ({ page }) => {
  const a = unpreparedVerse();
  await page.goto(`/2/${a}`);
  const panel = page.locator('.panel');
  await expect(panel.getByText('لم يُعدّ الشرح بعد')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'نصوص الكتب' })).toBeVisible();
  // short texts are open, long ones show their opening words
  await expect(panel.locator(`[data-seg="muyassar:2:${a}"] .orig-body`)).toBeVisible();
  await expect(panel.locator(`[data-seg="tabari:2:${a}"] .preview`)).toBeVisible();
  // Ibn Kathir's text is al-Yasir's: its full title and its pages, and what it is once opened
  const ik = panel.locator('[data-seg^="ibn-kathir:"]');
  await expect(ik.locator('summary')).toContainText(/«اليسير في اختصار تفسير ابن كثير»\s*المجلد ١، الصفح/);
  await expect(ik.locator('summary')).not.toContainText('تفسير القرآن العظيم');
});

test('a verse of a surah not in this release says so, once, and what the release holds', async ({ page }) => {
  await page.goto('/3/1');
  const panel = page.locator('.panel');
  await expect(panel.getByText('لم يُعدّ الشرح بعد', { exact: true })).toBeVisible();
  await expect(panel.getByText('شُرحت حتى الآن سورة الفاتحة وسورة البقرة فقط، وستُضاف بقية السور بعد شرحها.')).toBeVisible();
  await expect(panel.getByRole('heading', { name: 'نصوص الكتب' })).toHaveCount(0);
});

test('a hard word, from the row under the verse, opens its gloss in a dialog that Escape closes', async ({ page }) => {
  await page.goto('/1/1');
  await page.locator('.panel .hw-row button').first().click();
  const dialog = page.getByRole('dialog', { name: 'معنى الكلمة' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('السراج في بيان غريب القرآن');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/1\/1$/);
});

test('a term opens its definition, with the books’ words it was taken from', async ({ page }) => {
  await page.goto('/2/255');
  await page.locator('.panel button.term').first().click();
  const dialog = page.getByRole('dialog', { name: 'التوحيد' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('التعريف بعبارة الذكاء الاصطناعي');
  await expect(dialog.locator('.src').first()).toContainText('«تيسير الكريم الرحمن في تفسير كلام المنان» للسعدي');
});

test('a surah’s introduction opens its names’ cards and its terms’ definitions, as a verse does', async ({ page }) => {
  await page.goto('/2/intro');
  await page.locator('.pn', { hasText: 'يعقوب' }).first().click();
  await expect(page.getByRole('dialog', { name: /يعقوب/ })).toBeVisible();
  await page.keyboard.press('Escape');
  // the term sits in a folded question: opened first, as the reader would
  await page.getByRole('heading', { name: 'ما مقاصدها؟' }).click();
  await page.locator('button.term', { hasText: 'التقوى' }).click();
  const dialog = page.getByRole('dialog', { name: 'التقوى' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('التعريف بعبارة الذكاء الاصطناعي');
});

test('the row under the verse opens a word’s meaning, and a card opened in the sheet comes back with «رجوع»', async ({ page }) => {
  await page.goto('/2/255');
  const panel = page.locator('.panel');
  await panel.locator('.hw-row .hwb').first().click();
  await expect(page.getByRole('dialog', { name: 'معنى الكلمة' })).toBeVisible();
  // the sheet is named by the card on top: the book's, then the word's again
  const dialog = page.getByRole('dialog');
  await expect(dialog.locator('blockquote').first()).toBeVisible();
  const book = (await dialog.locator('.src .bk').first().textContent())!.trim();
  await dialog.locator('.src .bk').first().click();
  await expect(dialog.getByRole('heading', { level: 2 })).not.toHaveText('معنى الكلمة');
  await expect(dialog.getByRole('heading', { level: 2 })).toBeFocused();
  // the button names the book «title» by its author; the card is headed by the title
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(book.match(/«([^»]+)»/)![1]!);
  await dialog.getByRole('button', { name: 'رجوع' }).click();
  await expect(page.getByRole('dialog', { name: 'معنى الكلمة' })).toBeVisible();
  await expect(dialog.locator('blockquote').first()).toBeVisible();
  await dialog.getByRole('button', { name: 'إغلاق' }).click();
  await expect(dialog).toBeHidden();
});

test('a sentence citing another verse’s text links to that text, which says where it comes from', async ({ page }) => {
  await page.goto('/1/1');
  const panel = page.locator('.panel');
  await expect(panel.getByRole('heading', { name: 'ومن شرح آيات أخرى، أُخذ منه في هذا الشرح' })).toBeVisible();
  const block = panel.locator('[data-seg="tabari:1:3"]');
  await expect(block.locator('.orig-t')).toContainText('من شرح الفاتحة ٣');
  await tapInline(page, panel.locator('[data-sentence="s1"]'));
  const quote = builtVerse<Cited>(1, 1).summary[1]!.cites.find((c) => c.seg === 'tabari:1:3')!.quote;
  const sheet = page.getByRole('dialog');
  await sheet
    .locator('li', { hasText: quote.slice(0, 20) })
    .getByRole('button', { name: 'اعرضه في الكتاب' })
    .click();
  await expect(block.locator('.cite.strong').first()).toBeInViewport();
});

test('the Quran’s words stand apart, and a quote inside our sentences is unmistakably Allah’s words', async ({ page }) => {
  // Digital Khatt's space is a tenth of an em, and its letters reach over it: every Quran text sets its own word spacing (the maintainer's review)
  await page.goto('/2/255');
  await page.evaluate(() => document.fonts.load('1em DK'));
  await page.reload();
  const panel = page.locator('.panel');
  await expect(panel.locator('.verse .w').first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.classList.contains('dk-late'))).toBe(false);
  const verse = await panel.locator('.verse').evaluate((p) => {
    const size = parseFloat(getComputedStyle(p).fontSize);
    const boxes = [...p.querySelectorAll('.w')].map((w) => w.getBoundingClientRect());
    // right to left: each word's left edge against the next word's right edge, on the same line
    const gaps = boxes.slice(1).flatMap((b, i) => (Math.abs(b.top - boxes[i]!.top) < size / 2 ? [boxes[i]!.left - b.right] : []));
    return { size, gaps };
  });
  expect(verse.gaps.length).toBeGreaterThan(3);
  expect(Math.min(...verse.gaps), `the narrowest gap between two words of 2:255, at ${verse.size}px`).toBeGreaterThanOrEqual(0.12 * verse.size);

  // a quote in a sentence: Digital Khatt a size above the text beside it, in the full ink, the sentence a step softer
  const quote = await panel
    .locator('[data-sentence] .qr .dk')
    .first()
    .evaluate((dk) => {
      const s = dk.closest('[data-sentence]')!;
      const ink = getComputedStyle(document.querySelector('.panel .verse')!).color;
      return {
        ratio: parseFloat(getComputedStyle(dk).fontSize) / parseFloat(getComputedStyle(s).fontSize),
        family: getComputedStyle(dk).fontFamily,
        spacing: parseFloat(getComputedStyle(dk).wordSpacing),
        quoteInk: getComputedStyle(dk).color === ink,
        ownInk: getComputedStyle(s).color !== ink,
      };
    });
  expect(quote.family).toMatch(/^"?DK/);
  expect(quote.ratio).toBeGreaterThanOrEqual(1.15);
  expect(quote.spacing).toBeGreaterThan(0);
  expect(quote.quoteInk, 'the quote in the verse’s ink').toBe(true);
  expect(quote.ownInk, 'our sentence a step softer').toBe(true);
});

test('a question’s tag says only what its heading does not, in words that stand alone: views say whose they are', async ({ page }) => {
  await page.goto('/2/196');
  const panel = page.locator('.panel');
  await expect(panel.getByRole('heading', { level: 1 })).toBeFocused();
  // never the writer's own sorting of a lesson («حكم شرعي», from no book), nor the heading said again
  await expect(panel.locator('.pt .tag', { hasText: /حكم شرعي|قراءة أخرى|سبب نزول/ })).toHaveCount(0);
  // never a bare «فيها …», whose «فيها» points to nothing the reader can see
  await expect(panel.locator('.pt .tag', { hasText: /^للعلماء فيها قولان$/ }).first()).toBeVisible();
  await expect(panel.locator('.pt .tag', { hasText: /^فيها/ })).toHaveCount(0);
});

test('a reader who sees a mistake is told where to report it, with the verse filled in', async ({ page }) => {
  await page.goto('/2/196');
  const link = page.locator('.panel .report a', { hasText: 'أبلغ عنه' });
  await expect(link).toBeVisible();
  const href = new URL((await link.getAttribute('href'))!);
  expect(href.pathname).toBe(`${new URL(repoUrl).pathname}/issues/new`);
  expect(href.searchParams.get('template')).toBe('content-mistake.yml');
  expect(href.searchParams.get('verse')).toContain('البقرة ١٩٦');
  await expect(page.locator('.panel .report')).toContainText('يحتاج حسابًا');
});
