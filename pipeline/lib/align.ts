// Align a clean full text (Ibn Kathir) against a noisy OCR of its abridgement (al-Yasir), to find
// which words of the full text the abridgement kept.
//
// Method (like genome "seed-and-chain" alignment):
// 1. Seeds are word trigrams shared by both texts. Very common trigrams are skipped.
// 2. Chain: the highest-scoring sequence of seeds that advances in both texts. It allows omissions
//    (a big jump in the full text) and penalises extra OCR text.
// 3. Gaps between chained seeds:
//    - When both sides are of similar length, it is OCR noise, and the full-text words are kept.
//    - When the full-text side is much longer, the abridgement dropped something: only the edges
//      that fuzzily match the OCR words are kept.
// 4. Clean-up: small holes are filled; a kept island needs evidence (strong matches on content words).
import { normaliseLoose } from '../../src/lib/text/normalise.ts';

/**
 * `styled`: inside ﴿…﴾ (a Quran quotation) or "…" (the Prophet's ﷺ words). The abridgement prints
 * both in fonts the OCR garbles (Quran script; bold, fully vocalised hadith), so a mismatch there is cheap.
 */
export type Word = { norm: string; from: number; to: number; styled: boolean };

/**
 * Spans of the Prophet's ﷺ quoted words: a `"` or `«` opened right after «قال:» / «يقول:» and the like,
 * closed by the next `"` / `»` within MAX_QUOTE characters. Quote marks in the sources are not always
 * balanced, so an opener with no close in reach marks nothing.
 */
const MAX_QUOTE = 600;
function quoteSpans(t: string): [number, number][] {
  const spans: [number, number][] = [];
  const re = /["«]/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(t))) {
    const open = m.index;
    const before = t.slice(Math.max(0, open - 25), open);
    if (!/(قال|يقول|قالت|فقال|ثم قال|يقول)[^\n]{0,4}$/.test(normaliseLoose(before) + (/[:،]\s*$/.test(before) ? ' ' : ''))) {
      if (!/[:]\s*$/.test(before)) continue;
    }
    const closeCh = m[0] === '«' ? '»' : '"';
    const close = t.indexOf(closeCh, open + 1);
    if (close < 0 || close - open > MAX_QUOTE) continue;
    spans.push([open, close + 1]);
    re.lastIndex = close + 1;
  }
  return spans;
}

/** Words of an original text, loose-normalised, with their character offsets in the original. */
export function tokenize(original: string): Word[] {
  const out: Word[] = [];
  const quotes = quoteSpans(original);
  let q = 0;
  let inQuran = false;
  for (const m of original.matchAll(/\S+/g)) {
    const tok = m[0];
    const opens = tok.includes('﴿');
    const quran = inQuran || opens;
    if (opens) inQuran = true;
    if (tok.includes('﴾')) inQuran = false;
    while (q < quotes.length && quotes[q]![1] <= m.index!) q++;
    const quoted = q < quotes.length && quotes[q]![0] < m.index! + tok.length && m.index! < quotes[q]![1];
    const norm = normaliseLoose(tok).trim();
    if (!norm) continue;
    for (const part of norm.split(' ')) if (part) out.push({ norm: part, from: m.index!, to: m.index! + tok.length, styled: quran || quoted });
  }
  return dropHonorifics(out);
}

/**
 * The abridgement prints honorifics («صلى الله عليه وسلم», «رضي الله عنه») as single glyphs the OCR
 * can't read, so they are left out of the alignment. A kept span still covers them: spans run from
 * one kept word to the next.
 */
export const HONORIFICS = [
  ['صلي', 'الله', 'عليه', 'وسلم'],
  ['صلي', 'الله', 'عليه', 'واله', 'وسلم'],
  ['رضي', 'الله', 'عنه'],
  ['رضي', 'الله', 'عنها'],
  ['رضي', 'الله', 'عنهما'],
  ['رضي', 'الله', 'عنهم'],
  ['عليه', 'السلام'],
  ['عليهم', 'السلام'],
  ['عليهما', 'السلام'],
  ['عليها', 'السلام'],
  ['عليه', 'الصلاه', 'والسلام'],
  ['صلوات', 'الله', 'عليه'],
  ['صلوات', 'الله', 'وسلامه', 'عليه'],
  ['رحمه', 'الله'],
  ['رحمهم', 'الله'],
  ['تعالي', 'عنه'],
  ['عز', 'وجل'],
  ['جل', 'وعلا'],
  ['جل', 'جلاله'],
  ['سبحانه', 'وتعالي'],
  ['تبارك', 'وتعالي'],
];
function dropHonorifics(words: Word[]): Word[] {
  const out: Word[] = [];
  for (let i = 0; i < words.length;) {
    const h = HONORIFICS.find((p) => p.every((x, k) => words[i + k]?.norm === x));
    if (h) {
      i += h.length;
      continue;
    }
    out.push(words[i]!);
    i++;
  }
  return out;
}

export const trigram = (w: string[], i: number) => `${w[i]} ${w[i + 1]} ${w[i + 2]}`;

export function trigramIndex(words: string[]): Map<string, number[]> {
  const idx = new Map<string, number[]>();
  for (let i = 0; i + 2 < words.length; i++) {
    const g = trigram(words, i);
    const l = idx.get(g);
    if (l) l.push(i);
    else idx.set(g, [i]);
  }
  return idx;
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  let prev = Array.from<number>({ length: n + 1 });
  let cur = Array.from<number>({ length: n + 1 });
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    cur[0] = i;
    for (let j = 1; j <= n; j++) cur[j] = Math.min(prev[j]! + 1, cur[j - 1]! + 1, prev[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    [prev, cur] = [cur, prev];
  }
  return prev[n]!;
}
export const sim = (a: string, b: string) => (a && b ? 1 - lev(a, b) / Math.max(a.length, b.length) : 0);

/**
 * Global alignment (Gotoh, affine gaps) of a full-text gap against an OCR gap, both bounded by
 * anchors. Returns which full-text words are aligned to OCR words (kept by the abridgement).
 * - A garbled OCR word (e.g. Quran text set in a decorative font) is a cheap substitution.
 * - A run of full-text words with no OCR counterpart is one omission.
 */
export function alignGap(full: string[], ocr: string[], styled?: Uint8Array): Int32Array {
  const n = full.length;
  const m = ocr.length;
  const out = new Int32Array(n).fill(-1); // full word → aligned OCR word (−1: omitted)
  if (n === 0) return out;
  if (m === 0) return out;
  const MATCH = 2;
  const SUB_STYLED = -0.3; // a garbled word in Quran script or a vocalised hadith
  const SUB = -1.2; // anything else must actually match
  const DEL_OPEN = -2.5; // full-text words omitted by the abridgement
  const DEL_EXT = -0.05;
  const INS_OPEN = -1.5; // OCR words with no full-text counterpart (editors' additions, noise)
  const INS_EXT = -0.3;
  const NEG = -1e9;
  const W = m + 1;
  const Mx = new Float64Array((n + 1) * W).fill(NEG);
  const Dx = new Float64Array((n + 1) * W).fill(NEG);
  const Ix = new Float64Array((n + 1) * W).fill(NEG);
  Mx[0] = 0;
  for (let i = 1; i <= n; i++) Dx[i * W] = DEL_OPEN + (i - 1) * DEL_EXT;
  for (let j = 1; j <= m; j++) Ix[j] = INS_OPEN + (j - 1) * INS_EXT;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const sc = sim(full[i - 1]!, ocr[j - 1]!);
      const pair = sc >= SIM_OK ? MATCH * sc : styled?.[i - 1] ? SUB_STYLED : SUB;
      const d = (i - 1) * W + (j - 1);
      Mx[i * W + j] = Math.max(Mx[d]!, Dx[d]!, Ix[d]!) + pair;
      const u = (i - 1) * W + j;
      Dx[i * W + j] = Math.max(Mx[u]! + DEL_OPEN, Dx[u]! + DEL_EXT, Ix[u]! + DEL_OPEN);
      const l = i * W + (j - 1);
      Ix[i * W + j] = Math.max(Mx[l]! + INS_OPEN, Ix[l]! + INS_EXT, Dx[l]! + INS_OPEN);
    }
  }
  // traceback
  let i = n;
  let j = m;
  const at = (A: Float64Array) => A[i * W + j]!;
  let state: 'M' | 'D' | 'I' = at(Mx) >= at(Dx) && at(Mx) >= at(Ix) ? 'M' : at(Dx) >= at(Ix) ? 'D' : 'I';
  while (i > 0 || j > 0) {
    if (i === 0) {
      j--;
      continue;
    }
    if (j === 0) {
      i--;
      continue;
    }
    if (state === 'M') {
      out[i - 1] = j - 1;
      const d = (i - 1) * W + (j - 1);
      state = Mx[d]! >= Dx[d]! && Mx[d]! >= Ix[d]! ? 'M' : Dx[d]! >= Ix[d]! ? 'D' : 'I';
      i--;
      j--;
    } else if (state === 'D') {
      const u = (i - 1) * W + j;
      const cur = Dx[i * W + j]!;
      state = Math.abs(cur - (Dx[u]! + DEL_EXT)) < 1e-9 ? 'D' : Math.abs(cur - (Mx[u]! + DEL_OPEN)) < 1e-9 ? 'M' : 'I';
      i--;
    } else {
      const l = i * W + (j - 1);
      const cur = Ix[i * W + j]!;
      state = Math.abs(cur - (Ix[l]! + INS_EXT)) < 1e-9 ? 'I' : Math.abs(cur - (Mx[l]! + INS_OPEN)) < 1e-9 ? 'M' : 'D';
      j--;
    }
  }
  return out;
}

const MAX_OCC = 6;
const MAX_HOLE = 12;
/** words of an isnad (loose-normalised): links, kinship, honorifics */
const CHAIN_WORDS = new Set(
  'عن بن ابن ابي ابو ابا بنت قال قالت حدثنا حدثني اخبرنا اخبرني انبانا انبانا سمعت ثنا نا رسول الله صلي عليه وسلم ﷺ رضي عنه عنها عنهما عنهم يعني هو وهو و في'.split(
    ' ',
  ),
);
const CHAIN_VERB = /^(و|ف)?(حدثنا|حدثني|حدثه|اخبرنا|اخبرني|انبانا|سمعت|ثنا|رواه|روي|وروي|اخرجه|اسناده|اسناد)$/;
function isChain(words: string[]): boolean {
  if (words.some((w) => CHAIN_VERB.test(w))) return true;
  return words.filter((w) => w === 'بن' || w === 'ابن' || w === 'عن').length >= 2;
} // a trigram seen more often in the window is too common to anchor
const MIN_RUN = 5;
const SIM_OK = 0.5;

export type AlignResult = { kept: Uint8Array; ocrAt: Int32Array; seeds: number; chain: number; ocrUsed: [number, number] | null };

/**
 * A seed's weight: how far its match extends fuzzily (sim ≥ SIM_OK, one miss tolerated) on both
 * sides, in trigrams. A trigram that recurs in the text («عن أبي هريرة») is decided by its context:
 * the true occurrence runs on into the hadith, a false one stops at once.
 */
function seedWeight(full: string[], ocr: string[], i: number, j: number): number {
  let len = 3;
  const ok = (a: number, b: number) => a >= 0 && a < full.length && b >= 0 && b < ocr.length && sim(full[a]!, ocr[b]!) >= SIM_OK;
  for (const dir of [1, -1]) {
    let a = dir > 0 ? i + 3 : i - 1;
    let b = dir > 0 ? j + 3 : j - 1;
    let misses = 0;
    while (a >= 0 && a < full.length && b >= 0 && b < ocr.length && len < 30) {
      if (ok(a, b)) {
        len++;
        misses = 0;
      } else if (ok(a, b + dir)) {
        b += dir; // an extra OCR word (an honorific glyph, a reference like [٧٨٠])
        continue;
      } else if (ok(a, b + 2 * dir) && ok(a + dir, b + 3 * dir)) {
        b += 2 * dir;
        continue;
      } else if (ok(a + dir, b)) {
        a += dir; // a word the OCR lost
        continue;
      } else if (++misses > 1) break;
      a += dir;
      b += dir;
    }
  }
  return len / 3;
}

/** Function words and narration links: a match on these alone is no evidence a passage was kept. */
const COMMON = new Set([
  ...CHAIN_WORDS,
  ...'من الي علي في ان او ثم ما لا لم لن قد كان هذا هذه ذلك التي الذي الذين اي قوله تعالي اذا اذ ان انه انها ولا وما ومن كما لما فلما فقال وقال قيل قلت'.split(
    ' ',
  ),
]);
/** A kept passage needs this many strong matches (sim ≥ 0.8) on content words. */
const MIN_EVIDENCE = 3;

/**
 * Passage edges, after the alignment (found by checking random pages against the print):
 * - a gap inside one quote (a verse, or the Prophet's ﷺ words), or a gap that is one whole quote, is the
 *   OCR failing on its script, not a cut: al-Yasir keeps a quoted text whole, and drops a quote together
 *   with what introduces it. Bridged up to MAX_BRIDGE words.
 * - a passage that ends inside a quote it was clearly keeping (≥ 3 of its words) runs on to the quote's
 *   end; one that only grazes a quote («وقوله: ﴿وجزاء», «كان عدوا لجبريل﴾») drops the fragment.
 * - leftover chain words at an edge («وقال سنيد، عن», «حدثنا», «أبيه، عن») are dropped, as are
 *   reference numbers at a passage's start.
 */
const MAX_BRIDGE = 25;
const LEMMA = /^(و|ف)?(قوله|قال|تعالي)$/;
function shapeEdges(full: string[], kept: Uint8Array, styled: Uint8Array, ocrAt: Int32Array) {
  const n = full.length;
  const unkeep = (a: number, b: number) => {
    for (let t = a; t < b; t++) kept[t] = 0;
  };
  // bridge a gap that lies inside one quote, or is one whole quote between kept text («فقال رسول الله ﷺ:
  // "…" وقوله…»): al-Yasir drops a quote together with what introduces it, so a lone quoted gap is OCR loss
  for (let i = 1; i < n; i++) {
    if (kept[i] || !kept[i - 1]) continue;
    let e = i;
    while (e < n && !kept[e] && styled[e]) e++;
    // …unless the page runs straight on between its neighbours: al-Yasir dropped the quote and kept what is
    // around it («وعن قتادة: نعت المنافق…» for «عن قتادة: ﴿ومن الناس…﴾ نعت المنافق…», D82)
    const ja = ocrAt[i - 1]!;
    const jb = e < n ? ocrAt[e]! : -1;
    // (the OCR may read a garbled verse as fewer words than it has, but not as none)
    // (only a whole quote: inside one, the garbled words around a hole may have taken all its OCR words)
    const dropped = !styled[i - 1] && e < n && !styled[e] && ja >= 0 && jb === ja + 1;
    const whole = e < n && kept[e] && e > i && e - i <= MAX_BRIDGE && !isChain(full.slice(i, e)) && !dropped;
    if (whole) for (let t = i; t < e; t++) kept[t] = 1;
    while (e < n && !kept[e]) e++;
    i = e;
  }
  for (let i = 0; i < n;) {
    if (!kept[i]) {
      i++;
      continue;
    }
    let e = i;
    while (e < n && kept[e]) e++;
    let a = i;
    let b = e;
    // start: inside a quote that began before the passage → drop the fragment
    if (a > 0 && styled[a] && styled[a - 1]) while (a < b && styled[a]) a++;
    // start: reference numbers, or a chain's tail («أبيه، عن عمر…» → «عن عمر…»)
    while (a < b && /^[0-9\u0660-\u0669]+$/.test(full[a]!)) a++;
    // («أبيه، عن عمر…» right after a dropped chain → «عن عمر…»; not «يخبر تعالى عن تفرده»)
    const afterChain = a > 0 && !kept[a - 1] && (CHAIN_WORDS.has(full[a - 1]!) || CHAIN_VERB.test(full[a - 1]!));
    if (afterChain)
      for (let k = a + 1; k < Math.min(b, a + 3); k++)
        if (full[k] === 'عن') {
          a = k;
          break;
        }
    // end: inside a quote that goes on after the passage
    let extended = false;
    if (b < n && styled[b] && styled[b - 1]) {
      let inQuote = 0;
      for (let t = b - 1; t >= a && styled[t]; t--) inQuote++;
      let rest = b;
      while (rest < n && styled[rest]) rest++;
      if (inQuote >= 3 && rest - b <= MAX_BRIDGE) {
        for (let t = b; t < rest; t++) kept[t] = 1;
        extended = true;
      } else {
        b -= inQuote;
        while (b > a && LEMMA.test(full[b - 1]!)) b--;
      }
    }
    // end: a chain beginning («وقال سنيد، عن», «قال الإمام أحمد: حدثنا»)
    if (!extended) {
      let chainEnd = false;
      while (b > a && (CHAIN_VERB.test(full[b - 1]!) || full[b - 1] === 'عن')) {
        b--;
        chainEnd = true;
      }
      if (chainEnd)
        for (let back = 1; back <= 4 && b - back >= a; back++)
          if (/^(و|ف)?قال$/.test(full[b - back]!)) {
            b -= back;
            break;
          }
    }
    unkeep(i, a);
    if (b < e) unkeep(b, e);
    // a passage trimmed below the evidence bar is dropped by the evidence pass that follows
    i = e;
    while (i < n && kept[i]) i++;
  }
}

/** How many words of `a` match words of `b` fuzzily (sim ≥ `min`) in order: their longest common subsequence. */
export function inOrderMatches(a: string[], b: string[], min: number): number {
  let prev = new Int16Array(b.length + 1);
  let cur = new Int16Array(b.length + 1);
  for (let x = 1; x <= a.length; x++) {
    for (let y = 1; y <= b.length; y++) cur[y] = sim(a[x - 1]!, b[y - 1]!) >= min ? prev[y - 1]! + 1 : Math.max(prev[y]!, cur[y - 1]!);
    [prev, cur] = [cur, prev];
  }
  return prev[b.length]!;
}

/** Words that lead into a quote («وهذه كقوله تعالى:», «كما قال:»), or join two parts of one («﴿…﴾ إلى قوله: ﴿…﴾»). */
const LEAD_IN = /^(و|ف)?(ك)?(قوله|قال|تعالي|كما)$/;
const QUOTE_LINK = /^(الي|قوله|تعالي|الايه)$/;
const DIGITS = /^[0-9\u0660-\u0669]+$/;
/** An OCR word that matches a quoted word fuzzily; the reference after a quote («المائدة») must match closely. */
const QUOTE_SIM = 0.6;
const REF_SIM = 0.8;

/**
 * Passages that stop where a quote begins: al-Yasir often closes a passage with the verse it quotes («وهذه
 * كقوله تعالى: ﴿ولا نكتم شهادة الله إنا إذا لمن الآثمين﴾ [المائدة: ١٠٦]», 2:283). The OCR garbles the verse's
 * script, so the extension stops at its first words, and the edge rule above takes a quote grazed by one or two
 * words for one the abridgement dropped. The OCR right after the passage, up to the next kept passage, decides:
 * when it holds the quote (half its words, or its reference and another word, in order), the quote was kept,
 * with its lead-in and its reference. A lead-in alone is no evidence: after «كقوله:» al-Yasir may keep the
 * second of two verses (2:238) or the first of three (2:74).
 */
function keepClosingQuotes(full: string[], kept: Uint8Array, styled: Uint8Array, ocr: string[], ocrAt: Int32Array): void {
  const n = full.length;
  for (let b = 1; b < n; b++) {
    if (kept[b] || !kept[b - 1]) continue;
    // the passage's last word the OCR matched
    let last = b - 1;
    while (last > 0 && kept[last] && ocrAt[last]! < 0 && b - last < 6) last--;
    const j = ocrAt[last]!;
    if (j < 0) continue;
    // the region: a lead-in, the quote (its parts joined by «إلى قوله»), then its reference «المائدة ١٠٦»
    let r = b;
    while (r < n && !styled[r] && LEAD_IN.test(full[r]!) && r - b < 4) r++;
    if (r >= n || !styled[r]) continue;
    const reference = (from: number) => {
      let t = from;
      while (t < n && t - from < 2 && !styled[t] && !DIGITS.test(full[t]!)) t++;
      if (t === from || t >= n || !DIGITS.test(full[t]!)) return from;
      while (t < n && DIGITS.test(full[t]!)) t++;
      return t;
    };
    for (;;) {
      while (r < n && styled[r]) r++;
      let t = r;
      while (t < n && !styled[t] && QUOTE_LINK.test(full[t]!) && t - r < 3) t++;
      if (t > r && t < n && styled[t]) r = t;
      else break;
    }
    const ref = reference(r) > r ? r : -1;
    r = reference(r);
    const region = full.slice(b, r);
    if (region.length > 2 * MAX_BRIDGE) continue;
    // the OCR up to where the next kept passage starts: its words are taken («وقال قتادة: ﴿ولا تلبسوا الحق
    // بالباطل﴾ ولا تلبسوا اليهودية…» keeps the gloss, which opens with the quote's words, and drops the quote)
    let end = j + 1 + region.length + 4;
    for (let k = r; k < n; k++)
      if (kept[k] && ocrAt[k]! >= 0) {
        end = Math.min(end, ocrAt[k]!);
        break;
      }
    const win = ocr.slice(j + 1, Math.max(j + 1, end));
    const matches = inOrderMatches(region, win, QUOTE_SIM);
    const refHit = ref >= 0 && full.slice(ref, r).some((w) => !DIGITS.test(w) && win.some((o) => sim(w, o) >= REF_SIM));
    if (matches * 2 < region.length && !(refHit && matches >= 2)) continue;
    for (let k = b; k < r; k++) kept[k] = 1;
    b = r - 1; // the new end is looked at next
  }
}

/**
 * `printed(from, to, at)`: whether another reading of the page (the archive.org OCR) prints the full text's words
 * from..to between the words around them (`at`: this OCR's word before them): a second witness for a hole this OCR
 * lost (D82).
 */
/**
 * A verse heading al-Yasir prints before a kept passage: «وقوله تعالى: ﴿ولو شاء الله لذهب بسمعهم وأبصارهم﴾ عن ابن
 * عباس…» (2:19). The OCR garbles the verse and «وقوله تعالى» is no evidence by itself, so the heading was lost. It is
 * kept when the OCR right before the passage holds «وقوله» and then about as many words as the verse has, none of
 * them another passage's (D82: nothing less than al-Yasir prints).
 */
const LEMMA_HEAD = /^(و|ف)?قوله$/;
function keepLemmas(full: string[], kept: Uint8Array, styled: Uint8Array, ocr: string[], ocrAt: Int32Array): void {
  const n = full.length;
  for (let a = 1; a < n; a++) {
    if (!kept[a] || kept[a - 1] || ocrAt[a]! < 0) continue;
    // back from the passage: up to two plain words («قال:»), the quote, «تعالى», the lemma word
    let q = a;
    for (let k = 0; k < 2 && q > 0 && !styled[q - 1] && !kept[q - 1] && !LEMMA_HEAD.test(full[q - 1]!); k++) q--;
    let qs = q;
    while (qs > 0 && styled[qs - 1] && !kept[qs - 1]) qs--;
    const quote = q - qs;
    if (quote < 1 || quote > MAX_BRIDGE) continue;
    let h = qs;
    if (h > 0 && full[h - 1] === 'تعالي') h--;
    if (h < 1 || !LEMMA_HEAD.test(full[h - 1]!) || kept[h - 1]) continue;
    h--;
    // the OCR before the passage: «وقوله» there, the words after it unclaimed, about the heading's length
    let lastClaimed = -1;
    for (let t = a - 1; t >= 0; t--)
      if (kept[t] && ocrAt[t]! >= 0) {
        lastClaimed = ocrAt[t]!;
        break;
      }
    const jEnd = ocrAt[a]!;
    let jHead = -1;
    for (let j = jEnd - 1; j > lastClaimed && j >= jEnd - (a - h) - 6; j--)
      if (sim(ocr[j]!, 'وقوله') >= 0.8) {
        jHead = j;
        break;
      }
    if (jHead < 0) continue;
    const between = jEnd - jHead - 1;
    if (between < Math.ceil((a - h - 1) / 2) || between > 2 * (a - h) + 4) continue;
    for (let t = h; t < a; t++) kept[t] = 1;
  }
}

/** a word without a leading «و» or «ف» (one of at least three letters) */
const bareWa = (x: string) => x.replace(/^[وف](?=..)/, '');

export function alignKept(
  full: string[],
  ocr: string[],
  ocrIdx: Map<string, number[]>,
  win: [number, number],
  styled?: Uint8Array,
  printed?: (from: number, to: number, at: number) => boolean,
): AlignResult {
  const n = full.length;
  const kept = new Uint8Array(n);
  const ocrAt = new Int32Array(n).fill(-1); // kept word → its OCR word
  const keep = (i: number, j: number) => {
    kept[i] = 1;
    ocrAt[i] = j;
  };
  // 1. seeds: trigrams rare in the OCR window
  const seeds: { i: number; j: number; w: number }[] = [];
  for (let i = 0; i + 2 < n; i++) {
    const pos = ocrIdx.get(trigram(full, i));
    if (!pos) continue;
    const inWin = pos.filter((j) => j >= win[0] && j <= win[1]);
    if (inWin.length === 0 || inWin.length > MAX_OCC) continue;
    for (const j of inWin) seeds.push({ i, j, w: seedWeight(full, ocr, i, j) });
  }
  if (seeds.length === 0) return { kept, ocrAt, seeds: 0, chain: 0, ocrUsed: null };
  seeds.sort((x, y) => x.i - y.i || x.j - y.j);
  // 2. chain (DP with bounded look-back)
  const k = seeds.length;
  const best = new Float64Array(k);
  const prev = new Int32Array(k).fill(-1);
  const LOOKBACK = 400;
  for (let b = 0; b < k; b++) {
    const sb = seeds[b]!;
    best[b] = sb.w;
    for (let a = b - 1; a >= Math.max(0, b - LOOKBACK); a--) {
      const sa = seeds[a]!;
      const di = sb.i - sa.i;
      const dj = sb.j - sa.j;
      if (di <= 0 || dj <= 0) continue;
      if (dj - di > 60) continue; // the OCR can't hold much more text than the full text between two anchors
      let pen = 0;
      if (di - dj > 5)
        pen = 0.6; // an omission
      else if (dj - di > 5) pen = 0.05 * (dj - di);
      const sc = best[a]! + sb.w - pen;
      if (sc > best[b]!) {
        best[b] = sc;
        prev[b] = a;
      }
    }
  }
  let end = 0;
  for (let b = 1; b < k; b++) if (best[b]! > best[end]!) end = b;
  const chain: { i: number; j: number; w: number }[] = [];
  for (let b = end; b >= 0; b = prev[b]!) chain.push(seeds[b]!);
  chain.reverse();
  // 3. mark seeds and resolve gaps
  for (const s of chain) for (let t = 0; t < 3; t++) keep(s.i + t, s.j + t);
  // extend a match outwards from an anchor while words match fuzzily, skipping one stray word on
  // either side (an honorific glyph or a reference in the OCR; a word the OCR lost) and one weak word
  const extend = (i: number, j: number, iEnd: number, jEnd: number, dir: 1 | -1) => {
    const inI = (x: number) => (dir > 0 ? x < iEnd : x >= iEnd);
    const inJ = (y: number) => (dir > 0 ? y < jEnd : y >= jEnd);
    const ok = (x: number, y: number) => inI(x) && inJ(y) && sim(full[x]!, ocr[y]!) >= SIM_OK;
    let misses = 0;
    while (inI(i) && inJ(j)) {
      if (ok(i, j)) {
        keep(i, j);
        misses = 0;
      } else if (ok(i, j + dir)) {
        j += dir;
        continue;
      } else if (ok(i, j + 2 * dir) && ok(i + dir, j + 3 * dir)) {
        j += 2 * dir; // two stray OCR words, if the match then runs on
        continue;
      } else if (ok(i + dir, j)) {
        i += dir;
        continue;
      } else if (++misses > 1) break;
      i += dir;
      j += dir;
    }
  };
  const extendFromLeft = (i0: number, i1: number, j0: number, j1: number) => extend(i0, j0, i1, j1, 1);
  const extendFromRight = (i0: number, i1: number, j0: number, j1: number) => extend(i1 - 1, j1 - 1, i0, j0, -1);
  for (let c = 0; c + 1 < chain.length; c++) {
    const a = chain[c]!;
    const b = chain[c + 1]!;
    const i0 = a.i + 3;
    const j0 = Math.min(a.j + 3, b.j);
    const gi = b.i - i0;
    const gj = b.j - j0;
    if (gi <= 0) continue;
    if (gj <= 0) continue; // nothing in the OCR between the anchors: omitted
    if (gi * gj <= 2_000_000) {
      const g = alignGap(full.slice(i0, b.i), ocr.slice(j0, b.j), styled?.subarray(i0, b.i));
      for (let t = 0; t < gi; t++) if (g[t]! >= 0) keep(i0 + t, j0 + g[t]!);
    } else {
      extendFromLeft(i0, b.i, j0, b.j);
      extendFromRight(i0, b.i, j0, b.j);
    }
  }
  const first = chain[0]!;
  const last = chain.at(-1)!;
  extendFromRight(0, first.i, Math.max(0, first.j - first.i - 10), first.j);
  extendFromLeft(last.i + 3, n, last.j + 3, Math.min(ocr.length, last.j + 3 + (n - last.i) + 10));
  // 4. clean-up
  // holes: a short gap between kept words is OCR noise if the page has unmatched words there (a misread), or
  // another reading of the page has the words; where the page runs straight on, al-Yasir left them out: a
  // narrator («قال العوفي، عن ابن عباس» printed «عن ابن عباس»), names in a list («[وغيرهم]» for them), a link
  // (D82: nothing al-Yasir does not print). Never a chain of narrators.
  for (let i = 1; i < n; i++) {
    if (kept[i]) continue;
    let e = i;
    while (e < n && !kept[e]) e++;
    const ja = ocrAt[i - 1]!;
    const jb = e < n ? ocrAt[e]! : -1;
    const ocrGap = ja >= 0 && jb >= 0 ? jb - ja - 1 : -1;
    // two words the OCR read as one («عبد الله» → «عبدالله»): the hole word belongs to a neighbour's match
    const merged = e - i === 1 && ((ja >= 0 && sim(full[i - 1]! + full[i]!, ocr[ja]!) >= 0.8) || (jb >= 0 && sim(full[i]! + full[e]!, ocr[jb]!) >= 0.8));
    // a link al-Yasir turns into «و» («عن ابن مسعود، وعن ناس» printed «وابن مسعود، وناس»): kept, not cut
    const link = e - i === 1 && ocrGap === 0 && /^(و|ف)?عن$/.test(full[i]!);
    const evidence = ocrGap >= Math.ceil((e - i) / 2) || merged || link || (e - i <= 2 && ja >= 0 && !!printed?.(i, e, ja));
    if (kept[i - 1] && e < n && e - i <= MAX_HOLE && evidence && !isChain(full.slice(i, e))) for (let t = i; t < e; t++) kept[t] = 1;
    i = e;
  }
  // a passage's end: function words matched after a content word the OCR does not have are no evidence (2:80
  // «ورواه أحمد، والبخاري، والنسائي، من حديث…» against «ورواه الإمام أحمد والبخاري.» and a garbled verse
  // with «من»): the passage ends before that word
  for (let b = n; b > 0; b--) {
    if (!kept[b - 1] || (b < n && kept[b])) continue;
    let t = b - 1;
    while (t > 0 && kept[t] && ocrAt[t]! >= 0 && COMMON.has(full[t]!)) t--;
    if (t === b - 1 || !kept[t] || ocrAt[t]! >= 0) continue;
    let u = t;
    while (u > 0 && kept[u] && ocrAt[u]! < 0) u--;
    // (a content word: not «ثم» in «ثم قال:» against al-Yasir's «قال الترمذي:», 2:99; not a reference
    // «[المائدة: ٤٥]», whose numbers the OCR reads its own way)
    const missing = full.slice(u + 1, t + 1);
    if (missing.every((x) => COMMON.has(x)) || missing.some((x) => /^[0-9\u0660-\u0669]+$/.test(x))) continue;
    if (kept[u] && ocrAt[u]! >= 0 && !COMMON.has(full[u]!)) for (let x = u + 1; x < b; x++) kept[x] = 0;
  }
  if (styled) {
    shapeEdges(full, kept, styled, ocrAt);
    keepClosingQuotes(full, kept, styled, ocr, ocrAt);
    keepLemmas(full, kept, styled, ocr, ocrAt);
  }
  const islands: [number, number][] = [];
  // islands: a kept passage needs evidence: MIN_EVIDENCE strong matches (sim ≥ 0.8) on content words,
  // and at least 3 words that aren't narrators' names and links. A short one (al-Yasir keeps short
  // clauses: «وتستحب في أول الوضوء») must match almost word for word.
  for (let i = 0; i < n;) {
    if (!kept[i]) {
      i++;
      continue;
    }
    let e = i;
    while (e < n && kept[e]) e++;
    const run = full.slice(i, e);
    let strong = 0;
    for (let t = i; t < e; t++) {
      const j = ocrAt[t]!;
      if (j >= 0 && full[t]!.length >= 3 && !COMMON.has(full[t]!) && sim(full[t]!, ocr[j]!) >= 0.8) strong++;
    }
    const nonChain = run.filter((w) => !CHAIN_WORDS.has(w)).length;
    const ok = strong >= MIN_EVIDENCE && nonChain >= 3 && (e - i >= MIN_RUN || strong >= e - i - 1);
    if (!ok) {
      for (let t = i; t < e; t++) kept[t] = 0;
      islands.push([i, e]);
    }
    i = e;
  }
  // an island the page prints right against a kept passage is part of its sentence, if every word matches
  // closely: «وقال أبو العالية، ومجاهد، وقتادة [وغيرهم]: …» keeps «وقتادة», «وعن ابن عباس، وابن مسعود…» keeps
  // «عن ابن عباس» (D82: nothing less than al-Yasir prints)
  const NEAR = 2;
  for (let grew = true; grew;) {
    grew = false;
    for (const [a, b] of islands) {
      if (kept[a]) continue;
      const close = full.slice(a, b).every((x, j) => {
        const o = ocr[ocrAt[a + j]!];
        return o !== undefined && (sim(x, o) >= 0.8 || sim(bareWa(x), bareWa(o)) >= 0.8);
      });
      if (!close || full.slice(a + 1, b).some((_, j) => ocrAt[a + j + 1]! <= ocrAt[a + j]!)) continue;
      let p = a - 1;
      while (p >= 0 && !kept[p]) p--;
      let q = b;
      while (q < n && !kept[q]) q++;
      const before = p >= 0 && ocrAt[p]! >= 0 && ocrAt[a]! > ocrAt[p]! && ocrAt[a]! - ocrAt[p]! <= NEAR;
      const after = q < n && ocrAt[q]! >= 0 && ocrAt[q]! > ocrAt[b - 1]! && ocrAt[q]! - ocrAt[b - 1]! <= NEAR;
      if (!before && !after) continue;
      for (let t = a; t < b; t++) kept[t] = 1;
      grew = true;
    }
  }
  for (let i = 0; i < n; i++) if (!kept[i]) ocrAt[i] = -1;
  return { kept, ocrAt, seeds: seeds.length, chain: chain.length, ocrUsed: [first.j, last.j + 3] };
}

/** Kept word runs → original-text spans. */
export function keptSpans(words: Word[], kept: Uint8Array): { from: number; to: number }[] {
  const spans: { from: number; to: number }[] = [];
  for (let i = 0; i < words.length;) {
    if (!kept[i]) {
      i++;
      continue;
    }
    let e = i;
    while (e + 1 < words.length && kept[e + 1]) e++;
    const last = spans.at(-1);
    if (last && last.to >= words[i]!.from) last.to = Math.max(last.to, words[e]!.to);
    else spans.push({ from: words[i]!.from, to: words[e]!.to });
    i = e + 1;
  }
  return spans;
}
