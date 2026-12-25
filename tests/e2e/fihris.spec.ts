// «الفهرس» (D68, UX 11): the explained verses' questions drilled down surah → verse → questions, narrowed by section
// and searched; device names as folded groups; the lists (knowledge-layer.spec.ts has the rest of them). Each heading opens its point. Cases from the build's data
// (helpers.ts), never typed here.
/* oxlint-disable no-await-in-loop -- checks one heading after another, on purpose */
import { expect, test } from '@playwright/test';
import { deviceById } from '../../src/lib/content/devices.ts';
import { LISTS_TAB, REASON_TAG, REASON_UNPROVEN_GROUP } from '../../src/lib/content/labels.ts';
import { builtVerse, idSel, reasonVerse } from './helpers.ts';

test.describe.configure({ timeout: 20_000 });

type Built = { points: unknown[]; lessons: unknown[]; eloquence: unknown[] };

test('the questions drill down: surahs, then a surah’s verses with counts, then one verse’s questions by section', async ({ page }) => {
  await page.goto('/fihris');
  await expect(page.getByText('أسئلة الشرح، وأسماء أساليب التعبير فيه، وقوائم بآياته وقصصه.')).toBeVisible();
  // it says which surahs it holds, so nobody looks for a story of another surah and wonders
  await expect(page.getByText('تجد هنا ما في سورة الفاتحة وسورة البقرة فقط، لأنهما ما شُرح حتى الآن.', { exact: false })).toBeVisible();
  await expect(page.getByText(/^عدد الآيات المشروحة: [٠-٩]+\.$/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'الأسئلة', pressed: true })).toBeVisible();
  // one row per surah with questions: nothing per question yet
  const baqara = page.locator('a.f-row', { hasText: 'سورة البقرة' });
  await expect(baqara).toContainText(/(سؤالًا|أسئلة) في [٠-٩]+ آية/);
  await expect(page.locator('.f-q')).toHaveCount(0);

  await baqara.click();
  await expect(page).toHaveURL(/\/fihris\?s=2$/);
  await expect(page.getByRole('heading', { name: 'الآيات المشروحة من سورة البقرة' })).toBeFocused();
  const crumbs = page.getByRole('navigation', { name: 'مكانك في الفهرس' });
  await expect(crumbs.getByRole('link', { name: 'الفهرس' })).toHaveAttribute('href', '/fihris');
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('سورة البقرة');
  // fifty verses at a time
  await expect(page.locator('a.f-row')).toHaveCount(50);
  await page.getByRole('button', { name: /^اعرض (٥٠ أخرى|الـ[٠-٩]+ الباقية)$/ }).click();
  expect(await page.locator('a.f-row').count()).toBeGreaterThan(50);

  // a verse: its count is its questions, and its screen lists them under their sections
  const v = builtVerse<Built>(2, 255);
  const row = page.locator('a.f-row[href="/fihris?s=2&a=255"]');
  for (let i = 0; i < 6 && !(await row.count()); i++) await page.getByRole('button', { name: /^اعرض (٥٠ أخرى|الـ[٠-٩]+ الباقية)$/ }).click();
  const all = v.points.length + v.lessons.length + v.eloquence.length;
  await expect(row.locator('.count')).toHaveText(all === 1 ? 'سؤال واحد' : all === 2 ? 'سؤالان' : /سؤالًا|أسئلة/);
  await row.click();
  await expect(page.getByRole('heading', { name: 'أسئلة الآية ٢٥٥ من سورة البقرة' })).toBeFocused();
  await expect(page.locator('.qs .f-q')).toHaveCount(all);
  if (v.eloquence.length) await expect(page.getByRole('heading', { name: 'ما قاله العلماء في ألفاظ الآية' })).toBeVisible();
  // the section chips narrow it
  await page.getByRole('group', { name: 'القسم' }).getByRole('button', { name: 'ما استنبطه العلماء من الآية' }).click();
  await expect(page).toHaveURL(/s=2&a=255&sec=l$/);
  await expect(page.locator('.qs .f-q')).toHaveCount(v.lessons.length);
  await page.getByRole('group', { name: 'القسم' }).getByRole('button', { name: 'الكل' }).click();
  // back climbs one level, by the bar
  await page.getByRole('link', { name: 'سورة البقرة' }).first().click();
  await expect(page).toHaveURL(/\/fihris\?s=2$/);
  // a question opens its point
  await page.goto('/fihris?s=2&a=255');
  await page.locator('.qs .f-q').first().click();
  await expect(page).toHaveURL(/\/2\/255#[ple]\d+$/);
});

test('the filter searches every heading, in the section chosen, fifty at a time', async ({ page }) => {
  // a word from one of the verse's own headings (not typed here: the Quran words in them come from the data)
  await page.goto('/fihris?s=2&a=255');
  const word = (
    await page
      .locator('.qs .f-q')
      .first()
      .evaluate((a) => [...a.childNodes].find((n) => n.nodeType === 3 && n.textContent!.trim())!.textContent!)
  )
    .trim()
    .split(/\s+/)
    .find((x) => x.length > 3)!;
  await page.goto('/fihris');
  await page.getByRole('searchbox', { name: 'ابحث في الأسئلة' }).fill(word);
  await expect(page.getByRole('status')).toHaveText(new RegExp(`^(?!لا )(.+ )?(سؤال|أسئلة|سؤالًا|سؤالان)( واحد)? فيها «${word}»$`));
  await expect(page).toHaveURL(/q=/);
  const found = await page.locator('.qs .f-q').count();
  expect(found).toBeGreaterThan(0);
  expect(found).toBeLessThanOrEqual(50);
  for (const q of await page.locator('.qs .f-q').all()) await expect(q).toContainText(word);
  // each result says where it is
  await expect(page.locator('.qs .f-q .where').first()).toHaveText(/^(الفاتحة|البقرة) [٠-٩]+ ·\s*$/);
  // «امسح» empties it, and the surahs come back
  await page.getByRole('button', { name: 'امسح' }).click();
  await expect(page.locator('a.f-row', { hasText: 'سورة البقرة' })).toBeVisible();
});

test('the reason list: established and not established in two groups; a row opens its point', async ({ page }) => {
  const v = reasonVerse();
  await page.goto('/fihris');
  await page.getByRole('button', { name: LISTS_TAB }).click();
  await expect(page).toHaveURL(/\/fihris\?by=list$/);
  await page.locator('a.f-row', { hasText: REASON_TAG }).click();
  await expect(page).toHaveURL(/\/fihris\?by=list&l=reason$/);
  // inside a list the index's opening lines are gone: the list itself says which surahs it holds
  await expect(page.getByText('تجد هنا ما في سورة الفاتحة وسورة البقرة فقط، لأنهما ما شُرح حتى الآن.', { exact: false })).toBeVisible();
  await expect(page.locator('details.f-group summary', { hasText: REASON_TAG })).toHaveCount(1);
  await expect(page.locator('details.f-group summary', { hasText: REASON_UNPROVEN_GROUP })).toHaveCount(1);
  const group = page.locator('details.f-group', { has: page.locator(`a[href^="/${v.s}/${v.a}?l=reason"]`) }).first();
  if (!(await group.getAttribute('open'))) await group.locator('summary').click();
  const link = group.locator(`a[href^="/${v.s}/${v.a}?l=reason&g="][href$="#${v.point}"]`);
  await link.scrollIntoViewIfNeeded();
  await link.click();
  await expect(page).toHaveURL(new RegExp(`/${v.s}/${v.a}\\?l=reason&g=[0-9]+#${v.point}$`));
  await expect(page.locator(`.panel ${idSel(v.point)} h3`)).toBeInViewport();
});

test('a device name, from its card, opens on its group: what it means, then its places', async ({ page }) => {
  await page.goto('/fihris?by=device&d=itnab');
  await expect(page.getByText('اسم الأسلوب من اختيار تبيان، وشرحه بعبارة الذكاء الاصطناعي، وتحته تعريفه من كلام ابن عثيمين بحروفه إن وُجد.')).toBeVisible();
  const group = page.locator('details#f-itnab');
  await expect(group).toHaveAttribute('open', '');
  await expect(group.locator('summary')).toContainText('الإطناب');
  // what the device is, in a scholar's words, with book and page
  await expect(group.locator('.definition figcaption')).toHaveText(/^تعريفه عند ابن عثيمين، في «شرح البلاغة من كتاب قواعد اللغة العربية»، الصفحة [٠-٩]+:$/);
  await expect(group.locator('.definition blockquote')).toHaveText(deviceById.get('itnab')!.definition!.quote);
  await expect(group.locator('a[href="/2/255#e0"]')).toBeAttached();
});
