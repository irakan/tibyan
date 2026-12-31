// Accessibility: axe-core (WCAG 2.2 A and AA, and its best practices) on every kind of screen, in light and dark,
// with the layers open too (sheets, the navigation, a folded point opened). A violation fails the test with the
// rule, the elements and how to fix it, so the screens stay clean as they change. Then what axe cannot see: the
// main flow by keyboard alone, reflow (a phone zoomed to 200%, the largest text) and reduced motion.
/* oxlint-disable no-await-in-loop -- one screen after another, on purpose */
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { builtVerse, longVerse, readerReady, unpreparedVerse } from './helpers.ts';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'];

async function audit(page: Page, what: string): Promise<void> {
  // let entrances and colour transitions finish: axe reads the colours as drawn (time-based ones only: a
  // scroll-driven animation, like the explanation bar's hairline, follows the scroll and never finishes)
  await page.evaluate(() =>
    Promise.all(
      document
        .getAnimations()
        .filter((a) => a.timeline === document.timeline)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const report = violations.map(
    (v) => `${v.id} (${v.impact}): ${v.help}\n${v.nodes.map((n) => `  ${n.target.join(' ')}\n    ${n.failureSummary?.replaceAll('\n', '\n    ')}`).join('\n')}`,
  );
  expect(report, `${what}\n${report.join('\n')}`).toEqual([]);
  // what axe leaves to roles: no control inside another (a summary holds its heading, never a button or a link)
  const nested = await page.evaluate(() =>
    [...document.querySelectorAll('a[href], button, input, select, textarea, summary, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => el.parentElement?.closest('a[href], button, summary, [role="button"], [role="link"]'))
      .map((el) => el.outerHTML.slice(0, 120)),
  );
  expect(nested, `${what}: a control inside another`).toEqual([]);
}

const screens: { name: string; url: string; ready: (page: Page) => Promise<void>; view?: 'page' }[] = [
  { name: 'home', url: '/', ready: (p) => p.locator('h1').first().waitFor() },
  { name: 'reader', url: '/2', ready: readerReady },
  { name: 'page view', url: '/2?a=255', view: 'page', ready: (p) => p.locator('.mushaf [data-w]').first().waitFor() },
  { name: 'explanation', url: '/2/255', ready: (p) => p.locator('.panel .glance').waitFor() },
  { name: 'long explanation', url: `/${longVerse().s}/${longVerse().a}`, ready: (p) => p.locator('.panel details.pt').first().waitFor() },
  { name: 'unprepared verse', url: `/2/${unpreparedVerse()}`, ready: (p) => p.locator('.panel [data-seg]').first().waitFor() },
  { name: 'intro', url: '/2/intro', ready: (p) => p.locator('#in-title').waitFor() },
  { name: 'index', url: '/fihris', ready: (p) => p.locator('.fihris .f-row').first().waitFor() },
  { name: 'index, a verse', url: '/fihris?s=2&a=255', ready: (p) => p.locator('.fihris .qs .f-q').first().waitFor() },
  { name: 'index by device', url: '/fihris?by=device&d=itnab', ready: (p) => p.locator('.definition blockquote').waitFor() },
  { name: 'index, the lists', url: '/fihris?by=list', ready: (p) => p.locator('.fihris .f-row').first().waitFor() },
  { name: 'index, a list', url: '/fihris?by=list&l=call&g=0', ready: (p) => p.locator('.fihris details.f-group[open] .f-q').first().waitFor() },
  { name: 'index, people and places', url: '/fihris?by=cards&l=place', ready: (p) => p.locator('.fihris details.f-group').first().waitFor() },
  { name: 'explanation, who lines', url: '/2/30', ready: (p) => p.locator('.panel .who .wl').first().waitFor() },
  { name: 'explanation, from a list', url: '/2/153?l=call&g=0', ready: (p) => p.locator('.panel .lbar').waitFor() },
  { name: 'method', url: '/method', ready: (p) => p.locator('h1').waitFor() },
  { name: 'search', url: '/search', ready: (p) => p.locator('input[type="search"]').waitFor() },
  {
    name: 'search results',
    url: `/search?q=${encodeURIComponent(explainedWord())}`,
    ready: (p) => p.getByRole('status').filter({ hasText: 'في الشرح' }).waitFor({ timeout: 30_000 }),
  },
  { name: 'welcome', url: '/welcome', ready: (p) => p.locator('.wl-qs li').first().waitFor() },
  { name: 'welcome 2', url: '/welcome/2', ready: (p) => p.locator('.quote').last().waitFor() },
  { name: 'settings', url: '/settings', ready: (p) => p.locator('h1').waitFor() },
  { name: 'not found', url: '/999', ready: (p) => p.locator('h1').waitFor() },
  { name: 'host’s not found', url: '/content/none.json', ready: (p) => p.locator('h1').waitFor() },
];

/** a word of the first summary sentence of 2:102 in the build: explanation text, for a search with results */
function explainedWord(): string {
  return builtVerse<{ summary: { text: string }[] }>(2, 102)
    .summary[0]!.text.split(/\s+/)
    .find((w) => /^[\u0621-\u064a]{5,}$/.test(w))!;
}

// a word of 2:255 from the search text itself, never typed here
async function searchWord(page: Page): Promise<string> {
  const text = await (await page.request.get('/content/search/tanzil-simple-clean.txt')).text();
  return text
    .split('\n')
    .find((l) => l.startsWith('2|255|'))!
    .split('|')[2]!
    .split(' ')[6]!;
}

for (const theme of ['light', 'dark'] as const) {
  test.describe(`${theme} theme`, () => {
    for (const s of screens) {
      test(`${s.name} has no accessibility violations`, async ({ page }) => {
        await page.emulateMedia({ colorScheme: theme });
        await page.addInitScript(([t, view]) => localStorage.setItem('tibyan:settings', JSON.stringify({ theme: t, ...(view ? { view } : {}) })), [
          theme,
          s.view,
        ] as const);
        await page.goto(s.url);
        await s.ready(page);
        await audit(page, `${s.name}, ${theme}`);
      });
    }

    test('search results have no accessibility violations', async ({ page }) => {
      await page.addInitScript((t) => localStorage.setItem('tibyan:settings', JSON.stringify({ theme: t })), theme);
      await page.goto(`/search?q=${encodeURIComponent(await searchWord(page))}`);
      await expect(page.locator('a.hit').first()).toBeVisible();
      await audit(page, `search results, ${theme}`);
    });

    test('the layers have no accessibility violations', async ({ page }) => {
      // thirteen scans one after another, each about 4 s on a busy machine: past the default 60 s, which it sat on
      test.setTimeout(150_000);
      await page.addInitScript((t) => localStorage.setItem('tibyan:settings', JSON.stringify({ theme: t })), theme);
      // the navigation sheet
      await page.goto('/2');
      await readerReady(page);
      await page.locator('.bar .where').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `navigation sheet, ${theme}`);
      await page.keyboard.press('Escape');

      // a source sheet and a folded point opened, on a long explanation
      const v = longVerse();
      await page.goto(`/${v.s}/${v.a}`);
      const panel = page.locator('.panel');
      await panel.locator('details.pt summary').first().click();
      await audit(page, `opened point, ${theme}`);
      await panel.locator('.src-line .ans').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `an answer's quotes, ${theme}`);
      await page.keyboard.press('Escape');
      await panel.locator('.summary .s').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `a sentence's quotes, ${theme}`);
      await page.keyboard.press('Escape');

      // a hard word's card, a term's card and a device's sheet
      await page.goto('/2/255');
      await panel.locator('.hw-row .hwb').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `word card, ${theme}`);
      await page.keyboard.press('Escape');
      await panel.locator('button.term').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `term card, ${theme}`);
      await page.keyboard.press('Escape');
      await page.goto('/2/1');
      await panel.locator('button.dev').first().click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `device sheet, ${theme}`);
      await page.keyboard.press('Escape');

      // the knowledge layer: what is left unnamed, folded and opened; its explainer; a place, a group, a story
      await page.goto('/2/73#p2');
      const fold = panel.locator('#p2 details.ufold');
      await fold.locator(':scope > summary').click();
      await expect(fold).toHaveAttribute('open', '');
      await audit(page, `unnamed views opened, ${theme}`);
      await panel.locator('#p2 .xp-b').click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await audit(page, `explainer card, ${theme}`);
      await page.keyboard.press('Escape');
      await page.goto('/2/158');
      await panel.locator('.verse .hw', { hasText: 'ٱلْبَيْتَ' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'عن هذا المكان' }).click();
      await expect(page.getByRole('dialog')).toHaveAccessibleName('الكعبة');
      await audit(page, `place card, ${theme}`);
      await page.keyboard.press('Escape');
      await page.goto('/2/8');
      await panel.locator('.pn', { hasText: 'المنافقين' }).first().click();
      await expect(page.getByRole('dialog')).toHaveAccessibleName('المنافقون');
      await audit(page, `group card, ${theme}`);
      await page.keyboard.press('Escape');
      await page.goto('/2/69');
      await panel.locator('.who button', { hasText: 'قصة البقرة' }).click();
      await expect(page.getByRole('dialog')).toHaveAccessibleName('قصة البقرة');
      await audit(page, `story card, ${theme}`);
      await page.keyboard.press('Escape');
    });
  });
}

/** Tab (at most `max` times) until the focused element matches; fails if it never does. */
async function tabTo(page: Page, selector: string, max = 80): Promise<void> {
  for (let i = 0; i < max; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate((sel) => document.activeElement?.matches(sel) ?? false, selector)) return;
  }
  throw new Error(`Tab never reached ${selector}`);
}

/** The focused element draws a focus ring (the app's own, 3px). */
async function ringed(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const el = document.activeElement;
    if (!el || el === document.body) return false;
    const cs = getComputedStyle(el);
    return el.matches(':focus-visible') && cs.outlineStyle !== 'none' && Number.parseFloat(cs.outlineWidth) >= 2;
  });
}

test('the main flow works by keyboard alone, focus always visible and returned', async ({ page }) => {
  // a long walk, one key at a time (about 40 s on a quiet machine)
  test.setTimeout(120_000);
  await page.goto('/');
  await page.locator('h1').first().waitFor();
  // the first stop is the skip link
  await page.keyboard.press('Tab');
  await expect(page.locator('a.skip')).toBeFocused();
  expect(await ringed(page)).toBe(true);

  // home → a surah
  await tabTo(page, 'a[href="/2"]');
  expect(await ringed(page)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/2$/);
  await readerReady(page);

  // the bar comes first, then the view switch, then the text: each verse is a link to its explanation
  await tabTo(page, '.bar .where');
  await tabTo(page, 'a.v');
  expect(await ringed(page)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/2\/1$/);
  await expect(page.locator('#ex-title')).toBeFocused();

  // a sheet: focus goes in, Escape closes it, and focus comes back to what opened it
  // (the words of the verse are not stops: the row under it is, spec §2)
  await tabTo(page, '.panel .hw-row .hwb');
  expect(await ringed(page)).toBe(true);
  await tabTo(page, '.panel .src-line .bk');
  expect(await ringed(page)).toBe(true);
  await page.keyboard.press('Enter');
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  expect(await page.evaluate(() => document.activeElement?.closest('dialog[open]') !== null)).toBe(true);
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(page.locator('.panel .src-line .bk').first()).toBeFocused();
  await expect(page).toHaveURL(/\/2\/1$/);

  // «فهمتُها», then the next verse
  await tabTo(page, '#done .understood', 200);
  expect(await ringed(page)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.locator('#done .understood')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#done .understood')).toBeFocused();
  await tabTo(page, '.panel .step .next');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/2\/2$/);
  await expect(page.locator('#ex-title')).toBeFocused();

  // Escape goes back to the reader, focused on the number of the verse just read
  await page.keyboard.press('Escape');
  await expect(page).toHaveURL(/\/2\?a=2$/);
  await expect.poll(() => page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.v ?? '')).toBe('2:2');
  expect(await ringed(page)).toBe(true);
});

test('a phone zoomed to 200%, and the largest text, never scroll sideways', async ({ page }) => {
  const at = screens.filter((s) => !['long explanation', 'unprepared verse', 'host’s not found'].includes(s.name));
  // the widest word of the Quran (4:75), on screen
  at.push({ name: 'the widest word', url: '/4?a=75', ready: readerReady });
  for (const [width, scale] of [
    [206, 1],
    [320, 3],
  ] as const) {
    await page.setViewportSize({ width, height: 640 });
    for (const s of at) {
      await page.goto('/method');
      await page.evaluate(([sc, view]) => localStorage.setItem('tibyan:settings', JSON.stringify({ scale: sc, view: view ?? 'flow' })), [
        scale,
        s.view,
      ] as const);
      await page.goto(s.url);
      await s.ready(page);
      // the page, and the verse page's own scrolling panel
      const sideways = await page.evaluate(() =>
        Math.max(
          document.scrollingElement!.scrollWidth - document.documentElement.clientWidth,
          ...[...document.querySelectorAll('.panel')].map((p) => p.scrollWidth - p.clientWidth),
        ),
      );
      expect(sideways, `${s.name} at ${width}px, text ×${scale}`).toBeLessThanOrEqual(0);
    }
  }
});

test('with reduced motion, sheets and pages appear without moving', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/2');
  await readerReady(page);
  await page.locator('.bar .where').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((d) => Number.parseFloat(getComputedStyle(d).animationDuration) * 1000)).toBeLessThanOrEqual(1);
  await page.keyboard.press('Escape');
  await page.evaluate(() => localStorage.setItem('tibyan:settings', JSON.stringify({ view: 'page' })));
  await page.reload();
  await page.locator('.mushaf [data-w]').first().waitFor();
  expect(await page.locator('.spread').evaluate((el) => Number.parseFloat(getComputedStyle(el).transitionDuration) * 1000)).toBeLessThanOrEqual(1);
});

/** The focused element is drawn on top where it is: no bar or player hides it (WCAG 2.4.11). */
function unhidden(page: Page): Promise<string> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    // past the last control, focus leaves the page: nothing is focused, nothing hidden
    if (!el || el === document.body) return '';
    const r = el.getBoundingClientRect();
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return hit && (el.contains(hit) || hit.contains(el))
      ? ''
      : `${el.dataset.w ?? el.textContent} under ${hit?.closest('header, .player, nav')?.className ?? hit?.tagName}`;
  });
}

test('focus never lands under the bar or the player', async ({ page }) => {
  // some two hundred focus stops, each checked where it is drawn: room for a busy machine
  test.setTimeout(150_000);
  await page.route('**/*.mp3', (r) => r.abort());
  await page.goto('/2');
  await readerReady(page);
  await page.getByRole('button', { name: 'استمع' }).click();
  await expect(page.locator('.player')).toBeVisible();
  await tabTo(page, 'a.v');
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Tab');
    expect(await unhidden(page), `forward, stop ${i}`).toBe('');
  }
  for (let i = 0; i < 25; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await unhidden(page), `back, stop ${i}`).toBe('');
  }

  // the explanation's own bar, and the bottom bar: Tab to the end, then back up
  const v = longVerse();
  await page.goto(`/${v.s}/${v.a}`);
  await page.locator('.panel details.pt').first().waitFor();
  for (let i = 0; i < 40; i++) await page.keyboard.press('Tab');
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Shift+Tab');
    expect(await unhidden(page), `explanation, back, stop ${i}`).toBe('');
  }

  // an open question's answer, past the screen: its question sticks under the bar, and focus is never under it
  await page.locator('.panel details.pt summary').first().click();
  await page
    .locator('.panel details.pt')
    .first()
    .evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.locator('.panel').evaluate((el) => el.scrollBy(0, 300));
  for (let i = 0; i < 20; i++) {
    await page.keyboard.press('Tab');
    expect(await unhidden(page), `explanation, open question, stop ${i}`).toBe('');
  }

  // from 1100 px a recitation's controls stay over the explanation: one started in the reader, then a verse opened
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto('/2');
  await readerReady(page);
  await page.getByRole('button', { name: 'استمع' }).click();
  await expect(page.locator('.player')).toBeVisible();
  await page.locator('a.v').first().click();
  await expect(page).toHaveURL(/\/2\/1$/);
  await page.locator('.panel .summary').first().waitFor();
  await expect(page.locator('.player')).toBeVisible();
  await page.locator('#ex-title').focus();
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press('Tab');
    expect(await unhidden(page), `wide explanation, stop ${i}`).toBe('');
  }
});
