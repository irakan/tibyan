// What a verse's explanation holds, and the browse index built from it («الفهرس», /fihris, D64 and D68).
// Two paths here, all from checked content (nothing written by hand): by rhetorical device, and every question heading
// («الأسئلة»). Each entry links to the point itself (/2/30#p5), which opens there. The third path, «قوائم الآيات» (a
// reason for revelation, another reading, rulings, prayers, calls…), is the knowledge layer's lists (lists.ts), which
// replaced the tags this index once kept: a reason's label now follows al-Muharrar's verdict (labels.ts, K1).
// Built from the released verse files when the app is built (vite.content.ts) and served as small files
// (fihrisFiles): the counts, then a surah's verses, a verse's headings, a device's list, each loaded when opened. The
// questions are searched surah by surah (indexQuestions, searchQuestions), so a search never needs them all at once.
import type { DeviceId } from './devices.ts';
import type { Point, VerseContent } from './schema.ts';
import { normaliseLoose } from '../text/normalise.ts';
import { parseTokens, type QuranToken, type Token } from './tokens.ts';

/** A question heading in the index: its point's id in the verse (`p3`: /2/30#p3) and its words, the Quran words
 *  written in from the Quran data between ⟪ and ⟫, so the page draws them without loading any surah. */
export type FihrisItem = { id: string; q: string };
export type FihrisEntry = { key: string; items: FihrisItem[] };
export type Fihris = {
  verses: number;
  devices: Partial<Record<DeviceId, FihrisEntry[]>>;
  /** every question heading, by surah */
  questions: Record<number, FihrisEntry[]>;
};

/** The Quran words a token quotes (from the Quran data, never typed). */
export type Words = (t: QuranToken) => string;

/** A heading as plain text, its Quran tokens written out as ⟪words⟫ and its terms as their words. */
export function writeOut(q: string, words: Words): string {
  const run = (list: Token[]): string => list.map((t) => (t.kind === 'text' ? t.text : t.kind === 'quran' ? `⟪${words(t)}⟫` : run(t.children))).join('');
  return run(parseTokens(q));
}

export type Placed = { id: string; p: Point };

/** Every point of a verse with its id, in reading order. */
export function placed(c: Pick<VerseContent, 'points' | 'lessons' | 'eloquence'>): Placed[] {
  const of = (list: Point[], prefix: string) => list.map((p, i) => ({ id: `${prefix}${i}`, p }));
  return [...of(c.points, 'p'), ...of(c.lessons, 'l'), ...of(c.eloquence, 'e')];
}

/** The devices the eloquence section's points are labelled with, each with its points, in the order first met. */
export function verseDevices(c: VerseContent): Map<DeviceId, Placed[]> {
  const out = new Map<DeviceId, Placed[]>();
  for (const x of placed(c)) if (x.id.startsWith('e')) for (const d of x.p.device ?? []) out.set(d, [...(out.get(d) ?? []), x]);
  return out;
}

const order = (key: string) => {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return s * 1000 + a;
};

/** The browse index of these verses (finished ones only: an «originals» verse has no explanation to index). */
export function buildFihris(verses: VerseContent[], words: Words): Fihris {
  const index: Fihris = { verses: 0, devices: {}, questions: {} };
  const entry = (key: string, list: Placed[]): FihrisEntry => ({ key, items: list.map((x) => ({ id: x.id, q: writeOut(x.p.q, words) })) });
  const sorted = verses.filter((c) => c.status === 'ready').toSorted((x, y) => order(x.key) - order(y.key));
  for (const c of sorted) {
    index.verses++;
    for (const [d, list] of verseDevices(c)) (index.devices[d] ??= []).push(entry(c.key, list));
    (index.questions[Number(c.key.split(':')[0])] ??= []).push(entry(c.key, placed(c)));
  }
  return index;
}

/** A count of questions by section: the verses they are in, then «تفصيل المعاني» (p), «ما استنبطه العلماء من الآية» (l) and
 *  «ما قاله العلماء في ألفاظ الآية» (e), the sections a reader can narrow the index to. */
export type Sections = [verses: number, p: number, l: number, e: number];
/** A verse's row in its surah's list: its number, then its questions by section. */
export type VerseRow = [a: number, p: number, l: number, e: number];

/** The counts of the index: the browse page's first screen. `verses`: how many verses are explained (the counts
 *  are of those only, never of the whole Quran). `devices`: verses per device. `questions`: per surah, its explained
 *  verses and its headings by section. */
export type FihrisCounts = {
  verses: number;
  devices: Partial<Record<DeviceId, number>>;
  questions: Record<number, Sections>;
};

const bySection = (items: FihrisItem[]): [number, number, number] => {
  const n: [number, number, number] = [0, 0, 0];
  for (const x of items) n[x.id[0] === 'p' ? 0 : x.id[0] === 'l' ? 1 : 2]++;
  return n;
};

/**
 * The index as the files the app fetches, by path under /content/. Each screen loads only what it shows:
 * - fihris/index.json: the counts (the first screen);
 * - fihris/device/{id}.json: a device's verses and headings;
 * - fihris/rows/{surah}.json: a surah's explained verses with their counts (VerseRow), its list of verses;
 * - fihris/verse/{surah}-{verse}.json: one verse's headings, its own screen (flat, as every content group is);
 * - fihris/questions/{surah}.json: all of a surah's headings, for searching them.
 */
export function fihrisFiles(f: Fihris): Map<string, FihrisCounts | FihrisEntry[] | FihrisItem[] | VerseRow[]> {
  const count = <K extends string | number>(lists: Partial<Record<K, FihrisEntry[]>>) =>
    Object.fromEntries(Object.entries<FihrisEntry[] | undefined>(lists).map(([k, list]) => [k, list?.length ?? 0])) as Partial<Record<K, number>>;
  const questions: Record<number, Sections> = {};
  const files = new Map<string, FihrisCounts | FihrisEntry[] | FihrisItem[] | VerseRow[]>();
  files.set('fihris/index.json', { verses: f.verses, devices: count(f.devices), questions });
  for (const [d, list] of Object.entries(f.devices)) files.set(`fihris/device/${d}.json`, list);
  for (const [s, list] of Object.entries(f.questions)) {
    const rows = list.map((e): VerseRow => [Number(e.key.split(':')[1]), ...bySection(e.items)]);
    questions[Number(s)] = rows.reduce<Sections>((t, r) => [t[0] + 1, t[1] + r[1], t[2] + r[2], t[3] + r[3]], [0, 0, 0, 0]);
    files.set(`fihris/rows/${s}.json`, rows);
    files.set(`fihris/questions/${s}.json`, list);
    for (const e of list) files.set(`fihris/verse/${e.key.replace(':', '-')}.json`, e.items);
  }
  return files;
}

/** A surah's question list made searchable: each heading as search compares it (no diacritics, hamza forms as one). */
export type QuestionIndex = { entries: FihrisEntry[]; text: string[][] };
export const indexQuestions = (entries: FihrisEntry[]): QuestionIndex => ({
  entries,
  text: entries.map((e) => e.items.map((x) => normaliseLoose(x.q.replace(/[⟪⟫]/g, ' ')))),
});

/** The headings that contain `needle` (normalised as indexQuestions does), still by verse, at most `limit` of them. */
export function searchQuestions(ix: QuestionIndex, needle: string, limit = Infinity): FihrisEntry[] {
  const out: FihrisEntry[] = [];
  let n = 0;
  for (const [i, e] of ix.entries.entries()) {
    if (n >= limit) break;
    const items = e.items.filter((_, j) => ix.text[i]![j]!.includes(needle)).slice(0, limit - n);
    n += items.length;
    if (items.length) out.push({ key: e.key, items });
  }
  return out;
}
