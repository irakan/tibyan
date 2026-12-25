// Citations: find a quote in its source segment, and the print volume/page where it sits.
import { normaliseStrict, normaliseStrictMapped } from '../text/normalise.ts';
import type { Segment } from './schema.ts';
import { placeQuote, placedText, type Placed, type Spanned } from './takhrij-text.ts';

export type Span = { start: number; end: number };

// A verse's sentences cite the same few segments many times: normalise each segment text once.
const normalised = new Map<string, ReturnType<typeof normaliseStrictMapped>>();
function normalisedText(text: string) {
  let n = normalised.get(text);
  if (!n) {
    if (normalised.size >= 64) normalised.delete(normalised.keys().next().value!);
    n = normaliseStrictMapped(text);
    normalised.set(text, n);
  }
  return n;
}

/** Where `quote` occurs in `text`, comparing both after normaliseStrict. Offsets are into `text`. */
export function locateIn(text: string, quote: string): Span | null {
  const q = normaliseStrict(quote);
  if (!q) return null;
  const { text: norm, map } = normalisedText(text);
  const at = norm.indexOf(q);
  if (at < 0) return null;
  return { start: map[at]!, end: map[at + q.length - 1]! + 1 };
}

/**
 * Where a cite's quote sits in its segment, offsets into its text (a plain string: a text without takhrij). In an
 * `ibn-kathir` segment a quote may read across al-Yasir's takhrij: `parts` are then the pieces to highlight, the
 * takhrij left out; `where` is 'takhrij' for a quote of the editors' words (takhrij-text.ts).
 */
export function locate(seg: Spanned | string, quote: string): Placed | null {
  return placeQuote(typeof seg === 'string' ? { text: seg } : seg, quote, locateIn);
}

/** The words a located quote shows, as the edition prints them: without a takhrij it reads across. */
export const quotedText = (seg: Spanned, at: Placed): string => placedText(seg, at);

/** The print volume/page at a character offset: the last page mark at or before it, else the segment's own. */
export function pageAt(seg: Pick<Segment, 'vol' | 'page' | 'pageMarks'>, offset: number): { vol?: string; page?: number } {
  let found: { vol?: string; page?: number } = { vol: seg.vol, page: seg.page };
  for (const m of seg.pageMarks ?? []) {
    if (m.at > offset) break;
    found = { vol: m.vol ?? found.vol, page: m.page };
  }
  return found;
}

export type Run = { text: string; start: number; ids: string[]; mark?: { vol?: string; page: number } };
/** `gap`: a line that is only «…», where an abridgement dropped text (shown as a quiet ellipsis, not a paragraph). */
export type Paragraph = { start: number; runs: Run[]; gap?: true };

/**
 * Splits a segment's text into paragraphs (on \n) and each paragraph into runs, so that every run is covered
 * by the same set of spans. A run that starts at a page mark carries it, to show the print page change.
 */
export function paragraphs(seg: Pick<Segment, 'text' | 'pageMarks'>, spans: (Span & { id: string })[]): Paragraph[] {
  const text = seg.text;
  const marks = new Map((seg.pageMarks ?? []).map((m) => [m.at, { vol: m.vol, page: m.page }]));
  const out: Paragraph[] = [];
  let pos = 0;
  for (const line of text.split('\n')) {
    const start = pos;
    const end = pos + line.length;
    pos = end + 1;
    if (!line.trim()) continue;
    if (/^\s*(…|\.\.\.)\s*$/.test(line)) {
      out.push({ start, runs: [], gap: true });
      continue;
    }
    const cuts = new Set([start, end]);
    for (const s of spans) {
      if (s.start > start && s.start < end) cuts.add(s.start);
      if (s.end > start && s.end < end) cuts.add(s.end);
    }
    for (const at of marks.keys()) if (at > start && at < end) cuts.add(at);
    const points = [...cuts].sort((a, b) => a - b);
    const runs: Run[] = [];
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i]!;
      const b = points[i + 1]!;
      const run: Run = { text: text.slice(a, b), start: a, ids: spans.filter((s) => s.start <= a && s.end >= b).map((s) => s.id) };
      const mark = marks.get(a);
      if (mark && a > 0) run.mark = mark;
      runs.push(run);
    }
    out.push({ start, runs });
  }
  return out;
}
