// Slips inside the books' Quran quotations («﴿إنما نح مصلحون﴾» for «إنما نحن مصلحون»), corrected in the segments'
// text by the source builds (sources.ts, samarrai.ts, ibn-kathir.ts) as they write content/sources.
// pipeline/check/quotes.ts finds the quotations that differ from the mushaf; each slip it finds is listed in
// pipeline/build/quote-fixes.json: in which book, the exact text as the digital copy or the page reading has it, the
// text it becomes, and why. A difference the author meant (a reading he names, a verse quoted in part) is not a slip: it
// is listed with its reason in pipeline/check/quotes-allow.json instead. A few fixes are not in a Quran quotation: a
// place where the digital copy differs from the printed edition the app cites (each says so in its reason).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Segment } from '../../src/lib/content/schema.ts';

export type QuoteFix = { book: string; find: string; replace: string; why: string };

const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'build', 'quote-fixes.json');

export function loadQuoteFixes(): QuoteFix[] {
  const fixes = JSON.parse(readFileSync(file, 'utf8')) as QuoteFix[];
  for (const f of fixes) {
    // applied twice, a fix must change nothing the second time
    if (f.replace.includes(f.find)) throw new Error(`quote-fixes.json: «${f.find}» is inside its own replacement («${f.replace}»)`);
    if (!f.why) throw new Error(`quote-fixes.json: «${f.find}» gives no reason`);
  }
  return fixes;
}

/** One change to a text: `len` characters at `at` became `by` characters. */
export type Edit = { at: number; len: number; by: number };
/** A character offset into the text after an edit. */
const moved = (x: number, { at, len, by }: Edit): number => (x <= at ? x : x >= at + len ? x + by - len : at);
/** A character offset into the text after the edits, in order. */
export const through = (x: number, edits: Edit[]): number => edits.reduce(moved, x);

/**
 * The segment with every fix of its book applied, its page marks and takhrij spans moved with the text; and the fixes
 * that changed it, and the edits in order. A segment that already has a fix's replacement and not its text is left as it is.
 */
export function applyQuoteFixes(seg: Segment, fixes: QuoteFix[]): { seg: Segment; applied: QuoteFix[]; edits: Edit[] } {
  const mine = fixes.filter((f) => f.book === seg.book && seg.text.includes(f.find));
  if (!mine.length) return { seg, applied: [], edits: [] };
  const edits: Edit[] = [];
  let text = seg.text;
  for (const f of mine)
    for (let at = text.indexOf(f.find); at >= 0; at = text.indexOf(f.find, at + f.replace.length)) {
      edits.push({ at, len: f.find.length, by: f.replace.length });
      text = text.slice(0, at) + f.replace + text.slice(at + f.find.length);
    }
  const mv = (x: number) => through(x, edits);
  const marks = (ms: { at: number; vol?: string; page: number }[]) => ms.map((m) => ({ ...m, at: mv(m.at) }));
  const out: Segment = { ...seg, text };
  if (seg.pageMarks) out.pageMarks = marks(seg.pageMarks);
  if (seg.takhrij) out.takhrij = seg.takhrij.map((t) => ({ ...t, start: mv(t.start), end: mv(t.end) }));
  if (seg.alsoIn) out.alsoIn = seg.alsoIn.map((b) => (b.pageMarks ? { ...b, pageMarks: marks(b.pageMarks) } : b));
  return { seg: out, applied: mine, edits };
}
