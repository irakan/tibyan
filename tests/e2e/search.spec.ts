// Search (UX 11): the Quran and the explanations from one field. Verses found are shown in the mushaf's words, the
// phrase around the match for a long one; explanation matches are grouped by verse, two shown, the rest one tap away.
// Queries come from the data itself, never typed here.
/* oxlint-disable no-await-in-loop -- shows more, one step after another, on purpose */
import { expect, test } from '@playwright/test';
import { builtVerse } from './helpers.ts';

const plainVerse = async (request: import('@playwright/test').APIRequestContext, key: string) =>
  (await (await request.get('/content/search/tanzil-simple-clean.txt')).text())
    .split('\n')
    .find((l) => l.startsWith(`${key.replace(':', '|')}|`))!
    .split('|')[2]!
    .split(' ');

test('a verse is found without diacritics, shown in the mushaf words with the match drawn, and opens', async ({ page, request }) => {
  // the seventh word of 2:255 in the search text (a rare one), typed with a diacritic
  const word = (await plainVerse(request, '2:255'))[6]!;
  await page.goto('/search');
  await expect(page.getByText('اكتب الكلمة كما تكتبها عادة، بلا تشكيل.', { exact: false })).toBeVisible();
  await page.getByRole('searchbox', { name: 'ابحث في القرآن والشرح' }).fill(word + '\u064e');
  await expect(page.getByRole('heading', { name: /^في الآيات/ })).toBeVisible();
  const hit = page.locator('a.hit[href="/2/255"]');
  // 2:255 is long: the phrase around the match, «…» where words are left out, labelled as a part
  await expect(hit.locator('.vs mark').first()).toBeVisible();
  await expect(hit.locator('.ref')).toHaveText(/^البقرة، من الآية ٢٥٥/);
  await expect(hit.locator('.vs .cut').first()).toHaveText('…');
  await expect(page).toHaveURL(/\/search\?q=/);
  await hit.click();
  await expect(page).toHaveURL(/\/2\/255$/);
});

test('a reference goes straight to its verse; a number or a name offers the surah', async ({ page }) => {
  await page.goto('/search');
  await page.getByRole('searchbox').fill('٢:٢٥٥');
  await page.getByRole('link', { name: 'اذهب إلى البقرة ٢٥٥' }).click();
  await expect(page).toHaveURL(/\/2\/255$/);
  await page.goto('/search?q=114');
  await expect(page.locator('.surahs a[href="/114"]')).toBeVisible();
});

test('the explanations are searched too, grouped by verse, two shown and the rest one tap away', async ({ page }) => {
  // a word from the first summary sentence of 2:102 in the build
  const v = builtVerse<{ summary: { text: string }[] }>(2, 102);
  const word = v.summary[0]!.text.split(/\s+/).find((w) => /^[\u0621-\u064a]{5,}$/.test(w))!;
  await page.goto('/search');
  await page.getByRole('searchbox').fill(word);
  const section = page.locator('section', { has: page.getByRole('heading', { name: /^في الشرح/ }) });
  const group = section.locator('li.group', { has: page.locator('a.gh[href="/2/102"]') });
  // verses come in mushaf order, twenty first: show more until 2:102 is there
  await expect(page.getByRole('status')).toHaveText(/في الشرح$/, { timeout: 20_000 });
  for (let i = 0; i < 6 && !(await group.count()); i++) await section.getByRole('button', { name: /^اعرض (٥٠ أخرى|الـ[٠-٩]+ الباقية)$/ }).click();
  await expect(group).toBeVisible();
  await expect(group.locator('a.gh')).toHaveText(/^البقرة ١٠٢· (موضع واحد|موضعان|[٠-٩]+ (مواضع|موضعًا))$/);
  await expect(group.locator('.t mark').first()).toBeVisible();
  const n = await group.locator('a.hit').count();
  expect(n).toBeLessThanOrEqual(2);
  const all = group.getByRole('button', { name: /^اعرضها كلها/ });
  if (await all.count()) {
    await all.click();
    expect(await group.locator('a.hit').count()).toBeGreaterThan(2);
  }
  // the screen reader hears the counts once the search is done
  await expect(page.getByRole('status')).toHaveText(/في القرآن، و.+ في الشرح$/);
  await group.locator('a.hit').first().click();
  await expect(page).toHaveURL(/\/2\/102(#[ple]\d+)?$/);
});

test('«امسح» empties the field and keeps the focus in it; nothing found says what to try', async ({ page }) => {
  await page.goto('/search?q=' + encodeURIComponent('ظظظظ'));
  await expect(page.getByRole('heading', { name: 'لا شيء يطابق «ظظظظ»' })).toBeVisible();
  await page.getByRole('button', { name: 'امسح' }).click();
  await expect(page.getByRole('searchbox')).toHaveValue('');
  await expect(page.getByRole('searchbox')).toBeFocused();
});
