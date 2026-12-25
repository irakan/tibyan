// Locate a passage in a verbatim text by its first and last words, tolerant of harakat/spelling
// differences (OCR, editions), and return the exact original substring.
import { normaliseLoose } from '../../src/lib/text/normalise.ts';

/** loose-normalised text plus, for each loose char, its index in the original */
export function looseIndex(original: string): { loose: string; map: number[] } {
  let loose = '';
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < original.length; i++) {
    const n = normaliseLoose(original[i]!);
    if (!n) {
      // a char removed by normalisation, or whitespace/punctuation → at most one space
      if (/[\s\p{P}]/u.test(original[i]!) && !lastSpace) {
        loose += ' ';
        map.push(i);
        lastSpace = true;
      }
      continue;
    }
    for (const ch of n) {
      if (ch === ' ') {
        if (lastSpace) continue;
        lastSpace = true;
      } else lastSpace = false;
      loose += ch;
      map.push(i);
    }
  }
  return { loose, map };
}

export type Span = { from: number; to: number; text: string };

/** Find the span starting at `start` and ending at `end` (both word anchors), searching from `fromIdx`. */
export function findSpan(original: string, idx: { loose: string; map: number[] }, start: string, end: string, fromLoose = 0): Span | { error: string } {
  const s = normaliseLoose(start);
  const e = normaliseLoose(end);
  if (s.length < 8 || e.length < 4) return { error: 'anchor too short' };
  const a = idx.loose.indexOf(s, fromLoose);
  if (a < 0) return { error: `start not found: «${start}»` };
  const b = idx.loose.indexOf(e, a);
  if (b < 0) return { error: `end not found after start: «${end}»` };
  const from = idx.map[a]!;
  let to = idx.map[b + e.length - 1]! + 1;
  // extend to the end of the word (keep trailing harakat)
  while (to < original.length && /[\u064b-\u065f\u0670\u06d6-\u06ed]/.test(original[to]!)) to++;
  return { from, to, text: original.slice(from, to) };
}
