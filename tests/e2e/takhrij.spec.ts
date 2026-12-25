// The two kinds of square bracket in Ibn Kathir's text never look alike (D83, the maintainer's rule: never confuse the
// reader). The al-Yasir committee's takhrij («[مسلم/ ١٧٩]») is drawn in the interface face, quiet, said once what it
// is, and a quote of it is credited to the committee; a quote of his words that reads across one is highlighted in
// two parts, the takhrij between them. The fixture 2:255 holds both quotes (tests/fixtures/build.ts `aroundTakhrij`,
// cut by code from the real text).
import { expect, test } from '@playwright/test';
import { ADDITION_LABEL, ADDITION_NOTE } from '../../src/lib/content/takhrij.ts';
import { tapInline } from './helpers.ts';

const YASIR = '«اليسير في اختصار تفسير ابن كثير»';

test('the committee’s takhrij is drawn and credited as theirs, and a quote across it is highlighted in two parts', async ({ page }) => {
  await page.goto('/2/255');
  const panel = page.locator('.panel');

  // a quote wholly inside the takhrij: credited to the committee, drawn as theirs, and said once what it is
  await tapInline(page, panel.locator('[data-sentence]', { hasText: 'والحديث في «صحيح مسلم».' }));
  let sheet = page.getByRole('dialog');
  const added = sheet.locator('.quotes > li').first();
  await expect(added.locator('.src .bk')).toHaveText(ADDITION_LABEL);
  await expect(added.locator('blockquote [data-takhrij]')).toHaveText('مسلم/ ١٧٩');
  await expect(sheet.locator('[data-takhrij-note]')).toHaveCount(1);
  await expect(sheet.locator('[data-takhrij-note]')).toHaveText(ADDITION_NOTE);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  // Ibn Kathir's words across it: credited to him, shown without the takhrij
  await tapInline(page, panel.locator('[data-sentence]', { hasText: 'وفي الصحيح عن أبي موسى' }));
  sheet = page.getByRole('dialog');
  const his = sheet.locator('.quotes > li').first();
  await expect(his.locator('.src')).toContainText(new RegExp(`^\\s*${YASIR}، المجلد ١، الصفحة [٠-٩]+`));
  await expect(his.locator('blockquote')).not.toContainText('مسلم/');
  await expect(his.locator('blockquote [data-takhrij]')).toHaveCount(0);

  // in the book: two highlighted parts, the takhrij between them and in neither
  await his.getByRole('button', { name: 'اعرضه في الكتاب' }).click();
  const block = page.locator('[data-seg="ibn-kathir:2:255"]');
  const strong = block.locator('mark.cite.strong');
  await expect(strong).toHaveCount(2);
  await expect(strong.locator('[data-takhrij]')).toHaveCount(0);
  const order = await block.evaluate((b) => {
    const marks = [...b.querySelectorAll('mark.cite.strong')];
    const t = [...b.querySelectorAll('[data-takhrij]')].find((x) => x.textContent!.includes('١٧٩'))!;
    const follows = (a: Node, z: Node) => !!(a.compareDocumentPosition(z) & Node.DOCUMENT_POSITION_FOLLOWING);
    return follows(marks[0]!, t) && follows(t, marks[1]!);
  });
  expect(order, 'the takhrij sits between the two highlighted parts').toBe(true);

  // the takhrij in the interface face, quiet; his words in the scholars' face; said once, before the text
  const style = await block.evaluate((b) => {
    const t = b.querySelector('[data-takhrij]')!;
    const note = b.querySelector('[data-takhrij-note]')!;
    return {
      takhrij: getComputedStyle(t).fontFamily,
      text: getComputedStyle(b.querySelector('.orig')!).fontFamily,
      quiet: getComputedStyle(t).color === getComputedStyle(note).color,
    };
  });
  expect(style.takhrij).toMatch(/^"?Sans/);
  expect(style.text).toMatch(/^"?Naskh/);
  expect(style.quiet).toBe(true);
  await expect(block.locator('[data-takhrij-note]')).toHaveCount(1);
  await expect(block.locator('[data-takhrij-note]')).toHaveText(ADDITION_NOTE);
});

test('a book’s own square brackets stay in its text, only the brackets quiet', async ({ page }) => {
  await page.goto('/2/255');
  // al-Tabari's text of 2:255 has editor's brackets of its own; none of them is a takhrij
  const block = page.locator('[data-seg="tabari:2:255"]');
  await block.locator('summary').click();
  const br = block.locator('.orig .br').first();
  await expect(br).toBeVisible();
  expect(await br.evaluate((el) => getComputedStyle(el).fontFamily)).toMatch(/^"?Naskh/);
  await expect(block.locator('[data-takhrij], [data-takhrij-note]')).toHaveCount(0);
});
