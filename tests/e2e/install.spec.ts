// Installing the app (install.svelte.ts): a button on home's bar only where the browser offers to install, which opens
// the browser's own dialog and is gone once the app is installed; Settings says how on every device.
import { expect, test, type Page } from '@playwright/test';

/** What Chrome, Samsung Internet and Brave do when the app can be installed: a «beforeinstallprompt» event. */
async function offerInstall(page: Page, outcome: 'accepted' | 'dismissed') {
  await page.evaluate((choice) => {
    const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & Record<string, unknown>;
    e.prompt = async () => {
      (window as unknown as Record<string, number>).prompted = ((window as unknown as Record<string, number>).prompted ?? 0) + 1;
    };
    e.userChoice = Promise.resolve({ outcome: choice });
    dispatchEvent(e);
  }, outcome);
}

/** the bar's button (Settings has its own, «ثبّت التطبيق») */
const button = (page: Page) => page.getByRole('banner').getByRole('button', { name: 'تثبيت' });

test('no install button where the browser does not offer to install; Settings points to its menu', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'الوضع الداكن' })).toBeVisible();
  await expect(button(page)).toHaveCount(0);
  await page.goto('/settings');
  await expect(page.locator('[aria-labelledby="s-install"]')).toContainText('من قائمة المتصفح، اختر «تثبيت التطبيق»');
});

test('where the browser offers it, the button opens its dialog, and is gone once the app is installed', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'الوضع الداكن' })).toBeVisible();
  await offerInstall(page, 'accepted');
  await button(page).click();
  expect(await page.evaluate(() => (window as unknown as Record<string, number>).prompted)).toBe(1);
  await expect(button(page)).toHaveCount(0);
  await page.getByRole('banner').getByRole('link', { name: 'الإعدادات' }).click();
  await expect(page.locator('[aria-labelledby="s-install"]')).toContainText('تبيان مثبّت على هذا الجهاز.');
});

test('declined: the button goes until the browser offers again; Settings offers it too', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('button', { name: 'الوضع الداكن' })).toBeVisible();
  await offerInstall(page, 'dismissed');
  await button(page).click();
  await expect(button(page)).toHaveCount(0);
  await offerInstall(page, 'dismissed');
  await expect(button(page)).toBeVisible();
  await page.getByRole('banner').getByRole('link', { name: 'الإعدادات' }).click();
  const section = page.locator('[aria-labelledby="s-install"]');
  await expect(section).toContainText('ليُفتح كأي تطبيق');
  await section.getByRole('button', { name: 'ثبّت التطبيق' }).click();
  expect(await page.evaluate(() => (window as unknown as Record<string, number>).prompted)).toBe(2);
});

test.describe('on an iPhone', () => {
  test.use({
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/19.0 Mobile/15E148 Safari/604.1',
  });
  test('Settings gives Safari’s steps', async ({ page }) => {
    await page.goto('/settings');
    await expect(page.locator('[aria-labelledby="s-install"]')).toContainText('في Safari: اضغط زر المشاركة، ثم اختر «إضافة إلى الشاشة الرئيسية».');
  });
});
