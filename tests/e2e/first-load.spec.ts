// The bytes each main screen loads before its main content is on screen (ADR 0021): at most 60 KB of JavaScript and
// 20 KB of CSS, gzip. A first visit (no service worker, empty cache). Unlike the timings in budgets.spec.ts, these do
// not depend on the machine, so they are checked on every push. A change that adds to a screen's first load needs a
// saving elsewhere, or its own code loaded after the first frame.
import { expect, test } from '@playwright/test';
import { firstLoadBytes, mainScreens, readyAt, watchReady } from './helpers.ts';

test.skip(({ browserName }) => browserName !== 'chromium', 'the bytes are the same in every browser');

const screens = mainScreens();
const kb = (n: number) => (n / 1024).toFixed(1);

for (const p of screens) {
  test(`first load: ${p.name} fetches at most 60 KB of JavaScript and 20 KB of CSS`, async ({ browser }) => {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    // the first visit over, so home shows no note
    await context.addInitScript(() => localStorage.setItem('tibyan:welcomed', '1'));
    const page = await context.newPage();
    await watchReady(page, [p.ready]);
    await page.goto(p.url);
    await page.locator(p.ready).first().waitFor();
    const bytes = await firstLoadBytes(page, await readyAt(page, p.ready));
    await context.close();
    console.log(`[first load] ${p.name}: JS ${kb(bytes.js)} KB gz, CSS ${kb(bytes.css)} KB gz`);
    expect.soft(bytes.js, 'first-load JS (gzip)').toBeLessThanOrEqual(60 * 1024);
    expect.soft(bytes.css, 'first-load CSS (gzip)').toBeLessThanOrEqual(20 * 1024);
  });
}
