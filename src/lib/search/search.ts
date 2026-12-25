// Search (stack.md §8): a diacritic-insensitive linear scan over the imlāʾī text of every verse.
// 6,236 short lines need no index: a scan is well under a millisecond on a laptop.
// Ranking: verses where the query is a whole word come first, then substring hits (clitic forms such as
// وبالصلاة), each group in mushaf order.
import { normaliseLoose } from '../text/normalise.ts';
import { surahs, isVerse } from '../quran/surahs.ts';

/** A verse: its words as printed in the search text, the same words normalised, and the normalised line. */
export type Line = { s: number; a: number; words: string[]; normWords: string[]; norm: string };
export type Hit = { s: number; a: number; whole: boolean; at: number };

/** Parses Tanzil's `s|a|text` lines. The basmala that Tanzil prefixes to each verse 1 is removed (taken from 1:1 itself). */
export function parseCorpus(txt: string): Line[] {
  const lines: Line[] = [];
  let basmala = '';
  for (const raw of txt.split('\n')) {
    const m = /^(\d+)\|(\d+)\|(.*)$/.exec(raw);
    if (!m) continue;
    const s = Number(m[1]);
    const a = Number(m[2]);
    let words: string[] = [];
    let normWords: string[] = [];
    for (const w of m[3]!.split(/\s+/)) {
      const n = normaliseLoose(w);
      if (!n) continue; // pause marks and other signs
      words.push(w);
      normWords.push(n);
    }
    if (s === 1 && a === 1) basmala = normWords.join(' ');
    else if (a === 1 && basmala && normWords.join(' ').startsWith(basmala + ' ')) {
      const n = basmala.split(' ').length;
      words = words.slice(n);
      normWords = normWords.slice(n);
    }
    lines.push({ s, a, words, normWords, norm: normWords.join(' ') });
  }
  return lines;
}

export function search(corpus: Line[], query: string, limit = 200): { hits: Hit[]; total: number } {
  const q = normaliseLoose(query);
  if (q.length < 2) return { hits: [], total: 0 };
  const whole: Hit[] = [];
  const part: Hit[] = [];
  const padded = ` ${q} `;
  for (const l of corpus) {
    const at = l.norm.indexOf(q);
    if (at < 0) continue;
    const w = ` ${l.norm} `.indexOf(padded);
    (w >= 0 ? whole : part).push({ s: l.s, a: l.a, whole: w >= 0, at: w >= 0 ? w : at });
  }
  const all = [...whole, ...part];
  return { hits: all.slice(0, limit), total: all.length };
}

/** Which words of the line the match at `at` (length `len`, in the normalised line) covers. */
export function matchedWords(line: Line, at: number, len: number): Set<number> {
  const out = new Set<number>();
  let pos = 0;
  line.normWords.forEach((w, i) => {
    if (pos < at + len && pos + w.length > at) out.add(i);
    pos += w.length + 1;
  });
  return out;
}

/** A word's letters without the long vowels and hamza seats, where the plain and the mushaf spellings differ most
 *  (الصلاة / الصلوة), so the two spellings of one word compare equal. */
const skeleton = (w: string) => w.replace(/[اويءى ]/g, '');

/**
 * Which of the mushaf's words (normalised, without the end marker) each word of the plain search text is: the
 * texts mostly agree word for word, but the plain text sometimes writes one mushaf word as two («يا أيها») or two
 * as one. `null` when they cannot be lined up (5 verses in the Quran): the verse is then shown without its match
 * drawn.
 */
export function alignWords(plain: string[], mushaf: string[]): number[] | null {
  const t = plain.map(skeleton);
  const d = mushaf.map(skeleton);
  const out: number[] = [];
  let i = 0;
  let j = 0;
  while (i < t.length && j < d.length) {
    const two = i + 1 < t.length ? t[i]! + t[i + 1]! : null;
    if (t[i] !== d[j] && two === d[j]) {
      // two plain words for one mushaf word
      out.push(j, j);
      i += 2;
      j++;
    } else {
      // the same word (or the same word spelled apart); one plain word for two mushaf words takes both
      out.push(j);
      j += t[i] !== d[j] && j + 1 < d.length && t[i] === d[j]! + d[j + 1]! ? 2 : 1;
      i++;
    }
  }
  return i === t.length && j === d.length ? out : null;
}

const names = surahs.map((x) => ({ s: x.s, norm: normaliseLoose(x.name) }));
const strip = (n: string) => n.replace(/^ال/, '');

/** Surahs whose name contains the query (with or without «ال»), or whose number it is. */
export function matchSurahs(query: string): number[] {
  const q = normaliseLoose(toLatinDigits(query)).replace(/^سوره\s*/, '');
  if (!q) return [];
  if (/^\d{1,3}$/.test(q)) return Number(q) >= 1 && Number(q) <= 114 ? [Number(q)] : [];
  return names.filter((n) => n.norm.includes(q) || strip(n.norm).startsWith(strip(q))).map((n) => n.s);
}

/** A direct reference: «2:255», «٢:٢٥٥», «البقرة 255», «البقرة: ٢٥٥». */
export function parseRef(query: string): { s: number; a: number } | null {
  const q = toLatinDigits(query).trim();
  let m = /^(\d{1,3})\s*[:：.\-/ ]\s*(\d{1,3})$/.exec(q);
  if (m) {
    const s = Number(m[1]);
    const a = Number(m[2]);
    return isVerse(s, a) ? { s, a } : null;
  }
  m = /^(.+?)[\s:،]+(\d{1,3})$/.exec(q);
  if (m) {
    const found = matchSurahs(m[1]!);
    const a = Number(m[2]);
    if (found.length === 1 && isVerse(found[0]!, a)) return { s: found[0]!, a };
  }
  return null;
}

function toLatinDigits(s: string): string {
  return s.replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660)).replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0));
}
