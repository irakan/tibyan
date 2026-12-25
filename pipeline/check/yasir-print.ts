// Every word of an `ibn-kathir` segment against al-Yasir's page (D82): a segment's text is what «اليسير» prints,
// nothing more and nothing less. The segment's words are aligned with Tesseract's OCR of its al-Yasir pages
// (sources/al-yasir/ocr, printed page = PDF page − 1), allowing for OCR noise:
//  - a word the OCR misreads is a substitution: the segment's words and the OCR's at that place are compared as
//    strings, and close strings pass;
//  - numbers are not compared (the OCR reads the print's digits as noise), nor honorifics (printed as glyphs);
//  - Quran quotes and the Prophet's ﷺ words are printed in fonts the OCR garbles: there, any OCR text of about the
//    same length passes.
// Two kinds of hit:
//  - extra: segment words with nothing like them on the page (full-text words al-Yasir does not print);
//  - missing: two or more words on the page, between words the segment has, that the segment lacks (al-Yasir's
//    words the segment dropped), unless they are the verse al-Yasir prints as a heading. Where the OCR lost a line
//    without leaving it blank (two of the segment's words follow each other in it across a line break), the second
//    OCR (archive.org's) is read between the same words.
// Usage: node pipeline/check/yasir-print.ts [unit …]   (default: every ibn-kathir segment of al-Fatiha and al-Baqara)
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { contentDir, sourcesDir } from '../lib/paths.ts';
import { alignGap, HONORIFICS, sim, tokenize, type Word } from '../lib/align.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { tafsirApp } from '../lib/sources.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import type { Segment } from '../../src/lib/content/schema.ts';

/** One OCR word: loose-normalised, with its printed page and line. */
type OcrWord = { norm: string; page: number; line: number };
type OcrPage = { words: OcrWord[]; lines: string[] };
const pages = new Map<number, OcrPage | null>();
function ocrPage(page: number): OcrPage | null {
  if (pages.has(page)) return pages.get(page)!;
  const file = path.join(sourcesDir, 'al-yasir', 'ocr', `p${String(page + 1).padStart(4, '0')}.txt`);
  let out: OcrPage | null = null;
  if (existsSync(file)) {
    // the first line is the running head (surah, verses, volume)
    const lines = readFileSync(file, 'utf8').split('\n').slice(1);
    const words: OcrWord[] = [];
    lines.forEach((l, line) => {
      for (const w of normaliseLoose(l).split(' ')) if (w) words.push({ norm: w, page, line });
    });
    out = { words, lines };
  }
  pages.set(page, out);
  return out;
}

const DIGIT = /[0-9\u0660-\u0669]/;
/** Words that only the OCR's reading of the print's glyphs produces, and stray letters. */
const noise = (w: string) => w.length < 2 || DIGIT.test(w);
const SIM = 0.6;
const joined = (xs: string[]) => xs.join('');

/** Words of the Quran verses a segment covers, for telling al-Yasir's verse headings from missing words. */
let tanzil: Map<string, string[]> | null = null;
function verseWords(keys: string[]): Set<string> {
  if (!tanzil) {
    tanzil = new Map();
    for (const l of readFileSync(path.join(contentDir, 'search', 'tanzil-simple-clean.txt'), 'utf8').split('\n')) {
      const m = /^(\d+)\|(\d+)\|(.*)$/.exec(l);
      if (m) tanzil.set(`${m[1]}:${m[2]}`, normaliseLoose(m[3]!).split(' '));
    }
  }
  const out = new Set<string>();
  for (const k of keys) for (const w of tanzil.get(k) ?? []) out.add(w);
  return out;
}

/**
 * The archive.org OCR of the same volume (sources/al-yasir/AlYaseerIbnKathir1_djvu.txt), a second reading of the
 * print: its words, honorifics left out, joined with a space at each end. A run of segment words the page's OCR
 * misread is printed if this reading has it, with two words of the segment on each side (the file has no page
 * breaks, so the context stands in for the page).
 */
let djvuText: string | null = null;
function djvu(): string {
  if (djvuText === null) {
    const file = path.join(sourcesDir, 'al-yasir', 'AlYaseerIbnKathir1_djvu.txt');
    const words = existsSync(file) ? normaliseLoose(readFileSync(file, 'utf8')).split(' ').filter(Boolean) : [];
    djvuText = ` ${withoutHonorifics(words.map((norm) => ({ norm, page: 0, line: 0 })))
      .map((w) => w.norm)
      .join(' ')} `;
  }
  return djvuText;
}

/** `at`: where in the segment's text (a character offset): the extra words' start, or the place the missing words belong. */
export type PrintHit = { kind: 'extra' | 'missing'; page: number; text: string; ocr: string; at: number };

/** Grades, collections and attributions: a single one of these, absent from the page, is a hit (not OCR noise). */
const WEIGHTY = new Set(
  'صحيح حسن ضعيف جيد غريب منكر مرسل موقوف مرفوع اسناده اسناد البخاري مسلم احمد الترمذي النسائي داود ماجه الحاكم رواه اخرجه اخرجاه رواه روي'.split(' '),
);
/** Quran quotes «﴿…﴾» with the reference after them: positions in the text. */
function quranSpans(text: string): [number, number][] {
  const out: [number, number][] = [];
  for (const m of text.matchAll(/﴿[^﴾]*﴾(?:\s*(?:الْآيَةَ|الآية|الْآيَاتِ|الآيات))?(?:\s*\[[^[\]\n]{1,40}\])?/g)) out.push([m.index!, m.index! + m[0].length]);
  return out;
}
/** three words from the k-th on, as one key */
const trigram = (ws: string[], k: number) => `${ws[k]} ${ws[k + 1]} ${ws[k + 2]}`;

/**
 * Honorifics as al-Yasir prints them: the full text's (align.ts), and the same with «تعالى» after the name of God
 * («رضي الله تعالى عنهم» for «رضي الله عنهم»), which is the same formula.
 */
const PRINTED_HONORIFICS = [...HONORIFICS, ...HONORIFICS.filter((p) => p.includes('الله')).map((p) => p.toSpliced(p.indexOf('الله') + 1, 0, 'تعالي'))];
/** The OCR's words with the honorifics left out, as the segment's are (align.ts `tokenize`). */
function withoutHonorifics(words: OcrWord[]): OcrWord[] {
  const out: OcrWord[] = [];
  for (let i = 0; i < words.length;) {
    const h = PRINTED_HONORIFICS.find((p) => p.every((x, k) => words[i + k]?.norm === x));
    if (h) i += h.length;
    else out.push(words[i++]!);
  }
  return out;
}

/**
 * Where a segment's text and al-Yasir's printed pages differ: its al-Yasir pages (`alsoIn`), with a page on each
 * side. `vocab`: words that are words (the full text's), so the OCR's misreadings of glyphs and frames don't count
 * as missing words; without it every OCR word counts.
 */
export function yasirPrintHits(
  seg: Pick<Segment, 'id' | 'text' | 'covers' | 'alsoIn'>,
  vocab?: Set<string>,
  neighbours: Pick<Segment, 'text'>[] = [],
): PrintHit[] {
  const yasir = seg.alsoIn?.find((x) => x.book === 'al-yasir');
  if (!yasir?.pages.length) return [];
  const first = Math.min(...yasir.pages);
  const last = Math.max(...yasir.pages);
  const raw: OcrWord[] = [];
  const lineText = new Map<string, string>();
  for (let p = first - 1; p <= last + 1; p++) {
    const pg = ocrPage(p);
    if (!pg) continue;
    raw.push(...pg.words);
    pg.lines.forEach((l, i) => lineText.set(`${p}:${i}`, l));
  }
  // no OCR of the pages (sources/al-yasir is not in this checkout): nothing to compare against
  if (!raw.length) return [];
  const ocr = withoutHonorifics(raw);
  const S: Word[] = tokenize(seg.text);
  const quran = quranSpans(seg.text);
  const inQuran = (w: Word) => quran.some(([a, b]) => w.from >= a && w.from < b);
  const s = S.map((x) => x.norm);
  const o = ocr.map((x) => x.norm);
  const styled = Uint8Array.from(S, (x) => (x.styled ? 1 : 0));
  const at = align(s, o, styled);

  const hits: PrintHit[] = [];
  const lineOf = (j: number) => {
    const w = ocr[Math.min(Math.max(j, 0), ocr.length - 1)];
    return w ? (lineText.get(`${w.page}:${w.line}`) ?? '') : '';
  };
  const real = (w: string) => !noise(w) && (!vocab || vocab.has(w));
  // words of the segments that share its pages (missing words may be theirs): word trigrams
  const theirs = new Set<string>();
  for (const x of neighbours) {
    const ws = tokenize(x.text).map((w) => w.norm);
    for (let k = 0; k + 2 < ws.length; k++) theirs.add(trigram(ws, k));
  }
  const elsewhere = (ws: string[]) => {
    let n = 0;
    for (let k = 0; k + 2 < ws.length; k++) if (theirs.has(trigram(ws, k))) n++;
    return ws.length >= 8 && n >= 0.5 * (ws.length - 2);
  };
  // a blank OCR line between two OCR words, or a page break: a line the OCR read nothing of
  const blankBetween = (j0: number, j1: number) => {
    const a = ocr[j0];
    const b = ocr[j1];
    if (!a || !b) return false;
    if (a.page !== b.page) return true;
    const lines = ocrPage(a.page)!.lines;
    for (let l = a.line + 1; l < b.line; l++) if (!lines[l]!.trim()) return true;
    return false;
  };
  const heading = verseWords(seg.covers);
  /** words the second OCR reads between segment words i and n (anchored on the segment's three words up to i, and n with the word after it) */
  const lostLine = (i: number, n: number): string[] => {
    const a = ocr[at[i]!]!;
    const b = ocr[at[n]!]!;
    if (a.page !== b.page || a.line === b.line || i < 2 || n + 1 >= s.length) return [];
    const text = djvu();
    const left = ` ${s.slice(i - 2, i + 1).join(' ')} `;
    const k = text.indexOf(left);
    if (k < 0 || text.indexOf(left, k + 1) >= 0) return [];
    const next = text.slice(k + left.length).split(' ', 12);
    for (let m = 0; m + 1 < next.length; m++)
      if (next[m] === s[n] && next[m + 1] === s[n + 1]) {
        if (m === 0) return [];
        // the second OCR's misreadings (digits, stray letters) aside, its words must be words (one alone, a long
        // one), and words the first OCR has on the lines around are its reading order, not a lost line
        const between = next.slice(0, m).filter((w) => !noise(w));
        const near = ocrPage(a.page)!.words.filter((w) => w.line >= a.line - 2 && w.line <= b.line + 2);
        const inOrder = near.some((w, j) => w.norm === between[0] && (between.length === 1 || near[j + 1]?.norm === between[1]));
        const ok =
          m <= 10 && between.length > 0 && (between.length > 1 || between[0]!.length >= 4) && between.filter(real).length >= 0.8 * between.length && !inOrder;
        return ok ? between : [];
      }
    return [];
  };
  const matched = (i: number) => at[i]! >= 0;
  for (let i = 0; i < s.length;) {
    if (matched(i)) {
      // OCR words between this word's match and the next word's: words the segment lacks (a takhrij's number
      // between them, which the OCR reads as noise, does not count)
      let n = i + 1;
      while (n < s.length && !matched(n) && noise(s[n]!)) n++;
      if (n < s.length && matched(n) && at[n]! > at[i]! + 1) {
        const gap = ocr.slice(at[i]! + 1, at[n]!);
        const words = gap.filter((w) => real(w.norm));
        const verse = words.filter((w) => heading.has(w.norm)).length;
        // a gap the OCR could not read (a verse in Uthmani script, a frame): fewer than 7 in 10 of its words are
        // words; unless it opens with a verse heading «وقوله تعالى:», which the segment then lacks
        const readable = words.length >= 0.7 * gap.filter((w) => !noise(w.norm)).length;
        const lemma = /^(و|ف)?قوله$/.test(gap[0]!.norm);
        // one word is enough when it is «عن»: a chain's link the committee wrote («روى البخاري [٤٢٣٨] عن البراء»)
        const link = words.length === 1 && words[0]!.norm === 'عن';
        if ((words.length >= 2 || link) && verse < 0.6 * words.length && (readable || lemma) && !elsewhere(words.map((w) => w.norm)))
          hits.push({ kind: 'missing', page: gap[0]!.page, text: gap.map((w) => w.norm).join(' '), ocr: lineOf(at[i]! + 1), at: S[i]!.to });
      } else if (n < s.length && matched(n) && at[n] === at[i]! + 1) {
        // the two words follow each other in the OCR across a line break: the OCR may have lost the line between
        // (a short last line, «إسناده صحيح.» after «وهذا»). The second OCR reads it: words between the same
        // neighbours there are words the segment lacks
        const lost = lostLine(i, n);
        if (lost.length && lost.filter((w) => heading.has(w)).length < 0.6 * lost.length && !elsewhere(lost))
          hits.push({ kind: 'missing', page: ocr[at[n]!]!.page, text: lost.join(' '), ocr: lineOf(at[i]!), at: S[i]!.to });
      }
      i++;
      continue;
    }
    // a run of segment words with no match, against the OCR words between its matched neighbours
    let e = i;
    while (e < s.length && !matched(e)) e++;
    const run = S.slice(i, e);
    const prev = i > 0 ? at[i - 1]! : -1;
    const next = e < s.length ? at[e]! : -1;
    const gap = prev >= 0 && next >= 0 ? ocr.slice(prev + 1, next) : [];
    const plain = run.filter((w) => !noise(w.norm) && !inQuran(w));
    const verse = run.filter((w) => !noise(w.norm) && inQuran(w)).length;
    const gapWords = gap.filter((w) => !noise(w.norm)).map((w) => w.norm);
    const like = (a: string[], b: string[], min: number) => b.length > 0 && sim(joined(a), joined(b)) >= min;
    const styledRun = plain.length > 0 && plain.filter((w) => w.styled).length >= 0.5 * plain.length;
    // the page has something there the OCR could not read (a hadith or verse in a styled font): fewer than 7 in 10
    // of its words are words
    const unread = gapWords.length > 0 && !!vocab && gapWords.filter((w) => vocab.has(w)).length < 0.7 * gapWords.length;
    // the second OCR reads the run with two of the segment's words on each side
    const read = i > 1 && e + 1 < s.length && djvu().includes(` ${s.slice(i - 2, e + 2).join(' ')} `);
    // at most a line of words where the OCR read a line as blank (a hadith in a bold vocalised font)
    const lineLost = run.length <= 16 && blankBetween(prev, next);
    // one word the OCR ran into a neighbour («بعد ما» read «بعدما»): the neighbour's OCR word reads as both
    const into = (j: number, both: string, alone: string) => j >= 0 && sim(ocr[j]!.norm, both) >= 0.7 && sim(ocr[j]!.norm, both) > sim(ocr[j]!.norm, alone);
    const glued = run.length === 1 && (into(prev, s[i - 1]! + s[i]!, s[i - 1]!) || (e < s.length && into(next, s[i]! + s[e]!, s[e]!)));
    // a line the first OCR lost without leaving it blank, which the second OCR reads: most of the second OCR's words
    // between the neighbours are the run's, and they are not a word or two standing for a long run
    const runWords = new Set(run.map((w) => w.norm));
    const lost = prev >= 0 && next === prev + 1 && run.length <= 16 ? lostLine(i - 1, e) : [];
    const lostRead = lost.length > 0 && lost.length >= 0.3 * plain.length && lost.filter((w) => runWords.has(w)).length >= 0.6 * lost.length;
    const passes =
      prev < 0 || next < 0 || unread || read || lineLost || glued || lostRead
        ? true // the segment's first or last words: the page around them is another passage's
        : !plain.length
          ? verse < 3 || gap.length > 0 || blankBetween(prev, next) // a Quran quote: printed in a script the OCR garbles or leaves out
          : plain.length === 1
            ? // one word: a misreading where the OCR has a word there; where it has none (the words on each side
              // follow each other on the page), the word is not printed, unless the OCR may have dropped it
              (gap.length > 0 && !WEIGHTY.has(plain[0]!.norm.replace(/^[وف]/, ''))) || like([plain[0]!.norm], gapWords, 0.5)
            : like(
                plain.map((w) => w.norm),
                gapWords,
                styledRun ? 0.35 : 0.5,
              );
    if (!passes)
      hits.push({
        kind: 'extra',
        page: (gap[0] ?? ocr[Math.max(prev, 0)])?.page ?? first,
        text: seg.text.slice(run[0]!.from, run.at(-1)!.to),
        ocr: gap.length ? gap.map((w) => w.norm).join(' ') : lineOf(prev + 1),
        at: run[0]!.from,
      });
    i = e;
  }
  return hits;
}

/** Where each word trigram starts (trigrams of noise alone left out). */
function trigramIndex(w: string[]): Map<string, number[]> {
  const m = new Map<string, number[]>();
  for (let i = 0; i + 2 < w.length; i++) {
    const g = trigram(w, i);
    if (g.split(' ').every(noise)) continue;
    m.set(g, [...(m.get(g) ?? []), i]);
  }
  return m;
}

/**
 * Each segment word's OCR word, or −1. Anchors: word trigrams found once on each side, chained in order; between
 * them, alignGap (affine gaps: a run of segment words the page lacks is one omission). A pair counts only when the
 * words are alike (sim ≥ SIM).
 */
function align(s: string[], o: string[], styled: Uint8Array): Int32Array {
  const at = new Int32Array(s.length).fill(-1);
  const cs = trigramIndex(s);
  const co = trigramIndex(o);
  const pairs: [number, number][] = [];
  for (const [g, is] of cs) {
    const js = co.get(g);
    if (is.length === 1 && js?.length === 1) pairs.push([is[0]!, js[0]!]);
  }
  pairs.sort((x, y) => x[0] - y[0]);
  // longest chain increasing in both (patience over the OCR index)
  const tails: number[] = [];
  const prev = new Int32Array(pairs.length).fill(-1);
  pairs.forEach(([, j], k) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (pairs[tails[mid]!]![1] < j) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[k] = tails[lo - 1]!;
    tails[lo] = k;
  });
  const chain: [number, number][] = [];
  for (let k = tails.at(-1) ?? -1; k >= 0; k = prev[k]!) chain.unshift(pairs[k]!);
  // anchors must not overlap: each covers three words on each side
  const anchors: [number, number][] = [];
  for (const [i, j] of chain) {
    const l = anchors.at(-1);
    if (!l || (i >= l[0] + 3 && j >= l[1] + 3)) anchors.push([i, j]);
  }
  const fill = (s0: number, s1: number, o0: number, o1: number) => {
    if (s1 <= s0 || o1 <= o0) return;
    const sub = alignGap(s.slice(s0, s1), o.slice(o0, o1), styled.slice(s0, s1));
    for (let k = 0; k < sub.length; k++) {
      const j = sub[k]!;
      if (j >= 0 && sim(s[s0 + k]!, o[o0 + j]!) >= SIM) at[s0 + k] = o0 + j;
    }
  };
  const EDGE = 400;
  let si = 0;
  let oi = anchors.length ? Math.max(0, anchors[0]![1] - (anchors[0]![0] + EDGE)) : 0;
  for (const [i, j] of anchors) {
    fill(si, i, oi, j);
    for (let k = 0; k < 3; k++) at[i + k] = j + k;
    si = i + 3;
    oi = j + 3;
  }
  fill(si, s.length, oi, Math.min(o.length, oi + (s.length - si) + EDGE));
  return at;
}

// --- CLI: every ibn-kathir segment -------------------------------------------------------------
/** Every word of Ibn Kathir's full text on al-Fatiha and al-Baqara (tafsir.app). */
export async function fullTextVocab(): Promise<Set<string>> {
  const vocab = new Set<string>();
  for (const s of [1, 2])
    for (let a = 1; a <= verseCounts[s - 1]!; a++) {
      // one at a time: an entry not yet cached is fetched from tafsir.app
      const e = await tafsirApp('ibn-katheer', s, a);
      if (e?.start === a) for (const w of normaliseLoose(e.text).split(' ')) vocab.add(w);
    }
  return vocab;
}

/** A hit the check cannot tell from OCR noise, explained (yasir-print-allow.json): found by its words. */
type Allowed = { seg: string; kind: PrintHit['kind']; page: number; text: string; why: string };
let allowed: Allowed[] | null = null;
function allowList(): Allowed[] {
  allowed ??= JSON.parse(readFileSync(new URL('./yasir-print-allow.json', import.meta.url), 'utf8')) as Allowed[];
  return allowed;
}
const explains = (a: Allowed, h: PrintHit) => a.kind === h.kind && a.page === h.page && normaliseLoose(h.text).includes(normaliseLoose(a.text));

/** Every ibn-kathir segment of al-Fatiha and al-Baqara, in order, once each. */
export function ibnKathirSegments(from = path.join(contentDir, 'sources')): Segment[] {
  const seen = new Map<string, Segment>();
  for (const s of ['1', '2']) {
    const dir = path.join(from, s);
    const files = readdirSync(dir).toSorted((a, b) => (parseInt(a) || 0) - (parseInt(b) || 0));
    for (const f of files)
      for (const seg of (JSON.parse(readFileSync(path.join(dir, f), 'utf8')) as { segments: Segment[] }).segments)
        if (seg.book === 'ibn-kathir' && !seen.has(seg.id)) seen.set(seg.id, seg);
  }
  return [...seen.values()];
}

const yasirPages = (x: Pick<Segment, 'alsoIn'>) => x.alsoIn?.find((y) => y.book === 'al-yasir')?.pages ?? [];
/**
 * One segment's hits that the allowlist does not explain, and the allowlist's entries for it that explain none
 * (stale). `all`: every ibn-kathir segment, for the ones that share its pages.
 */
export function printFindings(seg: Segment, all: Segment[], vocab: Set<string>): { hits: PrintHit[]; stale: Allowed[] } {
  const own = new Set(yasirPages(seg));
  const neighbours = all.filter((x) => x.id !== seg.id && yasirPages(x).some((p) => own.has(p) || own.has(p - 1) || own.has(p + 1)));
  const found = yasirPrintHits(seg, vocab, neighbours);
  const mine = allowList().filter((a) => `ibn-kathir:${a.seg}` === seg.id);
  return {
    hits: found.filter((h) => !mine.some((a) => explains(a, h))),
    stale: mine.filter((a) => !found.some((h) => explains(a, h))),
  };
}

/** The gate's errors for one segment (pipeline/check/verse.ts). */
let vocabCache: Promise<Set<string>> | null = null;
let allCache: Segment[] | null = null;
/** Whether al-Yasir's page text is here (sources/al-yasir/ocr): the print check runs only where it is. */
export const printCheckAvailable = (): boolean => existsSync(path.join(sourcesDir, 'al-yasir', 'ocr'));

export async function printErrors(seg: Segment): Promise<string[]> {
  if (seg.book !== 'ibn-kathir' || !printCheckAvailable() || !yasirPages(seg).length) return [];
  vocabCache ??= fullTextVocab();
  allCache ??= ibnKathirSegments();
  const { hits, stale } = printFindings(seg, allCache, await vocabCache);
  return [
    ...hits.map(
      (h) =>
        `${seg.id}: ${h.kind === 'extra' ? 'words al-Yasir does not print' : 'words al-Yasir prints that the segment lacks'} (p. ${h.page}): «${h.text.replace(/\n/g, ' / ')}» (OCR: «${h.ocr.slice(0, 120)}»)`,
    ),
    ...stale.map((a) => `${seg.id}: yasir-print-allow.json: «${a.text}» (p. ${a.page}) explains no hit; remove it`),
  ];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2);
  const ctx = args.includes('--context');
  const raw = args.includes('--raw'); // every hit, the allowlist ignored
  const from = args.includes('--sources') ? args[args.indexOf('--sources') + 1]! : path.join(contentDir, 'sources');
  const only = new Set(args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--sources'));
  const vocab = await fullTextVocab();
  const all = ibnKathirSegments(from);
  let n = 0;
  let allowedN = 0;
  for (const seg of all) {
    if (only.size && !only.has(seg.id.slice('ibn-kathir:'.length))) continue;
    const { hits, stale } = raw ? { hits: yasirPrintHits(seg, vocab, []), stale: [] } : printFindings(seg, all, vocab);
    for (const h of hits) {
      n++;
      const near = ctx ? `\t…${seg.text.slice(Math.max(0, h.at - 80), h.at + 80).replace(/\n/g, ' / ')}…\t${h.at}` : '';
      console.log(`${seg.id}\t${h.kind}\tp${h.page}\t${h.text.replace(/\n/g, ' / ')}\t${h.ocr}${near}`);
    }
    for (const a of stale) console.log(`${seg.id}\tstale\tp${a.page}\t${a.text}\t${a.why}`);
    if (!raw) allowedN += allowList().filter((a) => `ibn-kathir:${a.seg}` === seg.id).length - stale.length;
  }
  console.error(`${n} hits in ${all.length} segments${raw ? '' : `; ${allowedN} explained by yasir-print-allow.json`}`);
}
