// What a shared link shows (WhatsApp, Telegram, X): the og: tags in every page, the reader's shell included, and their
// picture (static/og.png, written by pipeline/tools/og-image.ts).
import { expect, test } from '@playwright/test';
import { appDescription, appNamePlain, appTagline, siteUrl } from '../../src/lib/config.ts';

for (const path of ['/', '/2/255']) {
  test(`a link to ${path} carries the name, the description and the picture`, async ({ page }) => {
    await page.goto(path);
    const meta = (key: string) => page.locator(`meta[property="${key}"], meta[name="${key}"]`).getAttribute('content');
    expect(await meta('og:title')).toBe(`${appNamePlain}: ${appTagline}`);
    expect(await meta('og:description')).toBe(appDescription);
    expect(await meta('og:image')).toBe(`${siteUrl}/og.png`);
    expect(await meta('twitter:card')).toBe('summary_large_image');
  });
}

test('the picture is served, 1200 × 630', async ({ request }) => {
  const res = await request.get('/og.png');
  expect(res.status()).toBe(200);
  expect(res.headers()['content-type']).toBe('image/png');
  const png = await res.body();
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630]);
});
