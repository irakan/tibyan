// Every Quran quotation inside the books' texts («﴿…﴾» in a segment) against the mushaf.
// The books' texts come from digital copies and from page images read page by page; either can slip inside a verse
// («﴿إنما نح مصلحون﴾» for «إنما نحن مصلحون»), and readers see the books' texts as their exact words.
//
// A quotation passes when its words are a run of the mushaf's words, each word in either spelling: the Uthmani one of
// content/quran (the print's «الصلوة», «العلمين», «ءامنوا» once its marks go) or the modern one of
// content/search/tanzil-simple-clean.txt («الصلاة», «العالمين»). Also accepted:
//  - a first word without the «و» or «ف» it has in the verse (a quotation that starts inside a verse), or with one
//    the narrator put before it («﴿والذين يؤمنون بالغيب﴾»);
//  - words joined or split otherwise than in the mushaf («أو ليس», «يآدم», «أين ما»);
//  - pieces joined by «…», «...», «..», «*», «إلى قوله» or «الآية»: each piece on its own;
//  - verse numbers and brackets inside the quotation;
//  - in the books that print the mushaf's script (PRINTED_MUSHAF), its «أ» for «ءا» («الأخرة»).
// Only one-word quotations are skipped. A quotation that differs on purpose (another reading the author names, a verse
// quoted in part) is listed with its reason in quotes-allow.json; a slip is fixed in the segment through
// pipeline/build/quote-fixes.json, which the source builds apply (pipeline/lib/quote-fixes.ts).
// Usage: node pipeline/check/quotes.ts [--near]   (--near: show the closest mushaf wording for each hit)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { contentDir } from '../lib/paths.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';

/**
 * Hamza in one form wherever it sits (أ إ ؤ ئ ء and the mushaf's hamza signs). «آ» stays an alef, as normaliseLoose
 * makes it: some copies write the mushaf's lengthening sign as «آ» («يُهْلِكُنَآ», «السمآء»), and the modern text covers
 * «آمنوا».
 */
const hamza = (w: string): string => w.replace(/\u0623\u0653/g, '\u0621\u0627').replace(/[\u0623\u0625\u0624\u0626]|\u0654|\u0655/g, '\u0621'); // «أٓ»: hamza and a long alef («الأٓخرة»)
/** The matching form of a word: loose normalisation after hamza is unified; no digits, nothing but letters. */
export const key = (w: string): string => normaliseLoose(hamza(w)).replace(/[\d\u0660-\u0669\s]/g, '');
/**
 * A mushaf word as a pattern: the letters the Uthmani script writes small (superscript alef, small yaa and waw) may be
 * written out or left out, and a closing open «ت» may be written «ة» («نعمت»/«نعمة», «سموت»/«سموات»/«سماوات»).
 */
function pattern(uthmani: string): RegExp {
  const marked = hamza(uthmani)
    .replace(/\u0670/g, '1')
    .replace(/\u06e6|\u06e7/g, '2')
    .replace(/\u06e5/g, '3');
  const k = normaliseLoose(marked).replace(/[\s\u0660-\u0669]/g, '');
  const body = k
    .replace(/[1-3]+(?=[1-3])/g, '')
    .replace(/1/g, '\u0627?')
    .replace(/2/g, '\u064a?')
    .replace(/3/g, '\u0648?')
    .replace(/\u062a$/, '[\u062a\u0647]');
  return new RegExp(`^${body}$`);
}
/** The same pattern for a book that prints the mushaf's script, where «ءا» is drawn as one alef with a hamza. */
const printedPattern = (p: RegExp): RegExp => new RegExp(p.source.replace(/\u0621\u0627(?!\?)/g, '\u0621\u0627?'));
/** For finding where a run may start: the matching form without alef. */
const coarse = (k: string): string => k.replace(/\u0627/g, '');

/**
 * One mushaf word. Where the two texts split words differently («يا أيها» / «يٰٓأيها»), the side with more words gives
 * the positions and the first of them carries the other side's word as `alt`, which a quotation may use instead, covering
 * `alt.span` positions.
 */
type Word = { forms: Set<string>; pat?: RegExp; alt?: { forms: Set<string>; pat?: RegExp; span: number }; s: number; a: number };
const printedCache = new WeakMap<RegExp, RegExp>();
const fits = (w: { forms: Set<string>; pat?: RegExp }, q: string, printed = false): boolean => {
  if (w.forms.has(q) || (w.pat?.test(q) ?? false)) return true;
  if (!printed || !w.pat) return false;
  let pp = printedCache.get(w.pat);
  if (!pp) printedCache.set(w.pat, (pp = printedPattern(w.pat)));
  return pp.test(q);
};
/** A word with its small letters written out and without alef and hamza: to line the two texts up. */
const skel = (k: string): string => k.replace(/[\u0627\u0621]/g, '');

/** The two texts of a verse that split its words differently, lined up on the words they share (longest common run). */
function align(uRaw: string[], uth: string[], pats: RegExp[], mod: string[], s: number, a: number): Word[] {
  const us = uRaw.map((w) =>
    skel(
      key(
        w
          .replace(/\u0670/g, '\u0627')
          .replace(/\u06e6|\u06e7/g, '\u064a')
          .replace(/\u06e5/g, '\u0648'),
      ),
    ),
  );
  const ms = mod.map(skel);
  const L = Array.from({ length: uth.length + 1 }, () => Array.from({ length: mod.length + 1 }, () => 0));
  for (let i = uth.length - 1; i >= 0; i--)
    for (let j = mod.length - 1; j >= 0; j--) L[i]![j] = us[i] === ms[j] ? L[i + 1]![j + 1]! + 1 : Math.max(L[i + 1]![j]!, L[i]![j + 1]!);
  const out: Word[] = [];
  let i = 0;
  let j = 0;
  // the unshared words before the next shared one: a word on one side that is two on the other («يٰشعيب» / «يا شعيب»)
  // becomes an `alt`; the rest pair off in order
  const gap = (i1: number, j1: number) => {
    while (i < i1 || j < j1) {
      const nu = i1 - i;
      const nm = j1 - j;
      if (nu === 0 || nm === 0) {
        for (; i < i1; i++) out.push({ forms: new Set([uth[i]!]), pat: pats[i], s, a });
        for (; j < j1; j++) out.push({ forms: new Set([mod[j]!]), s, a });
      } else if (nu === nm) {
        out.push({ forms: new Set([uth[i]!, mod[j]!]), pat: pats[i], s, a });
        i++;
        j++;
      } else if (nm > nu && (us[i] === ms[j]! + ms[j + 1]! || nu === 1)) {
        out.push({ forms: new Set([mod[j]!]), s, a, alt: { forms: new Set([uth[i]!]), pat: pats[i], span: 2 } });
        out.push({ forms: new Set([mod[j + 1]!]), s, a });
        i++;
        j += 2;
      } else if (nu > nm && (ms[j] === us[i]! + us[i + 1]! || nm === 1)) {
        out.push({ forms: new Set([uth[i]!]), pat: pats[i], s, a, alt: { forms: new Set([mod[j]!]), span: 2 } });
        out.push({ forms: new Set([uth[i + 1]!]), pat: pats[i + 1], s, a });
        i += 2;
        j++;
      } else {
        out.push({ forms: new Set([uth[i]!, mod[j]!]), pat: pats[i], s, a });
        i++;
        j++;
      }
    }
  };
  while (i < uth.length && j < mod.length) {
    if (us[i] === ms[j] && L[i]![j] === L[i + 1]![j + 1]! + 1) {
      out.push({ forms: new Set([uth[i]!, mod[j]!]), pat: pats[i], s, a });
      i++;
      j++;
      continue;
    }
    // the next shared word on a longest common run (nearest first), and the unshared words before it on each side
    let i1 = uth.length;
    let j1 = mod.length;
    if (L[i]![j]! > 0)
      for (let d = 1, found = false; !found && d <= uth.length - i + mod.length - j; d++)
        for (let di = 0; di <= d; di++) {
          const x = i + di;
          const y = j + d - di;
          if (x < uth.length && y < mod.length && us[x] === ms[y] && L[x]![y] === L[i]![j]) {
            i1 = x;
            j1 = y;
            found = true;
            break;
          }
        }
    if (i1 === i && j1 === j) break;
    gap(i1, j1);
  }
  gap(uth.length, mod.length);
  return out;
}

/** The mushaf as one run of words, each with its spellings; and the words by form, to find where a run can start. */
type Joined = { text: string; starts: Set<number>; ends: Set<number> };
/** Words written without spaces, with where each starts and ends. */
function joinedRun(ws: string[]): Joined {
  const starts = new Set<number>();
  const ends = new Set<number>();
  let n = 0;
  for (const w of ws) {
    starts.add(n);
    n += w.length;
    ends.add(n);
  }
  return { text: ws.join(''), starts, ends };
}
export function loadMushaf(dir = contentDir): { words: Word[]; at: Map<string, number[]>; joined: Joined[] } {
  const modern = new Map<string, string[]>();
  let basmala: string[] = [];
  for (const line of readFileSync(path.join(dir, 'search', 'tanzil-simple-clean.txt'), 'utf8').split('\n')) {
    const m = /^(\d+)\|(\d+)\|(.*)$/.exec(line);
    if (!m) continue;
    let ws = m[3]!.split(/\s+/).map(key).filter(Boolean);
    if (m[1] === '1' && m[2] === '1') basmala = ws;
    else if (m[2] === '1' && ws.slice(0, basmala.length).join(' ') === basmala.join(' ')) ws = ws.slice(basmala.length);
    modern.set(`${m[1]}:${m[2]}`, ws);
  }
  const words: Word[] = [];
  const uRun: string[] = [];
  const sRun: string[] = [];
  for (let s = 1; s <= 114; s++) {
    const surah = JSON.parse(readFileSync(path.join(dir, 'quran', `surah-${s}.json`), 'utf8')) as {
      verses: { s: number; a: number; words: { t: string; end?: boolean }[] }[];
    };
    for (const v of surah.verses) {
      const raw = v.words.filter((w) => !w.end && key(w.t));
      const uth = raw.map((w) => key(w.t));
      const pats = raw.map((w) => pattern(w.t));
      const mod = modern.get(`${v.s}:${v.a}`) ?? [];
      uRun.push(...uth);
      sRun.push(...mod);
      if (uth.length === mod.length) uth.forEach((u, i) => words.push({ forms: new Set([u, mod[i]!]), pat: pats[i], s: v.s, a: v.a }));
      else
        words.push(
          ...align(
            raw.map((w) => w.t),
            uth,
            pats,
            mod,
            v.s,
            v.a,
          ),
        );
    }
  }
  const at = new Map<string, number[]>();
  words.forEach((w, i) => new Set([...w.forms, ...(w.alt?.forms ?? [])].map(coarse)).forEach((f) => (at.get(f) ?? at.set(f, []).get(f)!).push(i)));
  // the same texts without spaces, for quotations that join or split words differently («أينما» / «أين ما»), with where
  // their words start and end: a quotation must start and end on a word's edge
  return { words, at, joined: [joinedRun(uRun), joinedRun(sRun)] };
}

// pieces of one quotation (no \b: JavaScript's word boundary does not see Arabic letters)
const PIECE = /\s*(?:\.\s?\.(?:\s?\.)*|…|\*|(?<![\u0621-\u064a])(?:إلى قوله(?: تعالى)?|الآية|الاية|الآيَةَ)(?![\u0621-\u064a]))\s*/;

/** Can the quotation words from k on be read from mushaf position i on? Each word plainly or by a word's `alt`; and
 *  one quotation word may be two of the mushaf's («أينما» / «أين ما») or two quotation words one («أو ليس» / «أوليس»). */
function from(q: string[], k: number, i: number, m: ReturnType<typeof loadMushaf>, printed: boolean, depth = 0): boolean {
  if (k === q.length) return true;
  const w = m.words[i];
  if (!w || depth > 400) return false;
  if (fits(w, q[k]!, printed) && from(q, k + 1, i + 1, m, printed, depth + 1)) return true;
  if (w.alt && fits(w.alt, q[k]!, printed) && from(q, k + 1, i + w.alt.span, m, printed, depth + 1)) return true;
  if (k + 1 < q.length && fits(w, q[k]! + q[k + 1]!, printed) && from(q, k + 2, i + 1, m, printed, depth + 1)) return true;
  const next = m.words[i + 1];
  if (next) for (const a of w.forms) for (const b of next.forms) if (a + b === q[k] && from(q, k + 1, i + 2, m, printed, depth + 1)) return true;
  return false;
}

/** Does this run of quotation words occur in the mushaf? The first word may lack the «و»/«ف» the verse gives it. */
function occurs(q: string[], m: ReturnType<typeof loadMushaf>, printed = false): boolean {
  // the first word as quoted, with the «و»/«ف» the verse gives it, or without one the narrator put before it
  const first = [q[0]!, 'و' + q[0]!, 'ف' + q[0]!, ...(/^[وف]../.test(q[0]!) ? [q[0]!.slice(1)] : [])];
  for (const f of first) for (const i of m.at.get(coarse(f)) ?? []) if (from([f, ...q.slice(1)], 0, i, m, printed)) return true;
  if (q.length > 1) for (const i of m.at.get(coarse(q[0]! + q[1]!)) ?? []) if (from([q[0]! + q[1]!, ...q.slice(2)], 0, i, m, printed)) return true; // «أو ليس» / «أوليس»
  const flat = q.join('');
  return m.joined.some((j) => {
    for (let at = j.text.indexOf(flat); at >= 0; at = j.text.indexOf(flat, at + 1)) if (j.starts.has(at) && j.ends.has(at + flat.length)) return true;
    return false;
  });
}

/** Whether a quotation (the text inside «﴿﴾») matches the mushaf; one-word quotations are not judged. */
export function quoteOk(raw: string, m: ReturnType<typeof loadMushaf>, printed = false): boolean | null {
  const pieces = raw
    .split(PIECE)
    .map((p) =>
      p
        .replace(/[([{][\d\u0660-\u0669\s]*[)\]}]/g, ' ')
        .split(/\s+/)
        .map(key)
        .filter(Boolean),
    )
    .filter((p) => p.length);
  if (pieces.reduce((n, p) => n + p.length, 0) < 2) return null;
  return pieces.every((p) => occurs(p, m, printed));
}

/** The closest mushaf wording: the run that shares the most words with the quotation, for a reviewer. */
export function nearest(raw: string, m: ReturnType<typeof loadMushaf>): { key: string; text: string; same: number } | null {
  const q = raw.split(/\s+/).map(key).filter(Boolean);
  let best: { i: number; same: number } | null = null;
  const seen = new Set<number>();
  q.forEach((w, j) => {
    for (const i0 of m.at.get(coarse(w)) ?? []) {
      const i = i0 - j;
      if (i < 0 || seen.has(i)) continue;
      seen.add(i);
      let same = 0;
      for (let k = 0; k < q.length && i + k < m.words.length; k++) if (fits(m.words[i + k]!, q[k]!)) same++;
      if (!best || same > best.same) best = { i, same };
    }
  });
  if (!best) return null;
  const { i, same } = best as { i: number; same: number };
  const run = m.words.slice(i, i + q.length + 1);
  return { key: `${run[0]!.s}:${run[0]!.a}`, text: run.map((w) => [...w.forms].at(-1)).join(' '), same };
}

/**
 * Books whose verses are in the mushaf's script as their print has it, read from the page images or checked against
 * them: the print draws «ءا» as one alef with a hamza («ٱلۡأَخِرِ», «لِأَدَمَ»), so there a «أ» inside a word may stand
 * for «ءا» («الأخرة», «لأيات»). Elsewhere a missing madda is a slip («أمنوا» for «آمنوا»).
 */
const PRINTED_MUSHAF = new Set([
  'samarrai-tabir',
  'samarrai-lamasat',
  'samarrai-kalima',
  'samarrai-asrar',
  'samarrai-asila',
  'samarrai-qabasat',
  'samarrai-maqam',
  'samarrai-tariq',
  'samarrai-jumla',
]);

export type Hit = { seg: string; book: string; file: string; quote: string };
/** A quotation that differs on purpose, with why, and the segments that hold it. */
type Allow = { quote: string; why: string; segs: string[] };

/** Every quotation that does not match the mushaf and is not explained in quotes-allow.json. */
export function check(dir = contentDir): { hits: Hit[]; checked: number; stale: { seg: string; quote: string }[] } {
  const m = loadMushaf(dir);
  const allowFile = path.join(path.dirname(fileURLToPath(import.meta.url)), 'quotes-allow.json');
  const allow: Allow[] = existsSync(allowFile) ? JSON.parse(readFileSync(allowFile, 'utf8')) : [];
  const allowed = new Set(allow.flatMap((x) => x.segs.map((s) => `${s}\u0000${x.quote}`)));
  const used = new Set<string>();
  const hits: Hit[] = [];
  let checked = 0;
  const root = path.join(dir, 'sources');
  for (const s of readdirSync(root).toSorted((x, y) => Number(x) - Number(y))) {
    for (const f of readdirSync(path.join(root, s))) {
      const file = path.join('sources', s, f);
      const d = JSON.parse(readFileSync(path.join(root, s, f), 'utf8')) as { segments: { id: string; book: string; text: string }[] };
      for (const seg of d.segments) {
        for (const x of seg.text.matchAll(/﴿([^﴾]{1,1500})﴾/g)) {
          const ok = quoteOk(x[1]!, m, PRINTED_MUSHAF.has(seg.book));
          if (ok === null) continue;
          checked++;
          if (ok) continue;
          const k = `${seg.id}\u0000${x[1]}`;
          if (allowed.has(k)) {
            used.add(k);
            continue;
          }
          hits.push({ seg: seg.id, book: seg.book, file, quote: x[1]! });
        }
      }
    }
  }
  const stale = allow.flatMap((x) => x.segs.filter((s) => !used.has(`${s}\u0000${x.quote}`)).map((seg) => ({ seg, quote: x.quote })));
  return { hits, checked, stale };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1])) {
  const near = process.argv.includes('--near');
  const { hits, checked, stale } = check();
  const m = near ? loadMushaf() : null;
  const seen = new Set<string>();
  for (const h of hits) {
    const once = `${h.seg}\u0000${h.quote}`;
    if (seen.has(once)) continue;
    seen.add(once);
    const n = m ? nearest(h.quote, m) : null;
    console.log(`${h.seg}\t«${h.quote}»${n ? `\t→ ${n.key}: ${n.text}` : ''}`);
  }
  for (const s of stale) console.log(`stale allow entry (no longer in the texts): ${s.seg} «${s.quote}»`);
  console.error(`${checked} quotations checked; ${hits.length} do not match the mushaf; ${stale.length} stale allow entries`);
  process.exitCode = hits.length || stale.length ? 1 : 0;
}
