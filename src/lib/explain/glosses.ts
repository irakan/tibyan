// A verse's hard words as the word card and the words section show them. Two gloss books often gloss the same
// words: one entry per word range, with each book's gloss under it; two glosses that are the same once the marks
// and punctuation are set aside are one text with both books' names. A range inside another keeps its own entry,
// and a tap on a word shows every range that covers it. Pure functions, unit-tested (tests/unit/explain.test.ts,
// tests/unit/explain-page.test.ts); loaded with those parts, not with the first frame.
import type { HardWord } from '../content/schema.ts';
import { normaliseLoose } from '../text/normalise.ts';
import { rank } from './model.ts';

/** One gloss as shown: the book's words, and every book that gives them (in the library's order). */
export type Gloss = { gloss: string; books: string[] };
/** The glosses of one word range; `text` is the words as the first book writes them. */
export type GlossGroup = { words: [number, number]; text: string; glosses: Gloss[] };

const byRank = (list: HardWord[]) => list.toSorted((x, y) => (rank.get(x.book) ?? 99) - (rank.get(y.book) ?? 99));

/** Hard words grouped by word range, in the verse's order (at one start, the wider range first). */
export function groupHardWords(list: HardWord[]): GlossGroup[] {
  const groups = new Map<string, { words: [number, number]; text: string; glosses: (Gloss & { key: string })[] }>();
  for (const h of byRank(list)) {
    const k = `${h.words[0]}-${h.words[1]}`;
    let g = groups.get(k);
    if (!g) groups.set(k, (g = { words: h.words, text: h.text, glosses: [] }));
    const key = normaliseLoose(h.gloss);
    const same = g.glosses.find((x) => x.key === key);
    if (!same) g.glosses.push({ key, gloss: h.gloss, books: [h.book] });
    else if (!same.books.includes(h.book)) same.books.push(h.book);
  }
  return [...groups.values()]
    .map((g) => ({ words: g.words, text: g.text, glosses: g.glosses.map(({ gloss, books }) => ({ gloss, books })) }))
    .toSorted((x, y) => x.words[0] - y.words[0] || y.words[1] - x.words[1]);
}

/** The entries covering word p: a tap on a word shows them all. */
export function glossesAt(list: HardWord[], p: number): GlossGroup[] {
  return groupHardWords(list).filter((g) => p >= g.words[0] && p <= g.words[1]);
}

/** The entries inside a run of the row under the verse (overlapping ranges merged into one button, text.ts). */
export function glossesIn(list: HardWord[], run: [number, number]): GlossGroup[] {
  return groupHardWords(list).filter((g) => g.words[0] <= run[1] && g.words[1] >= run[0]);
}
