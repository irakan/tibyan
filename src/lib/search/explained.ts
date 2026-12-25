// The explanations made searchable (spec §7, UX 11: «ابحث في القرآن والشرح»). Built with the app from the released
// verse files (vite.content.ts), never stored in content/: every question heading, summary sentence and answer
// sentence, its Quran words written in from the Quran data (⟪…⟫), with where it opens (the point's id, or the
// verse itself for the summary). Served in chunks of 25 verses (search/ex-{surah}-{chunk}.json, listed in
// search/ex.json), so a search shows what it finds as each chunk comes, and a phone never waits for one large file.
// Also built here: each surah's words as the mushaf writes them (search/dk-{surah}.json), so a verse found in the
// plain search text is shown in the Quran's own script without loading the whole surah's data.
import { writeOut, type Words } from '../content/fihris.ts';
import type { Point, VerseContent } from '../content/schema.ts';
import { normaliseLoose } from '../text/normalise.ts';

/** One text of an explanation: where it opens ('' the verse, else a point's id: p3, l0, e2), whether it is the
 *  question heading itself (1) or the summary or an answer (0), and its words with the Quran words as ⟪…⟫. */
export type ExText = [id: string, q: 0 | 1, text: string];
export type ExVerse = [key: string, texts: ExText[]];
/** verses per chunk */
export const CHUNK = 25;

const chunkOf = (key: string) => {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return `${s}-${Math.floor((a - 1) / CHUNK)}`;
};

const order = (key: string) => {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return s * 1000 + a;
};

/** The search files of the explained verses: the chunk list, then each chunk. */
export function explainedFiles(verses: VerseContent[], words: Words): Map<string, string[] | ExVerse[]> {
  const chunks = new Map<string, ExVerse[]>();
  for (const c of verses.filter((x) => x.status === 'ready').toSorted((x, y) => order(x.key) - order(y.key))) {
    const texts: ExText[] = c.summary.map((x) => ['', 0, writeOut(x.text, words)]);
    const add = (list: Point[], prefix: string) =>
      list.forEach((p, i) => {
        const id = `${prefix}${i}`;
        texts.push([id, 1, writeOut(p.q, words)]);
        for (const x of [...p.sentences, ...(p.views ?? []).flatMap((view) => view.sentences)]) texts.push([id, 0, writeOut(x.text, words)]);
      });
    add(c.points, 'p');
    add(c.lessons, 'l');
    add(c.eloquence, 'e');
    const k = chunkOf(c.key);
    chunks.set(k, [...(chunks.get(k) ?? []), [c.key, texts]]);
  }
  const files = new Map<string, string[] | ExVerse[]>([['search/ex.json', [...chunks.keys()]]]);
  for (const [k, list] of chunks) files.set(`search/ex-${k}.json`, list);
  return files;
}

/** A surah's words as the mushaf writes them, verse by verse, each verse ending with its end marker. */
export const dkWords = (surah: { verses: { words: { dk: string }[] }[] }): string[][] => surah.verses.map((v) => v.words.map((w) => w.dk));

// ---------- in the app ----------

type Text = { id: string; q: boolean; text: string; norm: string };
/** A chunk made searchable: each text also as search compares it (no diacritics, letter forms folded). */
export type ExChunk = { key: string; texts: Text[] }[];
export const indexChunk = (list: ExVerse[]): ExChunk =>
  list.map(([key, texts]) => ({ key, texts: texts.map(([id, q, text]) => ({ id, q: q === 1, text, norm: normaliseLoose(text) })) }));

export type ExHit = { id: string; q: boolean; text: string };
/** A verse's matches: the question headings first, then the summary, then the answers, each in reading order. */
export type ExGroup = { key: string; hits: ExHit[] };
export function searchChunk(chunk: ExChunk, needle: string): ExGroup[] {
  const out: ExGroup[] = [];
  for (const v of chunk) {
    const found = v.texts.filter((t) => t.norm.includes(needle));
    if (!found.length) continue;
    const rank = (t: Text) => (t.q ? 0 : t.id === '' ? 1 : 2);
    out.push({ key: v.key, hits: found.toSorted((x, y) => rank(x) - rank(y)).map(({ id, q, text }) => ({ id, q, text })) });
  }
  return out;
}

/** A piece of a snippet: its words, whether they are Quran words, whether they are the match, and whether a space
 *  comes before it. */
export type Piece = { t: string; quran: boolean; mark: boolean; sp: boolean };
/**
 * The words around the first match of `needle` (normalised) in `text`: up to `before` words before it and `after`
 * after, never cutting inside a word, with whether anything was left out at either end. Quran words stay marked as
 * Quran words even when the cut falls inside their run, so they are drawn in the Quran font between ﴿﴾.
 */
export function snippet(text: string, needle: string, before = 6, after = 12): { pieces: Piece[]; cutStart: boolean; cutEnd: boolean } {
  // the text as words, each knowing whether it is inside ⟪…⟫ and whether a space comes before it
  const items: { t: string; quran: boolean; sp: boolean; norm: string }[] = [];
  // a space at the end of one run (before ⟪, or before ⟫) belongs to the next word, whatever run it is in
  let sp = false;
  text.split(/([⟪⟫])/).forEach((run, i, all) => {
    if (run === '⟪' || run === '⟫') return;
    const quran = all.slice(0, i).filter((x) => x === '⟪').length > all.slice(0, i).filter((x) => x === '⟫').length;
    const words = run.split(/(\s+)/);
    for (const w of words) {
      if (!w) continue;
      if (/^\s+$/.test(w)) {
        sp = true;
        continue;
      }
      items.push({ t: w, quran, sp, norm: normaliseLoose(w) });
      sp = false;
    }
  });
  // where the match is, by the normalised words joined as search joins them
  let pos = 0;
  const starts = items.map((x) => {
    const at = pos;
    if (x.norm) pos += x.norm.length + 1;
    return at;
  });
  const joined = items
    .filter((x) => x.norm)
    .map((x) => x.norm)
    .join(' ');
  const at = needle ? joined.indexOf(needle) : -1;
  const marked = new Set<number>();
  if (at >= 0) items.forEach((x, i) => x.norm && starts[i]! < at + needle.length && starts[i]! + x.norm.length > at && marked.add(i));
  const first = marked.size ? Math.min(...marked) : 0;
  const last = marked.size ? Math.max(...marked) : 0;
  const from = Math.max(0, first - before);
  const to = Math.min(items.length, (marked.size ? last + 1 : 0) + after + (marked.size ? 0 : before));
  const pieces: Piece[] = [];
  for (let i = from; i < to; i++) {
    const x = items[i]!;
    const prev = pieces.at(-1);
    const space = i > from && x.sp;
    if (prev && prev.quran === x.quran && prev.mark === marked.has(i)) prev.t += `${space ? ' ' : ''}${x.t}`;
    else pieces.push({ t: x.t, quran: x.quran, mark: marked.has(i), sp: space });
  }
  return { pieces, cutStart: from > 0, cutEnd: to < items.length };
}
