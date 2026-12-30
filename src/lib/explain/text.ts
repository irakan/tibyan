// How the explanation's text is laid out (design A): paragraphs, the hard-word row, a scholar's words inside a
// Tibyan sentence. Pure functions, unit-tested (tests/unit/explain-page.test.ts). First-load code: kept small.
import type { HardWord, Sentence } from '../content/schema.ts';
import { parseTokens, type Token } from '../content/tokens.ts';

/** The joining stroke a writer put before a token («بـ⟦…⟧») is dropped: the token is not joined to it. */
export const untatweel = (text: string) => text.replace(/\u0640+(?=⟦)/g, '');

/** Words in a sentence as read: its own, and the Quran words it quotes (a whole verse counts as 12). */
function words(tokens: Token[]): number {
  let n = 0;
  for (const t of tokens) {
    if (t.kind === 'text') n += t.text.split(/\s+/).filter(Boolean).length;
    else if ('children' in t) n += words(t.children);
    else n += t.from === undefined ? 12 : (t.to ?? t.from) - t.from + 1;
  }
  return n;
}
export const wordCount = (text: string) => words(parseTokens(text));

/** Paragraphs: a new one after the sentence that takes a paragraph past 60 words (spec §3). */
export function paragraphs(list: Sentence[], max = 60): Sentence[][] {
  const out: Sentence[][] = [];
  let cur: Sentence[] = [];
  let n = 0;
  for (const s of list) {
    cur.push(s);
    n += wordCount(s.text);
    if (n > max) {
      out.push(cur);
      cur = [];
      n = 0;
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

/** The verse's hard words as runs: overlapping ranges merged, one button each in «معاني الكلمات». */
export function hardWordRuns(list: HardWord[]): [number, number][] {
  const ranges = list.map((h) => h.words).toSorted((x, y) => x[0] - y[0] || y[1] - x[1]);
  const out: [number, number][] = [];
  for (const [f, t] of ranges) {
    const g = out.at(-1);
    if (g && f <= g[1]) g[1] = Math.max(g[1], t);
    else out.push([f, t]);
  }
  return out;
}

/**
 * Where a scholar's words are quoted after «قال …:» («…: «كذا»»): those keep the scholars' face (Naskh) inside a
 * Tibyan sentence (spec §3). Each range is [start, end) of the quote, its «» included.
 */
export function scholarRanges(text: string): [number, number][] {
  return [...text.matchAll(/(:\s?)(«[^«»]+»)/g)].map((m) => {
    const at = m.index + m[1]!.length;
    return [at, at + m[2]!.length];
  });
}

/** A text run split at those quotes; `sch` marks the quoted run, with its «» kept. */
export function scholarRuns(text: string): { text: string; sch?: true }[] {
  const out: { text: string; sch?: true }[] = [];
  let last = 0;
  for (const [a, b] of scholarRanges(text)) {
    if (a > last) out.push({ text: text.slice(last, a) });
    out.push({ text: text.slice(a, b), sch: true });
    last = b;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
