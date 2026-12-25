// What the explanation page's first frame needs from one verse's content file and its source texts. Pure
// functions, unit-tested (tests/unit/explain.test.ts). What only the later parts need is in glosses.ts (the hard
// words), blocks.ts (the original texts) and intro.ts (a surah's introduction), so the first load does not carry it.
import { library, refById, type BookRef } from '../content/library.ts';
import type { Point, Segment, Sentence, VerseContent } from '../content/schema.ts';
import { quranTokens, parseTokens } from '../content/tokens.ts';
import { isSurah, isVerse } from '../quran/surahs.ts';

/** each book's place in the library's order */
export const rank = new Map(library.map((b, i) => [b.id, i]));

/** Segments in the library's order (D45: الطبري، ابن كثير، السعدي، الميسر، then the others). */
export function orderSegments(segments: Segment[]): Segment[] {
  return segments.toSorted((x, y) => (rank.get(x.book) ?? 99) - (rank.get(y.book) ?? 99));
}

/** The book a citation's segment id belongs to ("tabari:2:255" → tabari). */
export const bookOfSeg = (seg: string, segments: Map<string, Segment>) => refById.get(segments.get(seg)?.book ?? seg.split(':')[0]!);

/** The sources file a segment lives in: "tabari:1:3" → verse 1:3; "saadi:intro:2" → surah 2's introduction (a = 0). */
export function segmentFile(id: string): { s: number; a: number } | null {
  const [, x, y] = id.split(':');
  if (x === 'intro') return isSurah(Number(y)) ? { s: Number(y), a: 0 } : null;
  return isVerse(Number(x), Number(y)) ? { s: Number(x), a: Number(y) } : null;
}

/** The segments the content cites that are not among `own`: other verses' texts (a sentence of 1:1 may cite 1:3). */
export function foreignCites(c: VerseContent, own: Map<string, Segment>): string[] {
  const ids = new Set<string>();
  for (const { sentence } of sentences(c)) for (const cite of sentence.cites) if (!own.has(cite.seg)) ids.add(cite.seg);
  return [...ids];
}

/** Every sentence of the content in reading order, with a stable id. */
export function sentences(c: VerseContent): { id: string; sentence: Sentence }[] {
  const out: { id: string; sentence: Sentence }[] = [];
  const add = (prefix: string, list: Sentence[]) => list.forEach((sentence, i) => out.push({ id: `${prefix}${i}`, sentence }));
  const points = (prefix: string, list: Point[]) =>
    list.forEach((p, i) => {
      add(`${prefix}${i}.`, p.sentences);
      p.views?.forEach((v, j) => add(`${prefix}${i}v${j}.`, v.sentences));
    });
  add('s', c.summary);
  points('p', c.points);
  points('l', c.lessons);
  points('e', c.eloquence);
  add('c', c.connections.previous ?? []);
  c.connections.verses.forEach((l, i) => l.note && add(`k${i}.`, [l.note]));
  c.terms.forEach((t, i) => add(`t${i}.`, t.definition));
  return out;
}

/** The books the explanation cites, in library order, for the AI label. */
export function citedBooks(c: VerseContent, segments: Map<string, Segment>): BookRef[] {
  const ids = new Set<string>();
  for (const { sentence } of sentences(c)) for (const cite of sentence.cites) ids.add(bookOfSeg(cite.seg, segments)?.id ?? '');
  return library.filter((b) => ids.has(b.id));
}

export type Located = { id: string; seg: string; start: number; end: number };

/**
 * Surahs whose words the first frame quotes: in the summary and «صلتها بما قبلها». Only these are waited for
 * before the page is drawn; the rest come with the sections after it (quotedSurahs), which wait for them, so a
 * quote never pops in either way.
 */
export function firstSurahs(c: VerseContent): number[] {
  const set = new Set<number>();
  for (const sentence of [...c.summary, ...(c.connections.previous ?? [])]) quranTokens(parseTokens(sentence.text)).forEach((q) => set.add(q.s));
  return [...set];
}

/** Surahs whose words the content quotes, anywhere (loaded before the parts that show them). */
export function quotedSurahs(c: VerseContent): number[] {
  const set = new Set<number>();
  const scan = (t: string) => quranTokens(parseTokens(t)).forEach((q) => set.add(q.s));
  for (const { sentence } of sentences(c)) scan(sentence.text);
  for (const p of [...c.points, ...c.lessons, ...c.eloquence]) {
    scan(p.q);
    p.views?.forEach((v) => scan(v.label));
  }
  c.connections.verses.forEach((l) => set.add(Number(l.key.split(':')[0])));
  return [...set];
}
