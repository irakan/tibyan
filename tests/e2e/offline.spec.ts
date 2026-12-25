import { expect, test } from '@playwright/test';
import { readerReady } from './helpers.ts';

test('after one visit the app opens offline, and says what needs a connection', async ({ page, context }) => {
  await page.goto('/');
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  await page.goto('/1');
  await readerReady(page);
  await page.goto('/1/1'); // the explanation and its sources are cached as they are read

  await context.setOffline(true);
  await page.goto('/1');
  await readerReady(page);
  await expect(page.getByRole('status')).toContainText('دون اتصال');
  await page.goto('/1/1');
  await expect(page.locator('.panel .summary')).toBeVisible();
  await expect(page.locator('.panel .hw-row')).toBeVisible();
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'الإعدادات' })).toBeVisible();
  await page.goto('/3');
  await expect(page.getByText('هذه السورة غير محفوظة على الجهاز')).toBeVisible();
  await context.setOffline(false);
});
