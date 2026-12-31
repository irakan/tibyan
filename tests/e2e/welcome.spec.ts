// A first visit goes straight to home, which shows a one-line note until it is closed or «كيف يعمل تبيان» is opened.
// «كيف يعمل تبيان» is two short screens, opened only when asked for, from home and settings.
import { expect, test } from '@playwright/test';
import { AI_DIFFERENCE } from '../../src/lib/content/ai-difference.ts';
import { builtVerse } from './helpers.ts';

const NOTE = 'يجمع تبيان كلام العلماء في الآية من كتبهم في شرح واحد، بعبارة الذكاء الاصطناعي، ولكل جملة فيه مصدرها: نصوص الكتب بحروفها.';

test.describe('a first visit', () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test('opens home, not a tutorial, with a note on who wrote the wording and where each sentence comes from', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('a.continue')).toBeVisible();
    const note = page.locator('.first-note');
    await expect(note).toBeVisible();
    await expect(note).toContainText(NOTE);
    await expect(note.getByRole('link', { name: 'كيف يعمل تبيان' })).toHaveAttribute('href', '/welcome');
  });

  test('closing the note keeps it closed', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'أغلق هذه الملاحظة' }).click();
    await expect(page.locator('.first-note')).toBeHidden();
    await page.reload();
    await expect(page.locator('.first-note')).toBeHidden();
  });

  test('the note leads to «كيف يعمل تبيان»: a real verse page, who wrote the wording, and where it comes from', async ({ page }) => {
    await page.goto('/');
    await page.locator('.first-note').getByRole('link', { name: 'كيف يعمل تبيان' }).click();
    await expect(page).toHaveURL(/\/welcome$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('فهم القرآن آيةً بعد آية، من كتب العلماء.');
    await expect(page.locator('.wl-p.ink')).toHaveText('الشرح بعبارة الذكاء الاصطناعي، أُخذ من كتب العلماء. اضغط أي جملة لترى نصوص الكتب التي أُخذت منها.');
    // al-Fatiha 5 in three parts: the verse with its hard words, the first summary sentence, its first two questions
    const demo = page.getByRole('figure', { name: /صفحة آية/ });
    await expect(demo.locator('.wl-verse')).toContainText('۝٥');
    await expect(demo.locator('.hw-row')).toContainText('معاني الكلمات:');
    await expect(demo.locator('.wl-sum')).not.toBeEmpty();
    const v = builtVerse<{ points: unknown[]; lessons: unknown[]; eloquence: unknown[] }>(1, 5);
    await expect(demo.locator('.wl-qs li')).toHaveCount(Math.min(2, v.points.length + v.lessons.length + v.eloquence.length));

    await page.getByRole('link', { name: 'التالي' }).click();
    await expect(page).toHaveURL(/\/welcome\/2$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('من أين يأتي الشرح');
    // how this differs from asking an AI about the verse
    await expect(page.locator('.wl-vs')).toHaveText(AI_DIFFERENCE);
    // one real sentence and every quote under it, each with its book and page
    const card = page.getByRole('figure', { name: /جملة من الشرح/ });
    const sentence = builtVerse<{ summary: { cites: unknown[] }[] }>(1, 5).summary[0]!;
    await expect(card.locator('blockquote')).toHaveCount(sentence.cites.length);
    for (const b of await card.locator('.src b').all()) await expect(b).not.toBeEmpty();
    await expect(page.locator('.wl-books')).toContainText('ومن كتب فاضل السامرائي يُؤخذ ما يخص اختيار الألفاظ وحده');
    await expect(page.getByRole('link', { name: 'اعرض الكتب كلها' })).toHaveAttribute('href', '/method#books');

    // having read it, home no longer shows the note, now or after a reload
    await page.getByRole('link', { name: 'ابدأ القراءة' }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.locator('.first-note')).toBeHidden();
    await page.reload();
    await expect(page.locator('.first-note')).toBeHidden();
  });

  test('a deep link is never interrupted, and someone who has used the app sees no note', async ({ page }) => {
    await page.goto('/2/255');
    await expect(page).toHaveURL(/\/2\/255$/);
    await page.evaluate(() => localStorage.setItem('tibyan:settings', JSON.stringify({ theme: 'dark' })));
    await page.goto('/');
    await expect(page.locator('.first-note')).toBeHidden();
  });
});

test('home and settings always link to «كيف يعمل تبيان»', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.first-note')).toBeHidden();
  await expect(page.locator('nav.tools').getByRole('link', { name: 'كيف يعمل تبيان' })).toHaveAttribute('href', '/welcome');
  await page.goto('/settings');
  await expect(page.getByRole('link', { name: 'كيف يعمل تبيان' })).toHaveAttribute('href', '/welcome');
});
