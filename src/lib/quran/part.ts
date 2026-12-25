// A verse shown in a list (spec §2, never cut the Quran): whole, or a long one up to a pause sign, with its place.
import { surahInfo } from './surahs.ts';
import { ar, verseRef } from '../text/arabic.ts';

const WAQF = /[\u06d6-\u06db]/;
/**
 * A verse in a list (spec §2, never cut the Quran): whole, or over `max` words, its words up to the last pause sign
 * within the first `max` (if none is near the start, the first pause sign after them); never cut inside a word.
 */
export function versePart<W extends { dk: string; end?: boolean }>(all: W[], max = 25): { words: W[]; part: boolean } {
  const w = all.filter((x) => !x.end);
  if (w.length <= max) return { words: w, part: false };
  let cut = -1;
  for (let i = max - 1; i >= 0; i--)
    if (WAQF.test(w[i]!.dk)) {
      cut = i;
      break;
    }
  if (cut < 3)
    for (let i = max; i < Math.min(w.length, max * 2); i++)
      if (WAQF.test(w[i]!.dk)) {
        cut = i;
        break;
      }
  if (cut < 0 || cut >= w.length - 1) return { words: w, part: false };
  return { words: w.slice(0, cut + 1), part: true };
}

/**
 * A verse found by a search (spec §2: search hits are cut around the match at pause signs): whole when it is short;
 * else from the pause sign before the word at index `at` (of the words without the end marker) to the first one at
 * or after it, widened to the next pause on either side while it stays within `max` words. With no pause sign near,
 * a window of words around the match. `before`/`after`: whether words were left out there.
 */
export function verseAround<W extends { dk: string; end?: boolean }>(all: W[], at: number, max = 25): { words: W[]; before: boolean; after: boolean } {
  const w = all.filter((x) => !x.end);
  if (w.length <= max) return { words: w, before: false, after: false };
  const pause = (i: number) => WAQF.test(w[i]!.dk);
  const i = Math.min(Math.max(0, at), w.length - 1);
  // the phrase the match is in: after the pause before it, up to the pause at or after it
  let from = i;
  while (from > 0 && !pause(from - 1)) from--;
  let to = i;
  while (to < w.length - 1 && !pause(to)) to++;
  if (to - from + 1 > max) {
    // a long stretch with no pause: words around the match, more after it than before
    from = Math.max(from, i - Math.floor(max / 3));
    to = Math.min(to, from + max - 1);
  } else {
    // widen by whole phrases while it fits: the next one after, then the one before
    for (let grew = true; grew;) {
      grew = false;
      let next = to + 1;
      while (next < w.length - 1 && !pause(next)) next++;
      if (to < w.length - 1 && next - from + 1 <= max) {
        to = next;
        grew = true;
      }
      let prev = from - 1;
      while (prev > 0 && !pause(prev - 1)) prev--;
      if (from > 0 && to - prev + 1 <= max) {
        from = prev;
        grew = true;
      }
    }
  }
  return { words: w.slice(from, to + 1), before: from > 0, after: to < w.length - 1 };
}

/** The reference over a verse in a list: «البقرة ٢٥٥», or for a part «البقرة، من الآية ٢٨٢» (a comma, not a middle dot, which reads as a zero beside Arabic digits). */
export const listRef = (s: number, a: number, part: boolean) => (part ? `${surahInfo(s).name}، من الآية ${ar(a)}` : verseRef(s, a));
