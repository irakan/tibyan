// Ibn Kathir via «اليسير» (D32): keep only the passages the al-Yasir committee kept, quoted from the full text.
//
// The full text is tafsir.app's Ibn Kathir: editors' notes removed, capped entries completed from
// Quranpedia. The abridgement is archive.org's OCR of al-Yasir vol. 1. pipeline/lib/align.ts aligns
// the two word by word and marks the full-text words al-Yasir kept. Kept runs are joined with «…».
//
// Units: the digital entries don't follow al-Yasir's units at the surah boundaries, so:
//   entry 1:1 = al-Fatiha's introduction (names, virtues, the isti'adha) + the basmala
//   entry 2:1 = the end of 1:7 + al-Baqara's introduction + 2:1
// Introductions go to content/sources/{s}/intro.json.
//
// Output: an `ibn-kathir:{unit}` segment in each verse's sources, with vol/page from Quranpedia
// book 136, the edition of the text (Salama, Dar Tayba, 2nd ed. 1420; D69). The report goes to
// sources/al-yasir/keep-report.tsv.
// Usage: node pipeline/build/ibn-kathir.ts 1 2
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir, contentDir } from '../lib/paths.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { tafsirApp, PageIndex, printMarks } from '../lib/sources.ts';
import { tokenize, trigramIndex, alignKept, keptSpans, sim, inOrderMatches, type Word } from '../lib/align.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import type { Segment, VerseSources } from '../../src/lib/content/schema.ts';
import { applyQuoteFixes, loadQuoteFixes } from '../lib/quote-fixes.ts';

/** The slips inside Ibn Kathir's Quran quotations, corrected as the segments are written (quote-fixes.json). */
const QUOTE_FIXES = loadQuoteFixes();

const surahs = process.argv.slice(2).map(Number);

// --- units ---------------------------------------------------------------------------------
type Unit = { id: string; s: number; a: number | 'intro'; end?: number; text: string };
const units: Unit[] = [];
/** offset of the first line that satisfies `pred` (compared loose-normalised) */
const lineAt = (text: string, pred: (loose: string, raw: string) => boolean, what: string) => {
  let at = 0;
  for (const line of text.split('\n')) {
    if (pred(normaliseLoose(line).trim(), line)) return at;
    at += line.length + 1;
  }
  throw new Error(`split point not found: ${what}`);
};
const isBasmalaLine = (l: string, raw: string) => raw.trim().startsWith('[') && l.startsWith('بسم الله الرحمن الرحيم');
/** 1:1's basmala commentary sits in the part completed from Quranpedia 136, whose «﴿بسم الله…﴾» heading line
 *  goes with the other verse headings: it starts at the commentary's first words. */
const startsBasmala = (l: string, raw: string) => isBasmalaLine(l, raw) || l.startsWith('افتتح بها الصحابه كتاب الله');
for (const s of surahs) {
  for (let a = 1; a <= verseCounts[s - 1]!; a++) {
    const e = await tafsirApp('ibn-katheer', s, a);
    if (!e || e.start !== a) continue;
    let text = e.text;
    if (s === 1 && a === 1) {
      const b = lineAt(text, startsBasmala, 'basmala in 1:1');
      units.push({ id: 'intro:1', s: 1, a: 'intro', text: text.slice(0, b).trim() });
      text = text.slice(b);
    }
    if (s === 2 && a === 1) {
      const b = lineAt(text, isBasmalaLine, 'basmala in 2:1');
      const star = lineAt(text, (_l, raw) => raw.trim() === '* * *', 'section break before الم');
      const tail17 = text.slice(0, b).trim();
      const prev = units.find((u) => u.id === '1:7');
      if (prev) prev.text += `\n${tail17}`;
      units.push({ id: 'intro:2', s: 2, a: 'intro', text: text.slice(b, star).replace(/^\[بِسْمِ[^\n]*\n/, '').trim() });
      text = text.slice(star).replace(/^\* \* \*\n/, '');
    }
    units.push({ id: `${s}:${a}`, s, a, end: Math.min(Math.max(e.end, a), verseCounts[s - 1]!), text: text.trim() });
  }
}
// A verse reference gets its colon («[الْأَعْلَى ١-٤]» in the full text of 2:238), here, before any offsets are taken,
// so the parts keep the full text's offsets (the takhrij and the page marks below are placed by them).
for (const u of units) u.text = u.text.replace(/\[([^\]\n:\d\u0660-\u0669]{2,30}?) +([\d\u0660-\u0669][\d\u0660-\u0669\-–]*)\]/g, '[$1: $2]');
// A comma the full text glues to the next word gets its space («بِهِ،وَقَالَ التِّرْمِذِيُّ» in 2:240), so the two are words
// of their own: al-Yasir prints the second without the first («وابن ماجه [٢٠٣١]، وقال الترمذي»).
for (const u of units) u.text = u.text.replace(/،(?=[\u0621-\u064a])/g, '، ');

// --- OCR -------------------------------------------------------------------------------------
// Two independent OCRs of al-Yasir vol. 1; their errors fall in different places, so a word kept by
// either alignment is kept (each alone is precise: kept words must match OCR words in order).
//  - Tesseract 5 (tessdata_best ara), one file per PDF page (pipeline/py/ocr_pages.sh): gives pages.
//    Printed page = PDF page − 1.
//  - archive.org's djvu text of the same PDF: reads some bold, vocalised hadith lines better. It aligns only
//    with YASIR_DJVU set; it is always read to check a unit's last words (unitTail).
type Ocr = { name: string; words: string[]; page: (number | null)[]; idx: Map<string, number[]>; centre: Map<string, number> };
/**
 * The committee's own brackets are left out of the OCR the alignment reads: their words («[الحاكم/ ٦٥٠٨ وهذا حديث
 * حسن]», «[رواه البخاري/ ٥٧٦٤ ومسلم/ ٢٦١٠]») would otherwise match Ibn Kathir's own words next to them («وهذا حديث
 * حسن»، «وقد رواه -أيضا-مع مسلم») and keep words al-Yasir does not print. Kept: Quran references («[البقرة: ٢٥]»)
 * and the words Salama's edition adds in brackets (D56), which the full text has too («[فَقَالَ]»).
 */
const ikBrackets = new Set(units.flatMap((u) => [...u.text.matchAll(/\[([^[\]\n]{1,60})\]/g)].map((m) => normaliseLoose(m[1]!))));
const QURAN_REF = /^[^:/\d\u0660-\u0669]{2,25}:/;
function withoutCommitteeBrackets(text: string): string {
  return text.replace(/\[([^[\]]{0,160})\]/g, (all, inner: string) => (QURAN_REF.test(inner.trim()) || ikBrackets.has(normaliseLoose(inner)) ? all : ' '));
}
type Takhrij = { unit: string; page: number; anchor: string; then?: string; keep?: string; replaces?: string; text: string };
const TAKHRIJ = new Map<string, Takhrij[]>();
for (const t of JSON.parse(await readFile(new URL('./yasir-takhrij.json', import.meta.url), 'utf8')) as Takhrij[]) {
  if (!/^\S(?:[^\n]*\S)?$/.test(t.text) || t.text.split('[').length !== t.text.split(']').length)
    throw new Error(`yasir-takhrij: «${t.text}» (p. ${t.page}) is not one line of the committee's words with its brackets closed`);
  if (t.keep && t.replaces) throw new Error(`yasir-takhrij: «${t.text}» (p. ${t.page}) both keeps and replaces words`);
  if (!t.text.startsWith('[') && !t.replaces) throw new Error(`yasir-takhrij: «${t.text}» (p. ${t.page}): words outside a bracket must replace Ibn Kathir's`);
  TAKHRIJ.set(t.unit, [...(TAKHRIJ.get(t.unit) ?? []), t]);
}
/**
 * A page's words without the table's takhrij, found by their words in order next to a reference number: the OCR
 * misreads their brackets («(رواء مسلم/454]», «ارواه مسلم نحوء/ 185]»), so the pattern above misses some, and their
 * words («رواه مسلم») would match Ibn Kathir's after the hadith. Takhrij of one word are left to the pattern.
 */
const TAKHRIJ_BY_PAGE = new Map<number, Takhrij[]>();
for (const list of TAKHRIJ.values()) for (const t of list) TAKHRIJ_BY_PAGE.set(t.page, [...(TAKHRIJ_BY_PAGE.get(t.page) ?? []), t]);
const HAS_DIGIT = /[0-9\u0660-\u0669]/;
function withoutTableTakhrij(ws: string[], page: number): string[] {
  const drop = new Uint8Array(ws.length);
  for (const t of TAKHRIJ_BY_PAGE.get(page) ?? []) {
    const tw = normaliseLoose(t.text)
      .split(' ')
      .filter((x) => x && !HAS_DIGIT.test(x));
    // a lead-in without a number rewords Ibn Kathir's words nearby («ولا في الصلاة», «وقوله تعالى: ﴿…﴾»): its words
    // in order may be his, elsewhere on the page
    if (tw.length < 2 || (t.replaces && !HAS_DIGIT.test(t.text))) continue;
    for (let s0 = 0; s0 < ws.length; s0++) {
      if (drop[s0] || sim(ws[s0]!, tw[0]!) < 0.7) continue;
      const pos = [s0];
      for (let k = 1, j = s0 + 1; k < tw.length; k++) {
        let found = -1;
        for (let g = j; g < Math.min(ws.length, j + 3); g++)
          if (!drop[g] && sim(ws[g]!, tw[k]!) >= 0.7) {
            found = g;
            break;
          }
        if (found < 0) break;
        pos.push(found);
        j = found + 1;
      }
      if (pos.length < tw.length) continue;
      let end = pos.at(-1)!;
      const digits = HAS_DIGIT.test(t.text);
      // a takhrij with numbers: a number inside the match or right after it, else it is Ibn Kathir's «رواه مسلم»
      let num = -1;
      for (let g = s0; g <= Math.min(ws.length - 1, end + 2); g++) if (HAS_DIGIT.test(ws[g]!)) num = g;
      if (digits && num < 0) continue;
      end = Math.max(end, num);
      for (let g = s0; g <= end; g++) drop[g] = 1;
      break;
    }
  }
  return ws.filter((_, i) => !drop[i]);
}
async function tesseract(): Promise<Ocr> {
  const dir = path.join(sourcesDir, 'al-yasir', 'ocr');
  const files = (await readdir(dir)).filter((f) => /^p\d{4}\.txt$/.test(f)).sort();
  const words: string[] = [];
  const page: number[] = [];
  for (const f of files) {
    const pdfPage = Number(f.slice(1, 5));
    // drop the running head (first line: surah/verse and volume) so it can't anchor anything
    const body = withoutCommitteeBrackets((await readFile(path.join(dir, f), 'utf8')).split('\n').slice(1).join('\n'));
    for (const w of withoutTableTakhrij(normaliseLoose(body).split(' ').filter(Boolean), pdfPage - 1)) {
      words.push(w);
      page.push(pdfPage - 1);
    }
  }
  return { name: 'tesseract', words, page, idx: trigramIndex(words), centre: new Map() };
}
async function djvu(): Promise<Ocr> {
  const words = normaliseLoose(withoutCommitteeBrackets(await readFile(path.join(sourcesDir, 'al-yasir', 'AlYaseerIbnKathir1_djvu.txt'), 'utf8')))
    .split(' ')
    .filter(Boolean);
  return { name: 'djvu', words, page: words.map(() => null), idx: trigramIndex(words), centre: new Map() };
}
const tess = await tesseract();
const dj = await djvu();
const ocrs = process.env.YASIR_DJVU ? [tess, dj] : [tess];
for (const o of ocrs) console.log(`OCR ${o.name}: ${o.words.length} words`);

// Where each unit sits in each OCR: rare trigrams (≤ 2 in the OCR) vote; the median wins.
const median = (xs: number[]) => [...xs].sort((x, y) => x - y)[Math.floor(xs.length / 2)];
const words = new Map<string, Word[]>();
for (const u of units) words.set(u.id, tokenize(u.text));
for (const o of new Set([...ocrs, dj])) {
  for (const u of units) {
    const norms = words.get(u.id)!.map((x) => x.norm);
    const votes: number[] = [];
    for (let i = 0; i + 2 < norms.length; i++) {
      const p = o.idx.get(`${norms[i]} ${norms[i + 1]} ${norms[i + 2]}`);
      if (p && p.length <= 2) votes.push(...p);
    }
    const m = median(votes);
    if (m !== undefined && votes.length >= 5) o.centre.set(u.id, m);
  }
  // units sit in order: an outlier (or a unit with no votes) takes its neighbours' median
  for (let i = 0; i < units.length; i++) {
    const around = units
      .slice(Math.max(0, i - 3), i + 4)
      .filter((u) => u.id !== units[i]!.id && o.centre.has(u.id))
      .map((u) => o.centre.get(u.id)!);
    const m = median(around);
    const c = o.centre.get(units[i]!.id);
    if (m !== undefined && (c === undefined || Math.abs(c - m) > 15000)) o.centre.set(units[i]!.id, m);
  }
  // …and a unit whose centre falls outside the span its two in-order neighbours mark (2:70's few
  // matching words sat 3,300 OCR words on, past 2:71, outside the window around its real place)
  for (let i = 1; i + 1 < units.length; i++) {
    const p = o.centre.get(units[i - 1]!.id);
    const n = o.centre.get(units[i + 1]!.id);
    const c = o.centre.get(units[i]!.id);
    if (p === undefined || n === undefined || c === undefined || p >= n) continue;
    if (c < p - 1500 || c > n + 1500) o.centre.set(units[i]!.id, Math.round((p + n) / 2));
  }
}

// A passage that ends at «رسول الله» or a Companion's name runs on over the honorific after it
// (left out of the alignment: the print sets it as a glyph the OCR can't read).
const H = '[\\u064b-\\u0652\\u0670]*';
const word = (w: string) => [...w].map((c) => c + H).join('');
const HONORIFIC = new RegExp(
  '^[\\s،,:]*(?:\\(?ﷺ\\)?|' +
    ['صلى الله عليه وسلم', 'صلى الله عليه وآله وسلم', 'صلوات الله وسلامه عليه', 'صلوات الله عليه', 'عليه الصلاة والسلام', 'رضي الله عنهما', 'رضي الله عنها', 'رضي الله عنهم', 'رضي الله عنه', 'عليه السلام', 'عليهم السلام', 'رحمه الله', 'عز وجل', 'سبحانه وتعالى', 'تبارك وتعالى', 'جل وعلا']
      .map((p) => p.split(' ').map(word).join('\\s+'))
      .join('|') +
    ')',
);
/**
 * A part's edges: no citation of a dropped verse («[الفتح: ٢٥]», «١٩٢-١٩٤]») at its start, no «* * *» rule.
 * `lead`: how many characters went from the part's start, so a full-text offset inside the part maps to
 * `offset − from − lead` in `text`.
 */
function tidy(part: string): { text: string; lead: number } {
  const t = part.trim();
  const s = t.replace(/^(\[[^\]\n]{0,30}[\d\u0660-\u0669][^\]\n]{0,10}\]|[\d\u0660-\u0669\-–]+\])[\s.،]*/, '').replace(/^(\*\s*){3}/, '');
  const e = s.replace(/(\s*\*){3}$/, '');
  const text = e.trim();
  return { text, lead: part.length - part.trimStart().length + (t.length - s.length) + (e.length - e.trimStart().length) };
}
/**
 * A part that stops mid-sentence, where the full text runs on into words al-Yasir dropped, loses words
 * that cannot end a sentence: trailing particles («… فيما», «…، وقد», «وكلّ»), and then a short tail
 * that opens with one («…، وفي سنن ابن»). A part whose last word can end a sentence is left alone
 * («… والسدي», «… وقد رواه مسلم»).
 */
const DANGLING = new Set(
  ('قد قال في عن من على إلى الى أن ان إن ما فيما كل لا لم لن ثم أو بل حتى مع بعد قبل عند ابن بن أبي أبو أم الذي التي الذين كما لما إذا اذا إلا الا ' +
    'وهو وهي وأما وإن وأن')
    .split(' '),
);
/** A short tail opening with these, once its dangling end is gone, is a fragment («وفي سنن»); «وإلا فالوقف» is not. */
const OPENS_FRAGMENT = new Set('في عن من على إلى الى ابن بن أبي أبو قال كل'.split(' '));
const bare = (w: string) => w.replace(/[\u064B-\u065F\u0670\u0640]/g, '');
const dangles = (w: string) => {
  const b = bare(w);
  return DANGLING.has(b) || (/^[وف]/.test(b) && DANGLING.has(b.slice(1)));
};
function dropDanglingTail(text: string, from: number, to: number): number {
  const after = text.slice(to, to + 8).replace(/^[ \t]+/, '');
  if (!after || !/^[\u0621-\u064A]/.test(after)) return to; // the sentence ends here in the full text too
  let end = to;
  for (;;) {
    const m = /(\s+)(\S+)$/.exec(text.slice(from, end));
    if (!m || !dangles(m[2]!)) break;
    end = from + m.index;
  }
  if (end === to) return to; // the last word can end a sentence: «… وقد رواه مسلم» stays
  const part = text.slice(from, end);
  const p = /[.،:؛؟!»"”)\]﴾…]\s*([^.،:؛؟!»"”)\]﴾…]*)$/.exec(part);
  if (p) {
    const tail = p[1]!.trim().split(/\s+/).filter(Boolean);
    if (tail.length && tail.length <= 3 && OPENS_FRAGMENT.has(bare(tail[0]!).replace(/^[وف](?=.{2})/, ''))) end = from + p.index + 1;
  }
  return end;
}
/**
 * Words of the names in content/people.json, and the words that join a name («بن», «أبي»…). A gap of names alone,
 * in a list, is names al-Yasir leaves out of it without a mark: «وكذا قال سعيد بن جبير، [وأبو الشعثاء جابر بن زيد،]
 * والحسن، [وغيرهما]» (2:178).
 */
const NOT_NAMES = new Set('في عليه عليها عليهما عليهم السلام رضي عنه عنها عنهما عنهم اختصار تفسير التفسير'.split(' '));
const NAME_WORDS = new Set('بن ابن ابي ابو ابا ام بنت'.split(' '));
for (const p of JSON.parse(await readFile(path.join(contentDir, 'people.json'), 'utf8')) as { name: string; full?: string; aliases?: string[] }[])
  for (const a of [p.name, p.full ?? '', ...(p.aliases ?? [])]) for (const x of normaliseLoose(a).split(' ')) if (x && !NOT_NAMES.has(x)) NAME_WORDS.add(x);
/** A name: its words are names' words, or a name and its father's («علي بن المديني», «إياس بن معاوية»). */
function isName(x: string): boolean {
  const ws = normaliseLoose(x).split(' ');
  if (ws.length > 5) return false;
  return ws.every((w) => NAME_WORDS.has(w)) || (ws.length <= 3 && (ws[1] === 'بن' || (NAME_WORDS.has(ws[0]!) && ws[1] === 'ابن')));
}
const JOINERS = new Set('بن ابن ابي ابو ابا ام بنت'.split(' '));
/**
 * The joint for a gap that is only names a list goes on without (each «و» and a name, between commas), after a
 * name: the stop the gap ends with («،», «.») where the part before has none, and a newline where the gap has one.
 * null for any other gap.
 */
function namesJoint(before: string, gap: string, after: string): string | null {
  const g = gap.replace(/^\s*،/, '');
  const stop = /([،.؛])\s*$/.exec(g)?.[1] ?? '';
  const body = g.replace(/[،.؛]?\s*$/, '').trim();
  if (!body || /[^\p{L}\p{M}\s،]/u.test(body)) return null;
  const items = body.split(/\s*،\s*|\s+(?=و)/).filter(Boolean);
  if (!items.every((x) => /^و/.test(x) && isName(x.slice(1)))) return null;
  const last = /(\S+?)([،.؛:]?)\s*$/.exec(before);
  if (!last || !isName(last[1]!.replace(/^و/, ''))) return null;
  // the part after starts a name of its own, or goes on with what the list says («نحو ذلك», «وغيرهم»): not the
  // rest of a name the gap began («[وعطية] العوفي»)
  const first = normaliseLoose(after).split(' ')[0] ?? '';
  if (!/^و/.test(first) && NAME_WORDS.has(first)) return null;
  // a list the gap ends (a stop, a new line) after a comma: the omission stays, for the stop
  if (last[2] === '،' && (/[.؛]/.test(stop) || /\n/.test(gap))) return null;
  return `${last[2] ? '' : stop}${/\n/.test(gap) ? '\n' : ' '}`;
}
/**
 * The joint for a gap that is only part of a name al-Yasir prints shorter, without a mark: the name's tail
 * («عبد الرحمن بن زيد [بن أسلم]، ونصره», «والحسن [البصري] ومجاهد»), its head after «قال» or «عن» («وقال [عطية]
 * العوفي»), or what lies between a «ابن» and the name it is printed with («وعن ابن [عمر، وابن] عباس»). The stop the
 * gap ends with is kept, and a newline where the gap has one. null for any other gap.
 */
function namePartJoint(before: string, gap: string, after: string): string | null {
  const stop = /([،.؛])\s*$/.exec(gap)?.[1] ?? '';
  const body = gap.replace(/[،.؛]?\s*$/, '').trim();
  if (!body || /[^\p{L}\p{M}\s،]/u.test(body)) return null;
  const ws = normaliseLoose(body).split(' ');
  const last = /(\S+?)([،.؛:]?)\s*$/.exec(before);
  if (!last || last[2] || ws.length > 4 || !ws.every((w) => NAME_WORDS.has(w.replace(/^و(?=..)/, '')))) return null;
  const prev = normaliseLoose(last[1]!);
  const bare = prev.replace(/^و(?=..)/, '');
  const next = normaliseLoose(after).split(' ')[0] ?? '';
  const one = !body.includes('،') && !/^و/.test(ws[0]!) && !ws.includes('الله');
  const tail =
    one &&
    ((NAME_WORDS.has(bare) && !JOINERS.has(bare) && (next === 'بن' || /^و/.test(next) || !NAME_WORDS.has(next))) ||
      (ws.length === 1 && ws[0] === 'بن' && NAME_WORDS.has(next) && !JOINERS.has(next)));
  // the head's last word is no «أبي»: «عن [أبي] مجلز» is not «عن مجلز»
  const head = one && /^و?(?:قال|عن)$/.test(prev) && !JOINERS.has(ws.at(-1)!) && NAME_WORDS.has(next) && !JOINERS.has(next);
  const between = JOINERS.has(bare) && !ws.includes('الله') && NAME_WORDS.has(next) && !JOINERS.has(next) && !/^و/.test(next);
  if (!tail && !head && !between) return null;
  return `${stop}${/\n/.test(gap) ? '\n' : ' '}`;
}
/** A speaker's colon right before a gap: «وقال الضحاك:», «عن ابن عباس:» (not «قال تعالى:», «قالوا:»). */
const speaker = (before: string) => {
  const m = /(\S+):\s*$/.exec(before);
  return !!m && normaliseLoose(m[1]!).split(' ').every((w) => NAME_WORDS.has(w.replace(/^و/, '')));
};
/** A gap that is only a verse Ibn Kathir repeats after a speaker's colon («وقال الضحاك: ﴿…﴾ يعني: …»). */
const LEMMA = /^\s*﴿[^﴿﴾]*﴾\s*(?:الْآيَةَ|الآية)?\s*(?:\[[^\]\n]{1,40}\])?\s*$/;
/**
 * Tesseract now and then drops the last line above a verse heading's frame: al-Yasir p. 59 ends 2:8 with «ويتكفأ
 * تكفؤ السفينة كلما هبت ريح هب معها.», and its OCR stops at «ويتكفأ». archive.org's djvu text of the same PDF has
 * the line. The words after a unit's last kept word that either OCR holds right after that word, in order, are
 * kept: Tesseract after the word it matched, djvu after the last three kept words. They are the longest run (at
 * most TAIL_MAX words) whose last word the OCR holds and whose words it holds four in five, and of two words at
 * least, or one long word matched closely (2:284 «… مخرج في الصحيحين وغيرهما.»). Not a run that stops inside a
 * quote, which is most often al-Yasir's next verse heading. A run that stops on a particle or inside a reference
 * runs on to the clause's or the reference's end when that is near. Returns how many words to keep.
 */
const TAIL_MAX = 25;
const TAIL_SIM = 0.6;
const CLAUSE_MAX = 3;
function unitTail(w: Word[], kept: Uint8Array, tessAt: Int32Array, text: string): number {
  let last = w.length - 1;
  while (last >= 0 && !kept[last]) last--;
  const rest = Math.min(w.length - 1 - last, TAIL_MAX);
  if (last < 2 || rest < 1) return 0;
  const tail = w.slice(last + 1, last + 1 + rest).map((x) => x.norm);
  // the OCR right after the last kept word: where it starts, and how many words in it a run of k may take
  const windows: { ocr: string[]; at: number; slack: number }[] = [];
  let m = last;
  while (m > last - 5 && m > 0 && tessAt[m]! < 0) m--;
  if (tessAt[m]! >= 0) windows.push({ ocr: tess.words, at: tessAt[m]! + 1, slack: last - m + 4 });
  if (kept[last - 1] && kept[last - 2])
    for (const p of dj.idx.get(`${w[last - 2]!.norm} ${w[last - 1]!.norm} ${w[last]!.norm}`) ?? []) windows.push({ ocr: dj.words, at: p + 3, slack: 4 });
  // a run does not stop inside a quote: the verse Ibn Kathir quotes next is often al-Yasir's next verse heading
  const inQuote = (i: number) => w[i]!.styled && i + 1 < w.length && w[i + 1]!.styled;
  let best = 0;
  for (const { ocr, at, slack } of windows)
    for (let k = rest; k > best; k--) {
      const run = tail.slice(0, k);
      if (inQuote(last + k) || (k === 1 && (run[0]!.length < 5 || DANGLING.has(run[0]!)))) continue;
      const win = ocr.slice(at, at + k + slack);
      // (a lone word must match closely: 2:35's «السنة» is not the garbled verse «البن» after it)
      if (!win.some((o) => sim(run[k - 1]!, o) >= (k === 1 ? 0.8 : TAIL_SIM))) continue;
      if (inOrderMatches(run, win, TAIL_SIM) >= Math.max(Math.ceil(0.8 * k), Math.min(k, 2))) best = k;
    }
  if (!best) return 0;
  // a run ending on a particle runs on to the end of its clause, and one ending inside a reference «[الفرقان:»
  // to the reference's end, when that comes within CLAUSE_MAX words; else the particle goes (dropDanglingTail)
  // and the reference with it
  const raw = (i: number) => text.slice(w[i]!.from, w[i]!.to);
  const endsClause = (i: number) => i === w.length - 1 || /[.،:؛؟!»"”)\]﴾]\s*$/.test(raw(i)) || /^\s*[.،:؛؟!»"”)\]﴾]/.test(text.slice(w[i]!.to));
  const run = text.slice(w[last + 1]!.from, w[last + best]!.to);
  const open = run.lastIndexOf('[') > run.lastIndexOf(']');
  const until = open ? (i: number) => raw(i).includes(']') : dangles(raw(last + best)) ? endsClause : null;
  if (!until) return best;
  for (let j = 1; j <= CLAUSE_MAX && last + best + j < w.length; j++) if (until(last + best + j)) return best + j;
  if (!open) return best;
  let b = best;
  while (b > 0 && !raw(last + b).includes('[')) b--;
  return Math.max(0, b - 1);
}

/**
 * Unit ends checked by hand where the rules above miss them, each against al-Yasir's page:
 *  - 2:35, p. 84: «… في القرآن ولا من | السُّنَّة الصحيحة.», a short last line Tesseract leaves out and djvu reads
 *    «ال لصخ»;
 *  - 2:58, p. 102: «وأصل الحديث في الصحيحين [refs] بلفظ: (إذا سمعتم الطاعون بأرض فلا تدخلوها).»: al-Yasir drops
 *    the narrator («من حديث حبيب بن أبي ثابت») and keeps the hadith, which its OCR holds after the editor's
 *    references.
 * The words must come in the full text within `gap` words after the unit's kept text (default: right after
 * it, or a few words before its end where the dangling-tail rule took them back).
 */
const CHECKED_ENDS: Record<string, { page: number; words: string; gap?: number }> = {
  '2:35': { page: 84, words: 'ولا من السنة الصحيحة' },
  '2:58': { page: 102, words: 'إذا سمعتم بالطاعون بأرض فلا تدخلوها', gap: 8 },
};
function checkedEnd(id: string, w: Word[], kept: Uint8Array): number {
  const end = CHECKED_ENDS[id];
  if (!end) return 0;
  const words = normaliseLoose(end.words).split(' ');
  let last = w.length - 1;
  while (last >= 0 && !kept[last]) last--;
  for (let i = Math.max(0, last - 4); i <= last + 1 + (end.gap ?? 0) && i + words.length <= w.length; i++)
    if (words.every((x, k) => w[i + k]!.norm === x)) {
      for (let k = 0; k < words.length; k++) kept[i + k] = 1;
      return Math.max(0, i + words.length - 1 - last);
    }
  throw new Error(`ibn-kathir ${id}: the end checked on p. ${end.page} («${end.words}») does not follow the unit's kept text`);
}
/**
 * Quran quotes inside a unit that al-Yasir keeps but whose OCR (vocalised Quran script) is too garbled to
 * align, so the unit had a gap there. Checked against al-Yasir's page, and the full text's quote word for word
 * against Tanzil:
 *  - 2:120, p. 158: «كما قال تعالى: ﴿قل يا أهل الكتاب لستم على شيء حتى تقيموا التوراة والإنجيل وما أنزل إليكم من
 *    ربكم﴾ [المائدة: ٦٨]؛ أي: إذا أقمتموها…»: al-Yasir drops al-Ma'ida 66, which Ibn Kathir quotes first after
 *    «كما قال تعالى:», and keeps 68;
 *  - 2:238, p. 266: «لعطف الذوات، كقوله: ﴿سبح اسم ربك الأعلى…﴾ [الأعلى: ١ ـ ٤] وأشباه ذلك كثيرة.»: al-Yasir drops
 *    al-Ahzab 40, Ibn Kathir's first example, and keeps al-A'la 1–4.
 * The quote that opens with `quote` (once in the unit) is kept from «﴿» to «﴾» with its reference, and must be
 * followed by kept text. `lead`, the words that introduce it in al-Yasir where the full text has them before the
 * dropped quote, is kept too: its last occurrence before the quote that follows kept text, with nothing kept
 * between it and the quote.
 */
const CHECKED_QUOTES: Record<string, { page: number; quote: string; lead?: string }> = {
  '2:120': { page: 158, quote: 'قل يا أهل الكتاب لستم على شيء', lead: 'كما قال تعالى' },
  '2:238': { page: 266, quote: 'سبح اسم ربك الأعلى' },
};
const REFERENCE = /^[\s،.]*\[[^\]\n]{1,40}\]/;
function checkedQuote(id: string, w: Word[], kept: Uint8Array, text: string): number {
  const c = CHECKED_QUOTES[id];
  if (!c) return 0;
  const fail = (why: string) => new Error(`ibn-kathir ${id}: the quote checked on p. ${c.page} («${c.quote}») ${why}`);
  const at = (words: string[], i: number) => words.every((x, k) => w[i + k]?.norm === x);
  const quote = normaliseLoose(c.quote).split(' ');
  const starts = w.map((_, i) => i).filter((i) => at(quote, i));
  if (starts.length !== 1) throw fail(`comes ${starts.length} times in the unit`);
  const from = starts[0]!;
  if (!text.slice(w[from]!.from, w[from]!.to).includes('﴿')) throw fail('does not open a quote');
  let to = from;
  while (to < w.length && !text.slice(w[to]!.from, w[to]!.to).includes('﴾')) to++;
  if (to === w.length) throw fail('is not closed');
  const ref = REFERENCE.exec(text.slice(w[to]!.to));
  const refEnd = ref ? w[to]!.to + ref[0].length : w[to]!.to;
  while (to + 1 < w.length && w[to + 1]!.from < refEnd) to++;
  if (!kept[to + 1]) throw fail('is not followed by kept text');
  let n = 0;
  const keep = (a: number, b: number) => {
    for (let k = a; k < b; k++) if (!kept[k]) (kept[k] = 1), n++;
  };
  if (c.lead) {
    const words = normaliseLoose(c.lead).split(' ');
    let lead = -1;
    for (let i = from - words.length; i > 0 && !kept[i + words.length]; i--)
      if (at(words, i) && kept[i - 1]) {
        lead = i;
        break;
      }
    if (lead < 0) throw fail(`has no «${c.lead}» right after kept text before it`);
    keep(lead, lead + words.length);
  }
  keep(from, to + 1);
  return n;
}
/** A word that opens a sentence on what was said («فلهذا قال من قال…»): a unit does not end on it (1:7). */
const LEADS_ON = new RegExp('[\\s،؛]+(?:[وف]' + H + ')?(?:' + ['لهذا', 'لذا', 'لذلك'].map(word).join('|') + ')$');
function withHonorific(text: string, to: number): number {
  const m = HONORIFIC.exec(text.slice(to, to + 60));
  return m && m[0].trim() ? to + m[0].length : to;
}
/**
 * A kept run that stops inside a verse reference («… كَمَا قَالَ تَعَالَى: ﴿…﴾ [الْمُطَفِّفِينَ:», the OCR's digits
 * matching nothing) runs on to the reference's «]» when it closes within REF_MAX words on the same line.
 */
const REF_MAX = 3;
const VERSE_REF = /^\[[^[\]\n]{1,40}[\d\u0660-\u0669][^[\]\n]{0,10}\]/;
function closeReferences(w: Word[], kept: Uint8Array, text: string): number {
  let n = 0;
  for (let e = 0; e < w.length; e++) {
    if (!kept[e] || kept[e + 1]) continue;
    let s = e;
    while (s > 0 && kept[s - 1]) s--;
    const run = text.slice(w[s]!.from, w[e]!.to);
    const open = run.lastIndexOf('[');
    if (open <= run.lastIndexOf(']')) continue;
    for (let j = e + 1; j <= e + REF_MAX && j < w.length; j++) {
      if (text.slice(w[e]!.to, w[j]!.from).includes('\n')) break;
      if (!text.slice(w[j]!.from, w[j]!.to).includes(']')) continue;
      if (VERSE_REF.test(text.slice(w[s]!.from + open, w[j]!.to))) for (let k = e + 1; k <= j; k++) (kept[k] = 1), n++;
      break;
    }
  }
  return n;
}

/**
 * «اليسير» prints where a hadith was narrated, in square brackets inside the text: «[البخاري/ ٤١٤٣ ومسلم/ ٢٠١٧
 * واللفظ له]», «[٢٠٧٤١ واللفظ له]» after «روى الإمام أحمد», «[وإسناده صحيح]». They are its editors' words, the
 * committee's and Markaz Tafsir's, not Ibn Kathir's. pipeline/build/yasir-takhrij.json holds each one on the pages
 * that cover al-Fatiha and al-Baqara (pp. 35–307), typed as printed, digits included, and checked against the page
 * image (the OCR misreads the digits), with where it goes in the full text:
 *  - `anchor`: the full text's words that end where al-Yasir prints it (`then`, the words after, when the anchor
 *    alone comes more than once in the unit); anchor + then must come exactly once;
 *  - `keep`: full-text words that end at that place and are kept with it, where the alignment dropped what al-Yasir
 *    prints there (a few hadiths and sentences al-Yasir keeps but the alignment missed, «إن هذا البلد حرمه الله…» on
 *    p. 165);
 *  - `replaces`: a lead-in, the committee's own words in place of Ibn Kathir's (D82; the
 *    committee's introduction, pp. 9–10). The committee cut a hadith's chain and wrote its collector and link
 *    unbracketed: «قال الإمام أحمد: حدثنا … عن أنس» → «روى الإمام أحمد [١٢٣٧٦] عن أنس», «قال ابن أبي حاتم: … سمعت
 *    أبا أمامة» → «عن أبي أمامة». It also wrote linking words and summaries, bracketed or not («[أيضًا]», «[وغيرهم]»,
 *    «وغيرهما», «وعنه أيضًا», «وثبت عن ابن عباس، وابن عمر»), and corrected an attribution («وفي «صحيح مسلم»» for
 *    «وفي الصحيح»). `replaces` names the full-text words that end at the anchor; the builder leaves them out and
 *    writes `text` in their place, so a segment says only what al-Yasir prints, nothing more and nothing less.
 * Each is written into the segment text where al-Yasir prints it, exactly as printed, and its offsets go in the
 * segment's `takhrij` ({start, end}, `replaces: true` for a lead-in). That tells it apart from Ibn Kathir's own words
 * in square brackets, the other manuscripts' words Salama's edition adds (D56), which have no entry there.
 * The app labels a quote from it «من تخريج «اليسير في اختصار تفسير ابن كثير»». Where a quote sits against them is
 * decided in one place, src/lib/content/takhrij-text.ts (the gate, pipeline/tools/quote.ts and the app use it): a
 * quote inside one is allowed at any length; a quote of Ibn Kathir's words reads across a bracket as if it were not
 * there (so a quote typed before it went in still holds), but never across a lead-in (his words are left out there);
 * a quote over the edge of either is refused.
 * Left out: Quran references (the full text's own stand).
 */
/**
 * Ibn Kathir's words al-Yasir prints that the alignment left out, and words it kept that al-Yasir does not print, each
 * read on the page (pipeline/build/yasir-print.json, D82): `words` (with `then`, the words after, where they come more
 * than once) kept or left out, and `why`. The words al-Yasir prints are only his and its editors' (yasir-takhrij.json).
 * pipeline/check/yasir-print.ts checks every word of every segment against the page's OCR; this table and the
 * takhrij table are how its findings are fixed (D61: in the builder, never by hand in content/sources).
 */
type Print = { unit: string; page: number; words: string; then?: string; keep: boolean; why: string };
const PRINT = new Map<string, Print[]>();
for (const p of JSON.parse(await readFile(new URL('./yasir-print.json', import.meta.url), 'utf8')) as Print[]) {
  if (!p.words.trim() || !p.why?.trim()) throw new Error(`yasir-print: ${p.unit} p. ${p.page} «${p.words}» needs its words and why`);
  PRINT.set(p.unit, [...(PRINT.get(p.unit) ?? []), p]);
}
function printAt(u: Unit): { p: Print; from: number; to: number }[] {
  return (PRINT.get(u.id) ?? []).map((p) => {
    const whole = p.words + (p.then ?? '');
    const at = u.text.indexOf(whole);
    if (at < 0 || u.text.indexOf(whole, at + 1) >= 0) throw new Error(`ibn-kathir ${u.id}: yasir-print «${p.words}» (p. ${p.page}) comes ${at < 0 ? 'nowhere' : 'twice'}`);
    return { p, from: at, to: at + p.words.length };
  });
}
/** Where each of a unit's takhrij goes in its full text: the offset right after its anchor. */
function takhrijAt(u: Unit): { t: Takhrij; at: number }[] {
  return (TAKHRIJ.get(u.id) ?? []).map((t) => {
    const whole = t.anchor + (t.then ?? '');
    const at = u.text.indexOf(whole);
    if (at < 0 || u.text.indexOf(whole, at + 1) >= 0) throw new Error(`ibn-kathir ${u.id}: the takhrij «${t.text}» (p. ${t.page}): its anchor comes ${at < 0 ? 'nowhere' : 'twice'}`);
    const end = at + t.anchor.length;
    if (t.keep && u.text.slice(end - t.keep.length, end) !== t.keep) throw new Error(`ibn-kathir ${u.id}: the takhrij «${t.text}»: its keep does not end at the anchor`);
    if (t.replaces && u.text.slice(end - t.replaces.length, end) !== t.replaces)
      throw new Error(`ibn-kathir ${u.id}: the takhrij «${t.text}»: the words it replaces do not end at the anchor`);
    return { t, at: end };
  });
}
/**
 * The al-Yasir page of each kept word: its Tesseract match's page, in print order. A match on a page before the
 * one a kept word before it matched (a phrase the book repeats) is a false hit: the pages kept are the longest run
 * that never goes back, and a word without one takes the page of the kept word before it (the first words, the page
 * of the first word with one).
 */
function yasirPagesOf(kept: Uint8Array, ocrAt: Int32Array): (number | null)[] {
  const idx: number[] = [];
  for (let i = 0; i < kept.length; i++) if (kept[i] && ocrAt[i]! >= 0) idx.push(i);
  const page = (i: number) => tess.page[ocrAt[i]!]!;
  // longest non-decreasing subsequence of pages over idx
  const tails: number[] = [];
  const prev = new Int32Array(idx.length).fill(-1);
  idx.forEach((i, k) => {
    let lo = 0;
    let hi = tails.length;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (page(idx[tails[mid]!]!) <= page(i)) lo = mid + 1;
      else hi = mid;
    }
    if (lo > 0) prev[k] = tails[lo - 1]!;
    tails[lo] = k;
  });
  const out: (number | null)[] = Array.from(kept, () => null);
  for (let k = tails.at(-1) ?? -1; k >= 0; k = prev[k]!) out[idx[k]!] = page(idx[k]!);
  let cur = out.find((p) => p !== null) ?? null;
  for (let i = 0; i < kept.length; i++) {
    if (!kept[i]) continue;
    if (out[i] === null) out[i] = cur;
    else cur = out[i]!;
  }
  return out;
}

// --- align and write -------------------------------------------------------------------------
const pageIdx = await PageIndex.load(136, surahs);
const report: string[] = [];
let keptChars = 0;
let allChars = 0;
const intro = new Map<number, Segment[]>();
const tails: string[] = [];
const checkedQuotes: string[] = [];
let takhrijKept = 0;
let takhrijReplaced = 0;
let printKept = 0;
let printDropped = 0;
let takhrijIn = 0;
let refsClosed = 0;
const offPage: string[] = [];
const takhrijErrors: string[] = [];
for (const u of units) {
  const w = words.get(u.id)!;
  const styled = Uint8Array.from(w, (x) => (x.styled ? 1 : 0));
  const span = 2500 + w.length;
  const norms = w.map((x) => x.norm);
  // the archive.org OCR as a second reading of a hole: the hole's words with the words around them, read there about
  // where Tesseract's reading puts them (both OCRs read the same pages, word for word but for noise)
  const djAt = dj.centre.get(u.id);
  const tessAt = tess.centre.get(u.id);
  const printed = (from: number, to: number, at: number) => {
    if (djAt === undefined || tessAt === undefined || from < 1 || to >= norms.length) return false;
    const expect = djAt + (at - tessAt);
    const seq = norms.slice(from - 1, to + 1);
    return (dj.idx.get(`${seq[0]} ${seq[1]} ${seq[2]}`) ?? []).some(
      (p) => Math.abs(p - expect) <= 300 && seq.every((x, k) => sim(x, dj.words[p + k] ?? '') >= 0.8),
    );
  };
  const runs = ocrs.map((o) => {
    const c = o.centre.get(u.id)!;
    return alignKept(norms, o.words, o.idx, [c - span, c + span], styled, o === tess ? printed : undefined);
  });
  if (process.env.YASIR_DEBUG === u.id) {
    // per word: index, kept, styled, full-text word, then per OCR: matched word and similarity
    for (let i = 0; i < w.length; i++) {
      const cols = runs.map((r, k) => {
        const j = r.ocrAt[i]!;
        const o = j >= 0 ? ocrs[k]!.words[j]! : '';
        return `${r.kept[i] ? 'K' : '.'} ${o}${o ? ' ' + sim(w[i]!.norm, o).toFixed(2) : ''}`;
      });
      console.log(`${i}\t${w[i]!.styled ? 's' : ' '}\t${w[i]!.norm}\t${cols.join('\t')}`);
    }
  }
  const kept = new Uint8Array(w.length);
  for (const r of runs) for (let i = 0; i < w.length; i++) if (r.kept[i]) kept[i] = 1;
  let lastKept = w.length - 1;
  while (lastKept >= 0 && !kept[lastKept]) lastKept--;
  const tail = unitTail(w, kept, runs[0]!.ocrAt, u.text);
  for (let i = lastKept + 1; i <= lastKept + tail; i++) kept[i] = 1;
  if (tail) tails.push(`${u.id} +${tail}`);
  const checked = checkedEnd(u.id, w, kept);
  if (checked) tails.push(`${u.id} +${checked} (checked on the page)`);
  const quoted = checkedQuote(u.id, w, kept, u.text);
  if (quoted) checkedQuotes.push(`${u.id} +${quoted}`);
  // al-Yasir's takhrij: the words kept with it, then the references closed (a takhrij can follow one)
  const takhrij = takhrijAt(u);
  const keptBefore = new Uint8Array(kept);
  for (const { t, at } of takhrij)
    if (t.keep) for (let i = 0; i < w.length; i++) if (w[i]!.from >= at - t.keep.length && w[i]!.from < at) kept[i] = 1;
  for (let i = 0; i < w.length; i++) if (kept[i] && !keptBefore[i]) takhrijKept++;
  // the words read on the page
  const prints = printAt(u);
  for (const { p, from, to } of prints)
    for (let i = 0; i < w.length; i++)
      if (w[i]!.to > from && w[i]!.from < to && kept[i] !== +p.keep) {
        kept[i] = +p.keep;
        if (p.keep) printKept++;
        else printDropped++;
      }
  // Ibn Kathir's words a lead-in of the committee's stands for («قال الإمام أحمد» printed «روى الإمام أحمد [١٢٣٧٦]»)
  for (const { t, at } of takhrij)
    if (t.replaces)
      for (let i = 0; i < w.length; i++)
        if (w[i]!.from >= at - t.replaces.length && w[i]!.from < at) {
          if (kept[i]) takhrijReplaced++;
          kept[i] = 0;
        }
  refsClosed += closeReferences(w, kept, u.text);
  const r = { kept, ocrAt: runs[0]!.ocrAt, seeds: runs.map((x) => x.seeds).join('+'), chain: runs.map((x) => x.chain).join('+'), ocrUsed: runs[0]!.ocrUsed };
  // parts: their full-text range [from, end) and where their text starts in the joined text
  const kSpans = keptSpans(w, r.kept);
  // a part the page runs straight on from into the next («كما قال [علي بن أبي طلحة عن] ابن عباس» printed «كما قال
  // ابن عباس»): its last words are printed, so they stay though they lead into the words left out (D82)
  const wordAt = new Map(w.map((x, i) => [x.from, i]));
  const wordEnd = new Map(w.map((x, i) => [x.to, i]));
  const runsOn = (k: number) => {
    const a = wordEnd.get(kSpans[k]!.to);
    const b = k + 1 < kSpans.length ? wordAt.get(kSpans[k + 1]!.from) : undefined;
    if (a === undefined || b === undefined) return false;
    const ja = r.ocrAt[a]!;
    const jb = r.ocrAt[b]!;
    return ja >= 0 && jb > ja && jb - ja <= 2;
  };
  // where two parts meet, a joint that keeps the verse marks whole: a verse al-Yasir quotes shorter than the full
  // text («﴿… صِدْقًا وَعَدْلا [لَا مُبَدِّلَ لِكَلِمَاتِهِ] ﴾» printed «﴿… صِدْقًا وَعَدْلا﴾», «﴿وَقَالُوا رَبَّنَا … * أَيْنَمَا
  // تَكُونُوا …﴾» printed «﴿أَيْنَمَا تَكُونُوا …﴾») keeps the mark the words left out ran to, and an omission stands only
  // for Ibn Kathir's own words left out between the verses. A bracket of Salama's edition al-Yasir does not print
  // («مِنْ أَنَّكَ [أَنْتَ الَّذِي] تُحْيِي» printed «من أنك تحيي») is that edition's addition (D56), not an omission (D82);
  // a stop after it stays («وَجَبَتْ [وَجَبَتْ]. فَقَالَ» printed «وجبت؛ فقال»), a colon goes with the word it brought
  // («ثُمَّ [قَالَ]: "ارْفَعُوهُ» printed «ثم ارفعوه»). Names al-Yasir leaves out of a list are no omission either
  // («وابن مسعود، [وكعب الأحبار،] والشعبي» printed «وابن مسعود، والشعبي», 2:284), nor part of a name it prints
  // shorter («عبد الرحمن بن زيد [بن أسلم]، ونصره» printed «عبد الرحمن بن زيد، ونصره», 2:25), nor a verse Ibn Kathir
  // repeats after a speaker's colon («وقال الضحاك: [﴿مَا نَنْسَخْ مِنْ آيَةٍ…﴾] يعني:» printed «وقال الضحاك: يعني:»,
  // 2:106). '' for the plain omission.
  const joints = kSpans.map((sp, k) => {
    if (k + 1 >= kSpans.length) return '';
    const gap = u.text.slice(sp.to, kSpans[k + 1]!.from);
    const salama = /^\s*\[[^[\]\n]{1,80}\]([.،؛]?):?\s*$/.exec(gap);
    if (salama) return `${salama[1]} `;
    const before = u.text.slice(sp.from, sp.to);
    const names = namesJoint(before, gap, u.text.slice(kSpans[k + 1]!.from, kSpans[k + 1]!.from + 40));
    if (names !== null) return names;
    const part = namePartJoint(before, gap, u.text.slice(kSpans[k + 1]!.from, kSpans[k + 1]!.from + 40));
    if (part !== null) return part;
    if (LEMMA.test(gap) && speaker(before)) return ' ';
    const closes = u.text.lastIndexOf('﴿', sp.to) > u.text.lastIndexOf('﴾', sp.to) && /^[^﴿﴾]*﴾/.test(gap);
    const opens = /﴿[^﴿﴾]*$/.test(gap);
    if (!closes && !opens) return '';
    const between = gap.slice(closes ? gap.indexOf('﴾') + 1 : 0, opens ? gap.lastIndexOf('﴿') : gap.length);
    return `${closes ? '﴾' : ''}${/[\u0621-\u064a]/.test(between) ? '\n…\n' : ' '}${opens ? '﴿' : ''}`;
  });
  // a joint the text runs straight on through: no omission there
  const runsThrough = (j: string) => j !== '' && !j.includes('…');
  const parts = kSpans
    .map((sp, k) => {
      const to = withHonorific(u.text, sp.to);
      // a part a lead-in goes on from («فمن ذلك ما» + «في «صحيح مسلم» [٩١٨]»): its last words lead into the lead-in
      const leadsIn = takhrij.some(({ t, at }) => t.replaces && at - t.replaces.length >= sp.to && !/\p{L}/u.test(u.text.slice(sp.to, at - t.replaces.length)));
      // a part that ends inside a verse the joint closes, or runs through its joint, keeps its last words
      let end = runsThrough(joints[k]!) || joints[k]!.startsWith('﴾') || leadsIn ? sp.to : to === sp.to && !runsOn(k) ? dropDanglingTail(u.text, sp.from, to) : to;
      // a takhrij al-Yasir prints after a closing mark the words leave out («رُقْيَةٌ؟ "»): the part runs on to it
      for (const { at } of takhrij) if (at > end && /^[^\n\p{L}\p{N}]{1,4}$/u.test(u.text.slice(end, at))) end = at;
      // after a joint the text runs through, the part goes on from it: a reference stays («﴾ [الْأَنْعَامِ: ١١٥]»)
      const t = k > 0 && runsThrough(joints[k - 1]!) ? { text: u.text.slice(sp.from, end).trimEnd(), lead: 0 } : tidy(u.text.slice(sp.from, end));
      return { from: sp.from, end, ...t, start: 0, sep: joints[k] || '\n…\n' };
    })
    .filter((p) => p.text);
  if (parts.length) parts.at(-1)!.text = parts.at(-1)!.text.replace(LEADS_ON, '');
  let joined = 0;
  for (const p of parts) (p.start = joined), (joined += p.text.length + p.sep.length);
  const plain = parts.map((p, k) => p.text + (k + 1 < parts.length ? p.sep : '')).join('');
  /** a full-text offset inside a part, in the joined text; -1 outside the parts (`edge`: the part's end counts) */
  const placeOf = (at: number, edge: boolean) => {
    for (const p of parts) {
      const off = at - p.from - p.lead;
      if (at >= p.from && (edge ? at <= p.end : at < p.end) && (edge ? off > 0 && off <= p.text.length : off >= 0 && off < p.text.length)) return p.start + off;
    }
    return -1;
  };
  const keptWords = r.kept.reduce((x, y) => x + y, 0);
  allChars += u.text.length;
  report.push([u.id, w.length, keptWords, `${Math.round((100 * keptWords) / Math.max(1, w.length))}%`, r.seeds, r.chain, r.ocrUsed?.join('-') ?? ''].join('\t'));
  if (!plain) {
    if (takhrij.length) throw new Error(`ibn-kathir ${u.id}: takhrij in a unit al-Yasir keeps nothing of`);
    continue;
  }
  // the takhrij go in after one space, in the table's order where two share a place. A lead-in that replaces words
  // goes where they stood, joined to the text on both sides as al-Yasir prints it («قال الإمام أحمد: حدثنا… عن أنس»
  // printed «روى الإمام أحمد [١٢٣٧٦] عن أنس»): the omission between the two parts around it gives way to it (a
  // newline where the full text has one). Its span is marked `replaces`, so no quote of Ibn Kathir's words reads
  // across it (takhrij-text.ts).
  const inserts = takhrij
    .map(({ t, at }) => {
      let q = -1;
      let del = 0;
      let pre = ' ';
      let post = '';
      if (!t.replaces) q = placeOf(at, true);
      else {
        const rs = at - t.replaces.length;
        const k = parts.findIndex((p) => p.from >= at);
        const after = k >= 0 ? parts[k] : undefined;
        const before = k > 0 ? parts[k - 1] : k < 0 ? parts.at(-1) : undefined;
        // a newline where the full text starts a line there
        const nl = (a: number, b: number) => (/\n[\s"«(]*$/.test(u.text.slice(a, b)) ? '\n' : ' ');
        // Ibn Kathir's words left out before the words it replaces (not only a «* * *»): the omission stays there.
        // After it, the words left out are the chain it stands for («روى فلان» for «قال فلان: حدثنا …»), and the
        // committee's sentence goes on into the next kept words.
        // (a verse Ibn Kathir repeats after a speaker's colon is no omission: «وقال السدي: [﴿…﴾ فهم:] هم العرب»)
        const cut = (a: number, b: number) =>
          /[\u0621-\u064a]/.test(u.text.slice(a, b)) && !(LEMMA.test(u.text.slice(a, b)) && speaker(u.text.slice(Math.max(0, a - 60), a))) ? '\n…\n' : nl(a, b);
        if (before && before.end > rs) takhrijErrors.push(`ibn-kathir ${u.id}: the takhrij «${t.text}» (p. ${t.page}): the words it replaces are kept`);
        else if (before) {
          q = before.start + before.text.length;
          pre = cut(before.end, rs);
          if (after) [del, post] = [before.sep.length, nl(at, after.from)];
        } else if (after) [q, pre, post] = [after.start, '', nl(at, after.from)];
      }
      if (q < 0) takhrijErrors.push(`ibn-kathir ${u.id}: the takhrij «${t.text}» (p. ${t.page}) falls outside the kept text: «…${u.text.slice(at - 40, at)}»`);
      return { q, del, t, pre, post, at, cut: (a: number) => /[\u0621-\u064a]/.test(u.text.slice(a, at - (t.replaces?.length ?? 0))) };
    })
    .filter((x) => x.q >= 0);
  // two lead-ins in one omission: the last takes its place, the one before closes the part before it
  inserts.sort((x, y) => x.at - y.at);
  for (const [k, x] of inserts.entries())
    if (x.del && inserts.slice(k + 1).some((y) => y.del && y.q === x.q)) {
      [x.del, x.post] = [0, ''];
      // the next one follows this one: an omission between them only where words are left out between
      const y = inserts.slice(k + 1).find((y) => y.del && y.q === x.q)!;
      y.pre = y.cut(x.at) ? '\n…\n' : ' ';
    }
  // at one place: the takhrij that close the part before the one that takes the omission's place
  inserts.sort((x, y) => x.q - y.q || x.del - y.del);
  let text = '';
  let from = 0;
  const spans: { start: number; end: number; replaces?: true }[] = [];
  for (const { q, del, t, pre, post } of inserts) {
    text += plain.slice(from, q) + pre;
    spans.push({ start: text.length, end: text.length + t.text.length, ...(t.replaces ? { replaces: true as const } : {}) });
    text += t.text + post;
    from = Math.max(from, q + del);
  }
  text += plain.slice(from);
  /** an offset in the joined text, in the text with the takhrij in */
  const shifted = (q: number) => q + inserts.reduce((n, x) => n + (x.q <= q ? x.pre.length + x.t.text.length + x.post.length - x.del : 0), 0);
  takhrijIn += inserts.length;
  keptChars += text.length;
  // al-Yasir's page at each kept word and each takhrij: a mark where it changes
  const aligned = yasirPagesOf(r.kept, r.ocrAt);
  const wordPage = [...aligned];
  for (const { t, at } of takhrij)
    if (t.keep) for (let i = 0; i < w.length; i++) if (w[i]!.from >= at - t.keep.length && w[i]!.from < at) wordPage[i] = t.page;
  for (const { p, from, to } of prints) if (p.keep) for (let i = 0; i < w.length; i++) if (w[i]!.to > from && w[i]!.from < to) wordPage[i] = p.page;
  const points: { at: number; page: number; aligned?: number | null; takhrij?: string }[] = [];
  for (let i = 0; i < w.length; i++) {
    if (!r.kept[i] || wordPage[i] === null || (i > 0 && w[i - 1]!.from === w[i]!.from)) continue;
    const q = placeOf(w[i]!.from, false);
    if (q >= 0) points.push({ at: shifted(q), page: wordPage[i]!, aligned: keptBefore[i] ? aligned[i] : null });
  }
  for (const [k, sp] of spans.entries()) points.push({ at: sp.start, page: inserts[k]!.t.page, takhrij: inserts[k]!.t.text });
  points.sort((x, y) => x.at - y.at);
  const yasirMarks: { at: number; page: number }[] = [];
  for (const [k, p] of points.entries()) {
    if (!yasirMarks.length) yasirMarks.push({ at: 0, page: p.page });
    else if (p.page !== yasirMarks.at(-1)!.page) yasirMarks.push({ at: p.at, page: p.page });
    // a takhrij on a page the aligned words around it don't sit on: its place or the alignment's pages are off
    if (p.takhrij) {
      const before = points.slice(0, k).findLast((x) => x.aligned)?.aligned;
      const after = points.slice(k + 1).find((x) => x.aligned)?.aligned;
      if ((before != null && p.page < before) || (after != null && p.page > after)) offPage.push(`${u.id} «${p.takhrij}» p. ${p.page} (words ${before ?? '–'}–${after ?? '–'})`);
    }
  }
  const yasirPages = [...new Set(yasirMarks.map((m) => m.page))].sort((x, y) => x - y);
  const seg: Segment = {
    id: `ibn-kathir:${u.id}`,
    book: 'ibn-kathir',
    text,
    ...(spans.length ? { takhrij: spans } : {}),
    covers: u.a === 'intro' ? [] : Array.from({ length: u.end! - u.a + 1 }, (_, k) => `${u.s}:${(u.a as number) + k}`),
    alsoIn: [{ book: 'al-yasir', vol: '1', pages: yasirPages, pageMarks: yasirMarks }],
  };
  // the edition's pages (Quranpedia 136), found from the text without the takhrij
  const { marks } = printMarks(plain, pageIdx, 20);
  for (const m of marks) m.at = shifted(m.at);
  if (marks.length) Object.assign(seg, { vol: marks[0]!.vol, page: marks[0]!.page, pageMarks: marks });
  const fixed = applyQuoteFixes(seg, QUOTE_FIXES).seg;
  if (u.a === 'intro') {
    intro.set(u.s, [...(intro.get(u.s) ?? []), fixed]);
    continue;
  }
  for (const key of fixed.covers) {
    const file = path.join(contentDir, 'sources', String(u.s), `${key.split(':')[1]}.json`);
    const vs = JSON.parse(await readFile(file, 'utf8')) as VerseSources;
    vs.segments = [...vs.segments.filter((x) => x.book !== 'ibn-kathir'), fixed];
    await writeFile(file, JSON.stringify(vs) + '\n');
  }
}
for (const [s, segs] of intro) {
  const file = path.join(contentDir, 'sources', String(s), 'intro.json');
  let cur: { surah: number; segments: Segment[] } = { surah: s, segments: [] };
  try {
    cur = JSON.parse(await readFile(file, 'utf8'));
  } catch {}
  cur.segments = [...cur.segments.filter((x) => x.book !== 'ibn-kathir'), ...segs];
  await writeFile(file, JSON.stringify(cur) + '\n');
}
await writeFile(
  path.join(sourcesDir, 'al-yasir', 'keep-report.tsv'),
  'unit\twords\tkept\tratio\tseeds\tchain\tocr\n' + report.join('\n') + '\n',
);
if (tails.length) console.log(`unit tails an OCR holds after the last kept word (unitTail): ${tails.join(', ')}`);
if (checkedQuotes.length) console.log(`Quran quotes kept as checked on the page: ${checkedQuotes.join(', ')}`);
if (takhrijErrors.length) throw new Error(takhrijErrors.join('\n'));
const tableSize = [...TAKHRIJ.values()].reduce((n, x) => n + x.length, 0);
if (takhrijIn !== tableSize) throw new Error(`yasir-takhrij: ${tableSize - takhrijIn} entries name no unit built here`);
console.log(
  `al-Yasir's takhrij: ${takhrijIn} written in, ${takhrijKept} words kept with them, ${takhrijReplaced} of Ibn Kathir's replaced by the committee's lead-ins; read on the page: ${printKept} words kept, ${printDropped} left out; ${refsClosed} words kept to close a verse reference`,
);
if (offPage.length) console.log(`takhrij whose page is not the words' around them (${offPage.length}):\n  ${offPage.join('\n  ')}`);
console.log(`kept ${keptChars} of ${allChars} chars (${Math.round((100 * keptChars) / allChars)}%) across ${units.length} units`);
