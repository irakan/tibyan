// Drawing one point (Points.svelte): the order of a section's points, a disagreement's heading, all of a point's
// sentences. Pure functions, unit-tested (tests/unit/outline.test.ts); not first-load code, as points are drawn
// after the first frame.
import type { Point, Sentence, View } from '../content/schema.ts';
import { ar } from '../text/arabic.ts';

const TENS = ['', '', 'قولان', 'ثلاثة', 'أربعة', 'خمسة', 'ستة', 'سبعة', 'ثمانية', 'تسعة', 'عشرة'];

/** A disagreement's heading: «قولان»، «ثلاثة أقوال» … «عشرة أقوال»، «١١ قولًا». */
export function viewsLabel(n: number): string {
  if (n === 2) return TENS[2]!;
  return n <= 10 ? `${TENS[n]} أقوال` : `${ar(n)} قولًا`;
}

/** The display order of a section's points (indices): a reason for revelation first, then the rest as written. */
export const order = (list: Point[]) => list.map((_, i) => i).toSorted((x, y) => Number(list[y]!.kind === 'reason') - Number(list[x]!.kind === 'reason'));

/**
 * The one person who both held a view and chose it, or null. Then the view says it once, «قاله الطبري واختاره», and
 * its row in the map «· اختاره الطبري» alone, not the name twice. A view with other holders, or another chooser,
 * keeps its two lines. `same` tells whether two names are one person (the cards know «ابن جرير» is «الطبري»).
 */
export function heldAndChosen(v: View, same: (a: string, b: string) => boolean = (a, b) => a === b): string | null {
  if (v.holders.length !== 1 || v.preferredBy?.length !== 1) return null;
  return same(v.holders[0]!, v.preferredBy[0]!) ? v.holders[0]! : null;
}

/** Every sentence of a point: its own, then its views'. */
export const pointSentences = (p: Point): Sentence[] => [...p.sentences, ...(p.views ?? []).flatMap((v) => v.sentences)];
