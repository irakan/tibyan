// The first frame of one verse's explanation page (D68): whether its points fold, and a source line. Pure functions,
// unit-tested (tests/unit/outline.test.ts). First-load code, so kept small: the «في هذه الآية» line is in
// glance.ts, drawing one point in point.ts, a disputed hard word in dispute.ts.
import type { Segment, Sentence, VerseContent } from '../content/schema.ts';
import { bookOfSeg } from './model.ts';

/**
 * A verse folds its points and lessons to their question headings when it has more than this many of the two
 * together (research «verse-explanation-structure» §6.1: about the longest third of verses). One constant, to tune.
 */
export const FOLD_AT = 14;
export const isLong = (c: VerseContent) => c.points.length + c.lessons.length > FOLD_AT;

/** The books these sentences cite (their ids), in the order they are first cited: a point's source line. */
export function sourceBooks(list: Sentence[], segById: Map<string, Segment>): string[] {
  const ids = new Set<string>();
  for (const s of list) for (const c of s.cites) ids.add(bookOfSeg(c.seg, segById)?.id ?? '');
  ids.delete('');
  return [...ids];
}
