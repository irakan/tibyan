// No route is wider than a phone: nothing overflows sideways at 320px or 390px (light, RTL).
import { expect, test } from '@playwright/test';
import { commonWord, unpreparedVerse } from './helpers.ts';

// every screen, with a search that has many results and one that jumps to a verse
const routes = [
  '/',
  '/welcome',
  '/welcome/2',
  '/1',
  '/2?a=255',
  '/2/255',
  `/2/${unpreparedVerse()}`,
  '/2/intro',
  '/search',
  `/search?q=${encodeURIComponent(commonWord())}`,
  '/search?q=2:255',
  '/settings',
  '/method',
];

for (const width of [320, 390]) {
  for (const url of routes) {
    test(`${url} fits ${width}px without sideways scrolling`, async ({ page }) => {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(url);
      await page.waitForLoadState('networkidle');
      await page.evaluate(() => document.fonts.ready);
      const size = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(size.scroll).toBeLessThanOrEqual(size.client);
    });
  }
}
