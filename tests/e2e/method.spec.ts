// «كيف كُتب الشرح» (D18a): the books from books.ts, al-Samarra'i's as one entry with what is left out of them (D72),
// and the creed rule naming the excluded authors of rhetoric and tafsir (D74).
import { expect, test } from '@playwright/test';
import { AI_DIFFERENCE } from '../../src/lib/content/ai-difference.ts';
import { books } from '../../src/lib/content/books.ts';
import { repoUrl } from '../../src/lib/config.ts';
import { sectsProof } from '../../src/lib/content/standings.ts';

const his = books.filter((b) => b.group === 'samarrai');
// the text source most of them share is said once; the others say their own with their title
const usual = his.map((b) => b.via).find((via, _, all) => all.filter((x) => x === via).length > his.length / 2)!;

test('links to where the code, the content and the checks are published', async ({ page }) => {
  await page.goto('/method');
  await expect(page.locator('#source a')).toHaveAttribute('href', repoUrl);
});

test('the opening says how this differs from asking an AI about the verse', async ({ page }) => {
  await page.goto('/method');
  await expect(page.locator('p.lead.vs')).toHaveText(AI_DIFFERENCE);
});

test('al-Samarra’i’s books are one entry, last, with what they are used for and what is left out', async ({ page }) => {
  await page.goto('/method');
  const entry = page.locator('#samarrai');
  // one card for the ten, after every other book
  await expect(page.locator('section:has(> h2:text-is("الكتب")) ul.books > li').last()).toHaveAttribute('id', 'samarrai');
  await expect(entry.locator('h3')).toHaveText(`كتب ${his[0]!.author}`);
  await expect(entry.locator('.titles .title')).toHaveText(his.map((b) => b.title));
  await expect(entry.locator('.titles .edition')).toHaveText(his.map((b) => b.edition));
  await expect(entry.locator('dd').nth(1)).toContainText(usual);
  await expect(entry.locator('.titles .via')).toHaveText(his.filter((b) => b.via !== usual).map((b) => `مصدر النص: ${b.via}`));
  // the paragraph says the rule once, not ten times
  await expect(entry.locator('.about')).toHaveText(his[0]!.note!);
  await expect(page.getByText(his[0]!.note!)).toHaveCount(1);
  await expect(entry.locator('dd').first()).toHaveText('ما قاله العلماء في ألفاظ الآية');

  // the rules say what his books are about and what is taken from them, with no word on his creed either way (ADR 0006), and
  // lead to the entry
  const rule = page.locator('.rules li', { hasText: 'مؤلفو الكتب التي يُؤخذ منها المعنى' });
  await expect(rule).toContainText(`أما كتب ${his[0]!.author} فهي في بيان ألفاظ القرآن وأسلوبه`);
  await expect(page.locator('main')).not.toContainText('لم نجد للعلماء');
  await expect(page.locator('main')).not.toContainText('كتب السامرائي.');
  await rule.getByRole('link', { name: 'كتبه' }).click();
  await expect(page).toHaveURL(/#samarrai$/);
  await expect(entry).toBeInViewport();
});

test('the creed rule keeps its rule and says who it means, with its proof, but names none of those scholars (D74, app-text B2)', async ({ page }) => {
  await page.goto('/method');
  // as read, not as the source wraps it
  const item = page.locator('.rules li', { hasText: 'لا يُسمّى في الشرح' });
  const rule = (await item.textContent())!.replaceAll(/\s+/g, ' ');
  expect(rule).toContain('وهي فِرَقٌ خالفت السلفَ في صفات الله');
  expect(rule).toContain('لا يُستعمل في الشرح');
  // the sects named with their refutation, and a book's author's own words kept: what the content does
  expect(rule).toContain('فمع ردّ علماء أهل السنة عليه');
  expect(rule).toContain('إلا ما قاله مؤلف الكتاب نفسه بكلامه');
  // Ibn 'Uthaymin's words on the three sects, each with its book and page
  await expect(item.locator('figure.standing blockquote')).toHaveText(sectsProof.map((s) => `«${s.quote}»`));
  await expect(item.locator('figure.standing .src')).toHaveText([
    'ابن عثيمين، «شرح العقيدة الواسطية»، المجلد ١، الصفحة ٥٣',
    'ابن عثيمين، «شرح العقيدة الواسطية»، المجلد ٢، الصفحة ٦٥',
  ]);
  const text = (await page.locator('main').textContent())!;
  for (const name of ['ابن عاشور', 'أبي حيان', 'الجرجاني', 'الزركشي', 'السيوطي', 'الآلوسي']) expect(text).not.toContain(name);
});
