import { expect, test } from '@playwright/test';

test('«فهمتُها» marks progress, can be undone, and bookmarks appear on the home page', async ({ page }) => {
  await page.goto('/2/255');
  const panel = page.locator('.panel');
  // the bottom bar's «فهمتُها» and the one at the end of the explanation are one state
  const bar = panel.locator('.bbar').getByRole('button', { name: /فهمتُها/ });
  const end = panel.locator('#done .understood');
  await bar.click();
  await expect(bar).toHaveAttribute('aria-pressed', 'true');
  await expect(end).toHaveAttribute('aria-pressed', 'true');
  // «سُجّلت», with «تراجع» for a few seconds
  const toast = panel.locator('.toast');
  await expect(toast).toContainText('سُجّلت');
  await expect(panel.locator('[role="status"]')).toHaveText('سُجّلت');
  await toast.getByRole('button', { name: 'تراجع' }).click();
  await expect(bar).toHaveAttribute('aria-pressed', 'false');
  await end.click();
  await expect(bar).toHaveAttribute('aria-pressed', 'true');
  await panel.getByRole('button', { name: 'أضف الآية إلى المفضّلة' }).click();
  await expect(panel.getByRole('button', { name: 'أضف الآية إلى المفضّلة' })).toHaveAttribute('aria-pressed', 'true');

  await page.goto('/');
  await expect(page.locator('.whole')).toContainText('تقدّمك: ١ من ٢٩٣ آية مشروحة');
  await expect(page.locator('a.srow[href="/2"] .status')).toHaveText('مفهومة: ١ من ٢٨٦');
  await expect(page.locator('a.srow[href="/1"] .status')).toHaveText('');
  // the saved verse, with its words (the Throne Verse is long: up to a pause sign, labelled a part)
  const saved = page.locator('.saved');
  await expect(saved.locator('.ref')).toContainText('البقرة، من الآية ٢٥٥');
  await expect(saved.locator('.vs')).toContainText('…');
  await saved.getByRole('link').first().click();
  await expect(page).toHaveURL(/\/2\/255$/);

  await page
    .locator('.panel .bbar')
    .getByRole('button', { name: /فهمتُها/ })
    .click();
  await page.goto('/');
  await expect(page.locator('.whole')).toContainText('يظهر تقدّمك هنا حين تضغط «فهمتُها»');
});

test('export and import progress', async ({ page }) => {
  await page.goto('/1/1');
  const understood = page.locator('.panel #done .understood');
  await understood.click();
  await expect(understood).toHaveAttribute('aria-pressed', 'true'); // shown once saved
  await page.goto('/settings');
  const download = page.waitForEvent('download');
  await page.getByRole('button', { name: 'احفظ تقدّمك في ملف' }).click();
  const file = await (await download).path();

  await page.evaluate(() => indexedDB.deleteDatabase('tibyan'));
  await page.reload();
  await page.locator('input[type=file]').setInputFiles(file);
  await expect(page.locator('.message')).toContainText('(١ من الآيات المفهومة');
  await page.goto('/');
  await expect(page.locator('.whole')).toContainText('تقدّمك: ١ من ٢٩٣ آية مشروحة');
});

test('«امسح التقدّم» asks first, then unmarks every verse understood and keeps the saved ones', async ({ page }) => {
  await page.goto('/1/1');
  await page.locator('.panel #done .understood').click();
  await expect(page.locator('.panel #done .understood')).toHaveAttribute('aria-pressed', 'true');
  await page.getByRole('button', { name: 'أضف الآية إلى المفضّلة' }).click();
  // saved on the device before the page changes (the button says so only after the save)
  await expect(page.getByRole('button', { name: 'أضف الآية إلى المفضّلة' })).toHaveAttribute('aria-pressed', 'true');
  await page.goto('/settings');
  await expect(page.getByText('تقدّمك حتى الآن: آية واحدة من ٢٩٣ آية مشروحة.')).toBeVisible();
  await page.getByRole('button', { name: 'امسح التقدّم' }).click();
  const sheet = page.getByRole('dialog', { name: 'مسح التقدّم' });
  await expect(sheet).toContainText('تبقى المفضّلة والإعدادات.');
  // «تراجع» changes nothing
  await sheet.getByRole('button', { name: 'تراجع' }).click();
  await expect(page.getByText('تقدّمك حتى الآن: آية واحدة من ٢٩٣ آية مشروحة.')).toBeVisible();
  await page.getByRole('button', { name: 'امسح التقدّم' }).click();
  await sheet.getByRole('button', { name: 'امسح', exact: true }).click();
  await expect(page.locator('.message')).toHaveText('مُسح التقدّم.');
  await expect(page.getByRole('button', { name: 'امسح التقدّم' })).toBeDisabled();
  // it stays cleared, and the saved verse stays saved
  await page.goto('/');
  await expect(page.locator('.whole')).toContainText('يظهر تقدّمك هنا حين تضغط «فهمتُها»');
  await expect(page.locator('.saved .ref')).toContainText('الفاتحة ١');
});
