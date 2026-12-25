// The Quran data in content/quran, checked whole: the shape of every file (valibot), and that the files agree with
// one another (every verse and word in place, each page holding exactly the words the surahs put on it, the surah
// list and the juz'/hizb/rub'/page starts matching the layout the app draws). The pipeline checks before it writes
// (pipeline/build/quran.ts, meta.ts) and the build checks what it ships (vite.content.ts), so a malformed,
// truncated or partial file fails loudly instead of reaching readers as a missing verse, a wrong page, or markup.
// Build time only: the app reads data that passed this check, and does not load valibot for it.
import * as v from 'valibot';
import { PAGES, type Meta as MetaData, type PageLayout as PageData, type Surah as SurahData, type Verse as VerseData } from './types.ts';

export const SURAHS = 114;
/** Verses in the Kufan count (the Madinah mushaf's) */
export const VERSES = 6236;
const LINES = 15;
const MARKERS = { juz: 30, hizb: 60, rub: 240 } as const;

const int = (min: number, max = Number.MAX_SAFE_INTEGER) => v.pipe(v.number(), v.integer(), v.minValue(min), v.maxValue(max));
const Key = v.pipe(v.string(), v.regex(/^[1-9]\d{0,2}:[1-9]\d{0,2}$/, 'Invalid verse key: Expected «s:a»'));
const Text = v.pipe(v.string(), v.nonEmpty());

export const Word = v.strictObject({
  p: int(1),
  dk: Text,
  t: Text,
  g: Text,
  page: int(1, PAGES),
  line: int(1, LINES),
  end: v.optional(v.literal(true)),
});
/** A verse is at least one word and its end marker. */
export const Verse = v.strictObject({
  key: Key,
  s: int(1, SURAHS),
  a: int(1),
  id: int(1, VERSES),
  page: int(1, PAGES),
  words: v.pipe(v.array(Word), v.minLength(2)),
});
export const Surah = v.strictObject({ s: int(1, SURAHS), verses: v.pipe(v.array(Verse), v.minLength(1)) });
export const PageLayout = v.strictObject({
  page: int(1, PAGES),
  lines: v.pipe(
    v.array(v.strictObject({ line: int(1, LINES), words: v.pipe(v.array(v.strictObject({ key: Key, p: int(1) })), v.minLength(1)) })),
    v.minLength(1),
  ),
});
const Marker = v.strictObject({ n: int(1), key: Key, page: int(1, PAGES) });
export const Meta = v.strictObject({
  surahs: v.array(
    v.strictObject({
      s: int(1, SURAHS),
      name: Text,
      nameEn: Text,
      type: Text,
      order: int(1, SURAHS),
      basmala: v.boolean(),
      verses: int(1),
      pages: v.tuple([int(1, PAGES), int(1, PAGES)]),
    }),
  ),
  juz: v.array(Marker),
  hizb: v.array(Marker),
  rub: v.array(Marker),
  pageStart: v.record(v.string(), Key),
});

// what passes the schemas is the data the app's types describe
Word satisfies v.GenericSchema<unknown, VerseData['words'][number]>;
Surah satisfies v.GenericSchema<unknown, SurahData>;
PageLayout satisfies v.GenericSchema<unknown, PageData>;
Meta satisfies v.GenericSchema<unknown, MetaData>;

/** The mushaf pages the words of these surahs make: on each page its lines, on each line its words in reading order. */
export function pageLayouts(surahs: readonly SurahData[]): PageData[] {
  const pages = new Map<number, Map<number, PageData['lines'][number]['words']>>();
  for (const surah of surahs)
    for (const verse of surah.verses)
      for (const w of verse.words) {
        const lines = pages.get(w.page) ?? new Map();
        pages.set(w.page, lines);
        const line = lines.get(w.line) ?? [];
        lines.set(w.line, line);
        line.push({ key: verse.key, p: w.p });
      }
  return [...pages]
    .toSorted((x, y) => x[0] - y[0])
    .map(([page, lines]) => ({ page, lines: [...lines].toSorted((x, y) => x[0] - y[0]).map(([line, words]) => ({ line, words })) }));
}

/** A page line's words, as a problem names them */
const words = (list: string[]) => (list.length === 0 ? 'no words' : list.length === 1 ? list[0] : `${list.length} words, ${list[0]} to ${list.at(-1)}`);

/**
 * A file of content/ by its path there ("quran/surah-2.json"): its parsed JSON, or undefined when there is no such
 * file. Throws when the file is not JSON (a truncated write, say).
 */
export type Load = (rel: string) => unknown;

/**
 * What is wrong with the Quran data: one line per problem, naming the file; empty when the data is sound. Every
 * surah and page file must be there. Without `meta`, meta.json is not checked (the pipeline writes it last).
 */
export function checkQuran(load: Load, o: { meta?: boolean } = {}): string[] {
  const problems: string[] = [];
  const fail = (rel: string, what: string) => void problems.push(`${rel}: ${what}`);
  function read<S extends v.GenericSchema>(rel: string, schema: S): v.InferOutput<S> | null {
    let data: unknown;
    try {
      data = load(rel);
    } catch (e) {
      fail(rel, `not valid JSON (${e instanceof Error ? e.message : String(e)})`);
      return null;
    }
    if (data === undefined) {
      fail(rel, 'missing');
      return null;
    }
    // the first problem in a file is enough to name it, and a broken file can have thousands
    const parsed = v.safeParse(schema, data, { abortEarly: true });
    if (parsed.success) return parsed.output;
    const issue = parsed.issues[0];
    fail(rel, `${v.getDotPath(issue) ?? '(top level)'}: ${issue.message}`);
    return null;
  }

  // the surahs: every verse in order, every word in order and in reading order on the page, the end marker last
  const surahs = new Map<number, SurahData>();
  const starts = new Map<string, number>(); // verse key → the page its first word is on
  let id = 0; // the verse ids run on from surah to surah
  for (let s = 1; s <= SURAHS; s++) {
    const rel = `quran/surah-${s}.json`;
    const surah = read(rel, Surah);
    if (!surah) {
      id = Number.NaN;
      continue;
    }
    if (surah.s !== s) fail(rel, `s is ${surah.s}`);
    surahs.set(s, surah);
    let at = { page: 0, line: 0 };
    surah.verses.forEach((verse, i) => {
      const where = `verses[${i}]`;
      if (verse.key !== `${s}:${i + 1}` || verse.s !== s || verse.a !== i + 1)
        fail(rel, `${where} is ${verse.key} (s ${verse.s}, a ${verse.a}), expected ${s}:${i + 1}`);
      if (!Number.isNaN(id) && verse.id !== id + 1) fail(rel, `${where} (${verse.key}) has id ${verse.id}, expected ${id + 1}`);
      id = verse.id;
      const first = verse.words[0]!;
      if (verse.page !== first.page) fail(rel, `${where} (${verse.key}) is on page ${verse.page}, but its first word is on page ${first.page}`);
      starts.set(verse.key, first.page);
      verse.words.forEach((w, j) => {
        const word = `${where}.words[${j}] (${verse.key}:${w.p})`;
        if (w.p !== j + 1) fail(rel, `${word}: position ${w.p}, expected ${j + 1}`);
        const last = j === verse.words.length - 1;
        if (last !== (w.end === true))
          fail(rel, last ? `${word}: the last word is not the verse-end marker` : `${word}: a verse-end marker before the last word`);
        if (w.page < at.page || (w.page === at.page && w.line < at.line)) fail(rel, `${word}: on page ${w.page} line ${w.line}, before the word ahead of it`);
        at = { page: w.page, line: w.line };
      });
    });
  }
  const total = [...surahs.values()].reduce((n, x) => n + x.verses.length, 0);
  if (surahs.size === SURAHS && total !== VERSES) fail('quran', `${total} verses in the surah files, expected ${VERSES}`);

  // the pages: each holds exactly the words the surahs put on it, line by line, in reading order
  const expected = new Map(pageLayouts([...surahs.values()]).map((p) => [p.page, new Map(p.lines.map((l) => [l.line, l.words]))]));
  const known = (ref: { key: string }) => surahs.has(Number(ref.key.split(':')[0]));
  const refs = (list: { key: string; p: number }[] = []) => list.filter(known).map((r) => `${r.key}:${r.p}`);
  for (let p = 1; p <= PAGES; p++) {
    const rel = `quran/page-${p}.json`;
    const layout = read(rel, PageLayout);
    if (!layout) continue;
    if (layout.page !== p) fail(rel, `page is ${layout.page}`);
    if (layout.lines.some((l, i) => i > 0 && l.line <= layout.lines[i - 1]!.line)) fail(rel, 'the lines are not in order, or one appears twice');
    const got = new Map(layout.lines.map((l) => [l.line, l.words]));
    const want = expected.get(p) ?? new Map<number, { key: string; p: number }[]>();
    for (let n = 1; n <= LINES; n++) {
      const [a, b] = [refs(got.get(n)), refs(want.get(n))];
      if (a.join() !== b.join()) fail(rel, `line ${n} holds ${words(a)}, but the surah files put ${words(b)} there`);
    }
  }

  if (o.meta === false) return problems;
  // the surah list and the starts: they must describe the layout the surah files draw
  const rel = 'quran/meta.json';
  const meta = read(rel, Meta);
  if (!meta) return problems;
  if (meta.surahs.length !== SURAHS) fail(rel, `${meta.surahs.length} surahs, expected ${SURAHS}`);
  const counted = meta.surahs.reduce((n, x) => n + x.verses, 0);
  if (counted !== VERSES) fail(rel, `${counted} verses in all, expected ${VERSES}`);
  meta.surahs.forEach((info, i) => {
    if (info.s !== i + 1) fail(rel, `surahs[${i}].s is ${info.s}, expected ${i + 1}`);
    const surah = surahs.get(info.s);
    if (!surah) return;
    if (info.verses !== surah.verses.length) fail(rel, `surahs[${i}] has ${info.verses} verses, but its file has ${surah.verses.length}`);
    const pages = [surah.verses[0]!.words[0]!.page, surah.verses.at(-1)!.words.at(-1)!.page];
    if (info.pages[0] !== pages[0] || info.pages[1] !== pages[1])
      fail(rel, `surahs[${i}] is on pages ${info.pages.join('–')}, but its words are on pages ${pages.join('–')}`);
  });
  for (const [kind, count] of Object.entries(MARKERS) as [keyof typeof MARKERS, number][]) {
    const list = meta[kind];
    if (list.length !== count) fail(rel, `${list.length} ${kind} starts, expected ${count}`);
    list.forEach((m, i) => {
      if (m.n !== i + 1) fail(rel, `${kind}[${i}] is number ${m.n}, expected ${i + 1}`);
      const [s, a] = m.key.split(':').map(Number) as [number, number];
      const before = list[i - 1]?.key.split(':').map(Number) as [number, number] | undefined;
      if (before && (s < before[0] || (s === before[0] && a <= before[1]))) fail(rel, `${kind}[${i}] (${m.key}) does not come after ${kind}[${i - 1}]`);
      const page = starts.get(m.key);
      if (page === undefined) {
        if (surahs.has(s)) fail(rel, `${kind}[${i}] starts at ${m.key}, which is not a verse`);
      } else if (m.page !== page) fail(rel, `${kind}[${i}] (${m.key}) is on page ${m.page}, but the verse starts on page ${page}`);
    });
  }
  const keys = Object.keys(meta.pageStart);
  if (keys.length !== PAGES || keys.some((k, i) => k !== String(i + 1))) fail(rel, `pageStart must list pages 1 to ${PAGES} in order`);
  for (let p = 1; p <= PAGES; p++) {
    const first = expected.get(p)?.values().next().value?.[0];
    const start = meta.pageStart[String(p)];
    if (first && known(first) && start !== first.key) fail(rel, `pageStart[${p}] is ${start}, but the page starts with ${first.key}`);
  }
  return problems;
}
