// Home (spec §7, UX 10): the way back to where you were, progress as counts and thin bars, the Quran by surah, juz'
// or page, the saved verses with their words.
import { expect, test } from '@playwright/test';

test("the Quran by surah, juz' or page, each with its progress; the tab chosen is kept", async ({ page }) => {
  await page.goto('/');
  // nothing understood yet: where the progress will show, and how; no «٠ من …» anywhere
  await expect(page.locator('.whole')).toContainText('يظهر تقدّمك هنا حين تضغط «فهمتُها»');
  await expect(page.locator('.list')).not.toContainText('٠ من');
  const rows = page.locator('.list a.srow');
  await expect(rows).toHaveCount(114);
  await expect(rows.nth(1)).toContainText('البقرة');
  await expect(rows.nth(1).locator('.status')).toHaveText('');
  await expect(rows.nth(1).locator('.pbar')).toHaveCount(1);
  await expect(rows.nth(1).locator('.meta')).toHaveText('مدنية · ٢٨٦ آية');
  // a surah not explained yet says so, with no count and no bar
  await expect(rows.nth(2).locator('.status')).toHaveText('لم يُعدّ الشرح بعد');
  await expect(rows.nth(2).locator('.pbar')).toHaveCount(0);

  await page.getByRole('button', { name: 'الأجزاء' }).click();
  await expect(page.getByRole('button', { name: 'الأجزاء' })).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(30);
  // juz' 1 to 3 hold explained verses (juz' 3 starts at al-Baqara 253), with no count until one is understood
  await expect(rows.first().locator('.status')).toHaveText('');
  await expect(rows.nth(2).locator('.pbar')).toHaveCount(1);
  await expect(rows.nth(3).locator('.status')).toHaveText('لم يُعدّ الشرح بعد');
  await expect(rows.nth(1).locator('.meta')).toHaveText('يبدأ من البقرة ١٤٢ · الصفحة ٢٢');
  await expect(rows.nth(1)).toHaveAttribute('href', '/2?a=142');

  await page.getByRole('button', { name: 'الصفحات' }).click();
  await expect(rows).toHaveCount(604);
  await expect(rows.nth(2)).toContainText('الصفحة ٣');
  await expect(rows.nth(2).locator('.meta')).toHaveText('تبدأ من البقرة ٦');
  await page.reload();
  await expect(page.getByRole('button', { name: 'الصفحات' })).toHaveAttribute('aria-pressed', 'true');
  await expect(rows).toHaveCount(604);
});

test('«تابع القراءة» goes back into the explanation left open, and on to the next verse once it is understood', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('.continue .label')).toHaveText('ابدأ القراءة');
  await expect(page.locator('a.continue')).toHaveAttribute('href', '/1');

  await page.goto('/2/5');
  await expect(page.locator('.panel .summary')).toBeVisible();
  // the place is kept once the page is idle
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem('tibyan:position') ?? 'null')?.ex)).toBe(true);
  await page.goto('/');
  const card = page.locator('a.continue');
  await expect(card.locator('.label')).toHaveText('تابع القراءة');
  await expect(card.locator('.where')).toHaveText('البقرة · الآية ٥');
  await expect(card).toHaveAttribute('href', /^\/2\/5(#[ple]\d+)?$/);
  // the verse's words, whole or up to a pause sign
  await expect(card.locator('.vs')).toContainText('۝٥');

  await page.goto('/2/5');
  await page.locator('.panel #done .understood').click();
  await expect(page.locator('.panel #done .understood')).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/');
  await expect(card).toHaveAttribute('href', '/2/6');
  await expect(card.locator('.where')).toHaveText('البقرة · الآية ٦');
});

test('the theme switch on the bar says its state and changes the theme', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await page.goto('/');
  const night = page.getByRole('button', { name: 'الوضع الداكن' });
  await expect(night).toHaveAttribute('aria-pressed', 'false');
  await night.click();
  await expect(night).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
});
