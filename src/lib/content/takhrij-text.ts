// A segment's text against «اليسير»'s takhrij (schema.ts `Segment.takhrij`): its editors' «[البخاري/ ٤١٤٣ ومسلم/
// ٢٠١٧]», written into Ibn Kathir's text where al-Yasir prints it, and their lead-ins that stand in for his words
// («روى الإمام أحمد [١٢٣٧٦]» for «قال الإمام أحمد: حدثنا…»). The one place that says where a quote sits against
// them, for the gate (pipeline/check/verse.ts), pipeline/tools/quote.ts and the app (cites.ts `locate`):
//  - a quote wholly inside a takhrij is the editors' words, quotable at any length;
//  - a quote of Ibn Kathir's words reads across a takhrij as if it were not there (the bracket and the space before
//    it left out): a quote typed before the takhrij went in still holds, and its highlight skips the takhrij;
//  - but never across a lead-in: his words it stands for are left out there, an omission (as «…» marks one);
//  - a quote that runs over a takhrij's edge mixes the editors' words with his, and is refused.
import type { Span } from './cites.ts';

/** A takhrij's span; `replaces`: a lead-in, standing where al-Yasir leaves out Ibn Kathir's words. */
export type TakhrijSpan = Span & { replaces?: true };
/** A text with its takhrij spans (none: a plain text). */
export type Spanned = { text: string; takhrij?: TakhrijSpan[] };

/** The line a segment's text has where an abridgement leaves words out. */
const OMISSION = '\n…\n';

/** Where a quote sits: its span in the text, the pieces to highlight (more than one where takhrij fall inside it). */
export type Placed = Span & { parts: Span[]; where: 'text' | 'takhrij' | 'across' };

const views = new WeakMap<Spanned, { text: string; map: number[] }>();
/**
 * The text without its takhrij, each with the one space before it: Ibn Kathir's words as his full text runs them,
 * with an omission line where a lead-in stands for words of his (one omission, where it meets another).
 * `map[i]`: the offset in `seg.text` of the view's character i.
 */
export function spanFree(seg: Spanned): { text: string; map: number[] } {
  let view = views.get(seg);
  if (view) return view;
  const t = seg.text;
  const white = (i: number) => t[i] === ' ' || t[i] === '\n';
  const cuts = (seg.takhrij ?? [])
    .map((x) => {
      if (!x.replaces) return { start: t[x.start - 1] === ' ' ? x.start - 1 : x.start, end: x.end, at: x.start, gap: false };
      let start = x.start;
      let end = x.end;
      while (start > 0 && white(start - 1)) start--;
      while (end < t.length && white(end)) end++;
      return { start, end, at: x.start, gap: true };
    })
    .sort((a, b) => a.start - b.start);
  let text = '';
  const map: number[] = [];
  let from = 0;
  for (const c of [...cuts, { start: t.length, end: t.length, at: t.length, gap: false }]) {
    for (let i = from; i < c.start; i++) map.push(i);
    if (c.start > from) text += t.slice(from, c.start);
    from = Math.max(from, c.end);
    if (!c.gap || !text || from >= t.length) continue;
    // the omission, unless one is already on either side
    const omitted = text.endsWith('…');
    const next = t.startsWith('…', from);
    if (omitted && next) from++;
    const add = omitted && next ? '' : omitted || next ? '\n' : OMISSION;
    text += add;
    for (const _ of add) map.push(c.at);
  }
  view = { text, map };
  views.set(seg, view);
  return view;
}

/** A span of `seg.text` against its takhrij: wholly inside one, over the edge of one, or clear of them all. */
export function against(seg: Spanned, span: Span): 'inside' | 'across' | 'clear' {
  for (const t of seg.takhrij ?? []) {
    if (t.start <= span.start && span.end <= t.end) return 'inside';
    if (span.start < t.end && t.start < span.end) return 'across';
  }
  return 'clear';
}

/** A span of the span-free view, back in `seg.text`: the pieces of Ibn Kathir's words, the takhrij between them left out. */
export function piecesOf(seg: Spanned, start: number, end: number): Span[] {
  const { map } = spanFree(seg);
  const out: Span[] = [];
  for (let i = start; i < end; i++) {
    const at = map[i]!;
    const last = out.at(-1);
    if (last && last.end === at) last.end = at + 1;
    else out.push({ start: at, end: at + 1 });
  }
  return out;
}

/**
 * Where `quote` sits in `seg`, by a matcher over a text (`find`: normalised for cites, without harakat for
 * quote.ts): in the text as it stands (inside a takhrij, or clear of them), else in the span-free view (Ibn Kathir's
 * words with a takhrij inside them), else 'across' if the text as it stands has it only over a takhrij's edge.
 */
export function placeQuote(seg: Spanned, quote: string, find: (text: string, quote: string) => Span | null): Placed | null {
  const raw = find(seg.text, quote);
  const kind = raw ? against(seg, raw) : null;
  if (raw && kind === 'inside') return { ...raw, parts: [raw], where: 'takhrij' };
  if (raw && kind === 'clear') return { ...raw, parts: [raw], where: 'text' };
  if (seg.takhrij?.length) {
    const at = find(spanFree(seg).text, quote);
    if (at && at.end > at.start) {
      const parts = piecesOf(seg, at.start, at.end);
      return { start: parts[0]!.start, end: parts.at(-1)!.end, parts, where: 'text' };
    }
  }
  return raw ? { ...raw, parts: [raw], where: 'across' } : null;
}

/** The words a placed quote shows: its pieces joined, without the takhrij it reads across. */
export const placedText = (seg: Spanned, at: Placed): string => at.parts.map((p) => seg.text.slice(p.start, p.end)).join('');
