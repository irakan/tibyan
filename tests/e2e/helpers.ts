import { expect, type Locator, type Page, type Route } from '@playwright/test';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

/** The content the tests' build serves (the fixtures laid over content/). */
export const builtContent = path.resolve(import.meta.dirname, '..', '..', 'build-test', 'content');

/** A common word of the Quran, from the search text (never typed by hand): the third word of 2:3. */
export function commonWord(): string {
  const text = readFileSync(path.join(builtContent, 'search', 'tanzil-simple-clean.txt'), 'utf8');
  return text
    .split('\n')
    .find((l) => l.startsWith('2|3|'))!
    .split('|')[2]!
    .split(' ')[2]!;
}

/**
 * An al-Baqara verse with no explanation in the build, whose texts show each case of the originals view: a short
 * text (al-Muyassar, open), a long one (al-Tabari, a preview), Ibn Kathir as selected by al-Yasir. No explanation is
 * either no file or one kept as originals (status «originals», the pipeline's fallback when the checks fail, D36).
 * Al-Baqara is now explained whole, so the fixtures keep 2:42 as originals (tests/fixtures/content/verses/2/42.json).
 */
export function unpreparedVerse(): number {
  type Seg = { id: string; text: string; alsoIn?: unknown[] };
  const dir = path.join(builtContent, 'sources', '2');
  const unexplained = (a: number) => {
    const file = path.join(builtContent, 'verses', '2', `${a}.json`);
    return !existsSync(file) || (JSON.parse(readFileSync(file, 'utf8')) as { status: string }).status !== 'ready';
  };
  const verses = readdirSync(dir)
    .map((f) => Number(f.replace('.json', '')))
    .filter((a) => a > 0 && unexplained(a))
    .toSorted((x, y) => x - y);
  const a = verses.find((n) => {
    const segs = (JSON.parse(readFileSync(path.join(dir, `${n}.json`), 'utf8')) as { segments: Seg[] }).segments;
    const seg = (book: string) => segs.find((x) => x.id === `${book}:2:${n}`);
    return (seg('muyassar')?.text.length ?? 9999) <= 1200 && (seg('tabari')?.text.length ?? 0) > 1200 && seg('ibn-kathir')?.alsoIn?.length;
  });
  if (!a) throw new Error('no unprepared verse in al-Baqara with all three cases');
  return a;
}

/** Waits for the reader's text: the surah data and its font are in. */
export async function readerReady(page: Page): Promise<void> {
  await expect(page.locator('.flow-root .text .w').first()).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
}

/** The word keys currently in a highlight (CSS Custom Highlight API, or the attribute fallback), once each. */
export function highlighted(page: Page, name: 'recite' | 'explain'): Promise<string[]> {
  return page.evaluate((n) => {
    const els: Element[] = [];
    const h = 'highlights' in CSS ? CSS.highlights.get(n) : undefined;
    if (h) for (const r of h) els.push(r.startContainer as Element);
    els.push(...document.querySelectorAll(`[data-hl-${n}]`));
    // ids are `${display}${s}:${a}:${p}`: drop the display letter
    return [...new Set(els.map((el) => el.id.slice(1)))];
  }, name);
}

/** A silent WAV of `seconds`, standing in for a recitation file. */
export function silentWav(seconds: number): Buffer {
  const rate = 8000;
  const n = rate * seconds;
  const b = Buffer.alloc(44 + n, 0x80);
  b.write('RIFF', 0);
  b.writeUInt32LE(36 + n, 4);
  b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write('data', 36);
  b.writeUInt32LE(n, 40);
  return b;
}

/**
 * Serves a recitation file with range support, as audio hosts do, so the player can seek. An open-ended range gets
 * at most 64 KB (a server may answer with less than asked; the browser asks for the rest): a real host streams
 * the file in small pieces, and a fulfilled route would otherwise hand the page the whole file in one task.
 */
export function fulfillAudio(route: Route, body: Buffer): Promise<void> {
  const headers: Record<string, string> = { 'access-control-allow-origin': '*', 'accept-ranges': 'bytes', 'content-type': 'audio/wav' };
  const range = /bytes=(\d+)-(\d*)/.exec(route.request().headers()['range'] ?? '');
  if (!range) return route.fulfill({ status: 200, headers, body });
  const start = Number(range[1]);
  const end = range[2] ? Number(range[2]) : Math.min(body.length, start + 64 * 1024) - 1;
  headers['content-range'] = `bytes ${start}-${end}/${body.length}`;
  return route.fulfill({ status: 206, headers, body: body.subarray(start, end + 1) });
}

/** Taps a run of inline text where a reader would: on its first line, after bringing it to mid-screen. */
export async function tapInline(page: Page, target: Locator): Promise<void> {
  await target.evaluate((el) => el.scrollIntoView({ block: 'center' }));
  const box = await target.evaluate((el) => {
    const r = el.getClientRects()[0]!;
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  });
  await page.mouse.click(box.x, box.y);
}

type BuiltPoint = { q: string; kind: string; views?: unknown[] };
type BuiltVerse = {
  status: string;
  points: BuiltPoint[];
  lessons: BuiltPoint[];
  connections: { previous?: unknown[] };
  hardWords: { words: [number, number] }[];
};

/** Every ready verse explanation in the build, in mushaf order: the tests pick their cases from the data. */
function readyVerses(): { s: number; a: number; v: BuiltVerse }[] {
  const dir = path.join(builtContent, 'verses');
  return readdirSync(dir)
    .flatMap((s) => readdirSync(path.join(dir, s)).map((f) => ({ s: Number(s), a: Number(f.replace('.json', '')) })))
    .map(({ s, a }) => ({ s, a, v: JSON.parse(readFileSync(path.join(dir, String(s), `${a}.json`), 'utf8')) as BuiltVerse }))
    .filter((x) => x.v.status === 'ready' && x.a > 0)
    .toSorted((x, y) => x.s - y.s || x.a - y.a);
}

/** A verse long enough to fold (more than 14 points and lessons: outline.ts), with a disagreement among its points. */
export function longVerse(): { s: number; a: number; points: number; lessons: number } {
  const x = readyVerses().find(({ v }) => v.points.length + v.lessons.length > 14 && v.points.some((p) => p.views?.length));
  if (!x) throw new Error('no long verse in the build');
  return { s: x.s, a: x.a, points: x.v.points.length, lessons: x.v.lessons.length };
}

/** A verse that continues the one before it (its «صلتها بما قبلها» lead-in). */
export function leadVerse(): { s: number; a: number } {
  const x = readyVerses().find(({ v }) => v.connections.previous?.length);
  if (!x) throw new Error('no verse with a lead-in in the build');
  return { s: x.s, a: x.a };
}

/** A hard word of a short verse whose meaning a disagreement point is about: the point's heading quotes it. */
export function disputedWord(): { s: number; a: number; p: number; point: string } {
  for (const { s, a, v } of readyVerses()) {
    if (v.points.length + v.lessons.length > 14) continue;
    const hard = new Set(v.hardWords.flatMap((h) => Array.from({ length: h.words[1] - h.words[0] + 1 }, (_, i) => h.words[0] + i)));
    for (const [i, pt] of v.points.entries()) {
      if (!pt.views?.length) continue;
      for (const m of pt.q.matchAll(/⟦(\d+):(\d+):(\d+)(?:-(\d+))?⟧/g)) {
        if (Number(m[1]) !== s || Number(m[2]) !== a) continue;
        for (let p = Number(m[3]); p <= Number(m[4] ?? m[3]); p++) if (hard.has(p)) return { s, a, p, point: `p${i}` };
      }
    }
  }
  throw new Error('no disputed hard word in the build');
}

/** A tag's verses in the build (fihris), for a verse with a reason for revelation. */
export function reasonVerse(): { s: number; a: number; point: string } {
  const x = readyVerses().find(({ v }) => v.points.some((p) => p.kind === 'reason'));
  if (!x) throw new Error('no verse with a reason for revelation in the build');
  return { s: x.s, a: x.a, point: `p${x.v.points.findIndex((p) => p.kind === 'reason')}` };
}

/** The test data's verse file, as built (fixture or real). */
export function builtVerse<T = unknown>(s: number, a: number): T {
  return JSON.parse(readFileSync(path.join(builtContent, 'verses', String(s), `${a}.json`), 'utf8')) as T;
}

/** An element id with its colons escaped for CSS (`#x2:255:3`). */
export const idSel = (id: string) => `#${id.replaceAll(':', '\\:')}`;

/** A person card (content/people.json). */
export type Person = { id: string; name: string; honorific?: string; full: string; aliases: string[]; kind: string; card: string; source: string };
type PeopleVerse = { status: string; summary: { text: string }[]; points: { views?: { holders: string[] }[] }[] };

function peopleData(): { people: Person[]; ready: { s: number; a: number; v: PeopleVerse }[] } {
  const people = JSON.parse(readFileSync(path.join(builtContent, 'people.json'), 'utf8')) as Person[];
  const ready = (readyVerses() as unknown as { s: number; a: number; v: PeopleVerse }[]).filter((x) => x.v.summary);
  return { people, ready };
}

/** A Companion the writer marked in a verse's summary (⟦n:id⟧…⟦/n⟧, D92), with the words as written. */
export function companionInSummary(): { s: number; a: number; alias: string; person: Person } {
  const { people, ready } = peopleData();
  const byId = new Map(people.map((p) => [p.id, p]));
  for (const { s, a, v } of ready) {
    const text = v.summary.map((x) => x.text).join(' ');
    for (const m of text.matchAll(/⟦n:([a-z0-9-]+)⟧([^⟦]+)⟦\/n⟧/g)) {
      const person = byId.get(m[1]!);
      if (person?.kind === 'companion') return { s, a, alias: m[2]!, person };
    }
  }
  throw new Error('no Companion marked in a summary in the build');
}

/** A «قال به» holder whose card is a Companion's, found as the app finds it (people.ts `holder`): the longest alias
 *  the holder is, or starts with. */
export function holderWithCard(): { s: number; a: number; h: string; person: Person } {
  const { people, ready } = peopleData();
  const aliasOf = new Map<string, Person>();
  for (const p of people) for (const x of p.aliases) if (!aliasOf.has(x)) aliasOf.set(x, p);
  const longestFirst = [...aliasOf.keys()].toSorted((x, y) => y.length - x.length);
  const cardFor = (h: string) => {
    const t = h.replace(/^الإمام /, '');
    const x = longestFirst.find((y) => t === y || t.startsWith(`${y} `));
    return x ? aliasOf.get(x) : undefined;
  };
  for (const { s, a, v } of ready)
    for (const p of v.points)
      for (const view of p.views ?? [])
        for (const h of view.holders) {
          const person = cardFor(h);
          if (person?.kind === 'companion') return { s, a, h, person };
        }
  throw new Error('no holder with a card in the build');
}

/** A view whose one holder is also its one chooser, in a point of three views or more (so it has a row in the map). */
export function heldAndChosenView(): { s: number; a: number; point: string; view: string; name: string } {
  type V = { holders: string[]; preferredBy?: string[] };
  for (const { s, a, v } of readyVerses())
    for (const [i, p] of v.points.entries()) {
      const views = (p.views ?? []) as V[];
      if (views.length < 3) continue;
      const j = views.findIndex((w) => w.holders.length === 1 && w.preferredBy?.length === 1 && w.holders[0] === w.preferredBy[0]);
      if (j >= 0) return { s, a, point: `p${i}`, view: `p${i}-v${j}`, name: views[j]!.holders[0]! };
    }
  throw new Error('no view held and chosen by one person in the build');
}

type CiteVerse = { status: string; summary: { cites: { seg: string; full?: true }[] }[]; points: { views?: { holders: string[] }[] }[] };

/** A verse whose summary has a sentence quoting Ibn Kathir (quoted from «اليسير في اختصار تفسير ابن كثير»), short enough
 *  that its points are open, and that sentence's id. */
export function ibnKathirInSummary(): { s: number; a: number; sentence: string } {
  for (const { s, a, v } of readyVerses() as unknown as { s: number; a: number; v: CiteVerse }[]) {
    const i = v.summary.findIndex((x) => x.cites.some((c) => c.seg.startsWith('ibn-kathir:') && !c.full));
    if (i >= 0 && s === 2) return { s, a, sentence: `s${i}` };
  }
  throw new Error('no summary quoting Ibn Kathir in the build');
}

/** A disagreement one of whose views «التفسير الميسر» holds, as a book (the holder key «الميسر»). */
export function bookHolderView(): { s: number; a: number; point: string } {
  for (const { s, a, v } of readyVerses() as unknown as { s: number; a: number; v: CiteVerse }[]) {
    const i = v.points.findIndex((p) => p.views?.some((w) => w.holders.includes('الميسر')));
    if (i >= 0) return { s, a, point: `p${i}` };
  }
  throw new Error('no view held by «التفسير الميسر» in the build');
}

/**
 * The main screens whose first load is held under 60 KB of JavaScript and 20 KB of CSS (ADR 0021), each with what
 * shows its main content: checked on every push (first-load.spec.ts) and timed locally (budgets.spec.ts).
 */
export function mainScreens(): { name: string; url: string; ready: string; quranFont: boolean }[] {
  const long = longVerse();
  return [
    { name: 'home', url: '/', ready: '.list .srow', quranFont: false },
    { name: 'reader (al-Baqara)', url: '/2', ready: '.flow-root .text .w', quranFont: true },
    { name: 'explanation (2:255)', url: '/2/255', ready: '.panel .verse', quranFont: true },
    // a long verse, folded to its questions (D68): its layout must hold as the folded sections arrive
    { name: `long explanation (${long.s}:${long.a})`, url: `/${long.s}/${long.a}`, ready: '.panel .verse', quranFont: true },
    { name: 'index', url: '/fihris', ready: '.fihris .f-row', quranFont: false },
  ];
}

/** Records, in the page, the first frame in which each selector is present (`window.tibyanReady`). */
export async function watchReady(page: Page, selectors: string[]): Promise<void> {
  await page.addInitScript((list: string[]) => {
    const ready: Record<string, number> = {};
    (window as unknown as { tibyanReady: Record<string, number> }).tibyanReady = ready;
    const poll = () => {
      for (const sel of list) if (!(sel in ready) && document.querySelector(sel)) ready[sel] = performance.now();
      if (Object.keys(ready).length < list.length && performance.now() < 15_000) requestAnimationFrame(poll);
    };
    requestAnimationFrame(poll);
  }, selectors);
}

/** When `selector` first appeared (ms since navigation), as watchReady saw it; now if it was not watched. */
export function readyAt(page: Page, selector: string): Promise<number> {
  return page.evaluate((sel) => (window as unknown as { tibyanReady?: Record<string, number> }).tibyanReady?.[sel] ?? performance.now(), selector);
}

/**
 * The gzip bytes of the JavaScript and CSS a page fetched before `until` (ms since navigation): what it needed to
 * show its main content. Read from the build's own files, so it does not depend on the network: the same files are
 * fetched before the content on a fast machine and a throttled phone.
 */
export async function firstLoadBytes(page: Page, until: number): Promise<{ js: number; css: number }> {
  const buildDir = path.resolve(import.meta.dirname, '..', '..', 'build-test');
  const urls = await page.evaluate(
    (t) =>
      performance
        .getEntriesByType('resource')
        .filter((e) => e.startTime <= t)
        .map((e) => new URL(e.name).pathname),
    until,
  );
  let js = 0;
  let css = 0;
  for (const u of new Set(urls)) {
    if (!/\.(js|css)$/.test(u) || u === '/service-worker.js') continue;
    const size = gzipSync(readFileSync(path.join(buildDir, u)), { level: 9 }).length;
    if (u.endsWith('.js')) js += size;
    else css += size;
  }
  return { js, css };
}
