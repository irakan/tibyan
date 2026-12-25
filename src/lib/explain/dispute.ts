// Where a hard word's meaning is disputed: used by the word cards (in the explanation and in the reader), which
// load on the first tap, so this stays out of the explanation's first load.
import type { VerseContent } from '../content/schema.ts';
import { parseTokens, quranTokens } from '../content/tokens.ts';
import { pointSentences } from './point.ts';

/** The words of this verse a text quotes or explains ([from, to] ranges): Quran tokens of the verse itself. */
function spans(text: string, s: number, a: number): [number, number][] {
  return quranTokens(parseTokens(text))
    .filter((t) => t.s === s && t.a === a && t.from !== undefined)
    .map((t) => [t.from!, t.to ?? t.from!]);
}

/**
 * The disagreement point whose heading quotes, or whose sentences explain, word `p` of the verse: a hard word's
 * card then says the meaning is disputed and links to it (red-team U0-3), instead of settling it with one gloss.
 */
export function disputeAt(c: VerseContent, p: number): { id: string; views: number } | null {
  const [s, a] = c.key.split(':').map(Number) as [number, number];
  const covers = (r: [number, number] | undefined) => !!r && r[0] <= p && p <= r[1];
  for (const [list, prefix] of [
    [c.points, 'p'],
    [c.lessons, 'l'],
  ] as const) {
    const i = list.findIndex((pt) => pt.views && (spans(pt.q, s, a).some(covers) || pointSentences(pt).some((x) => covers(x.words))));
    if (i >= 0) return { id: `${prefix}${i}`, views: list[i]!.views!.length };
  }
  return null;
}
