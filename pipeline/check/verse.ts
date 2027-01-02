// The scripted gate for one verse's content (D34, first check) plus structural rules.
// It checks:
//  - the schema;
//  - every cite quotes its segment exactly;
//  - every segment exists and covers this verse;
//  - Quran tokens point to real words, in sentences, headings and view labels;
//  - no hand-typed Quran (no ﴿…﴾ in AI text; a warning for four or more Quran words in a row typed as text, from this verse's neighbourhood, or six from anywhere);
//  - quotes are 3–40 words; a cite may point to another verse's segment of the same surah;
//  - in an `ibn-kathir` segment, al-Yasir's takhrij (src/lib/content/takhrij-text.ts): a quote inside one is allowed
//    at any length, a quote of Ibn Kathir's words reads across one, a quote over the edge of one is refused;
//  - an `ibn-kathir` segment's words are what al-Yasir prints, nothing more and nothing less (D82), against the OCR
//    of its pages (pipeline/check/yasir-print.ts; skipped where sources/al-yasir is absent);
//  - the word spans are in range;
//  - hard words are verbatim from their source;
//  - the content rules in rules.ts (excluded authors, holders, hadith sources, readings, direct speech,
//    Allah's power), from the content red-team. Rules marked warning-only go to `warnings`, not `errors`.
// Usage: node pipeline/check/verse.ts 2:255 [2:256 …]  → exit 1 if any fails. Prints JSON results.
import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import * as v from 'valibot';
import { contentDir, sourcesDir } from '../lib/paths.ts';
import { tafsirApp } from '../lib/sources.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import {
  bookAuthors,
  checkRules,
  FIVE_AUTHORS,
  fiveAuthorIds,
  formatIssue,
  isPerson,
  namesByText,
  type Issue,
  type Marked,
  type RulesContent,
  type RulesContext,
  type Term,
} from './rules.ts';
import type { Card } from '../tools/people-check.ts';
import { VerseContent, SurahIntro, type Point, type Segment, type Sentence, type VerseSources } from '../../src/lib/content/schema.ts';
import { normaliseStrict, normaliseLoose } from '../../src/lib/text/normalise.ts';
import { nameMarkErrors, withoutNameMarks } from '../../src/lib/content/tokens.ts';
import { locate } from '../../src/lib/content/cites.ts';
import { spanFree, type Spanned } from '../../src/lib/content/takhrij-text.ts';
import { printCheckAvailable, printErrors } from './yasir-print.ts';
import { isCleared, staleClears } from './cleared.ts';

/** each segment's takhrij-shape errors and print errors (`yasir-print.ts`), in segment order */
async function sourceErrors(segments: readonly Segment[]): Promise<string[]> {
  const printed = await Promise.all(segments.map((x) => printErrors(x)));
  return segments.flatMap((x, i) => [...takhrijErrors(x), ...printed[i]!]);
}

/** What is wrong with a cite's quote of its segment, or null: placed by the app's own matcher (cites.ts `locate`). */
export function quoteError(seg: Spanned, segId: string, quote: string): string | null {
  const at = locate(seg, quote);
  if (at?.where === 'across') return `quote runs over the edge of al-Yasir's takhrij «[…]»: quote Ibn Kathir's words and the takhrij each on its own`;
  if (at?.where === 'takhrij') return null; // al-Yasir's editors' «[البخاري/ ٤١٤٣]»: any length
  const q = normaliseStrict(quote);
  const nWords = normaliseLoose(quote).split(' ').filter(Boolean).length;
  if (q.length < 6 || nWords < QUOTE_WORDS[0]) return `quote too short (${nWords} words; at least ${QUOTE_WORDS[0]})`;
  if (nWords > QUOTE_WORDS[1]) return `quote too long (${nWords} words; at most ${QUOTE_WORDS[1]}): cite the sentence that says it`;
  if (segId.startsWith('ibn-kathir') && quote.includes('…')) return 'quote crosses an omission «…»';
  if (!at) return `quote not found verbatim in ${segId}: «${quote.slice(0, 60)}»`;
  return null;
}
/**
 * The text the content rules read a segment by (rules.ts `segText`): Ibn Kathir's words without al-Yasir's takhrij,
 * as the rules have always read them (who speaks, chains, excluded authors); a quote of a takhrij is not theirs.
 */
const segText = (x: Spanned | undefined): string | null => (x ? spanFree(x).text : null);
/** Another verse's segment, normalised as the rules have had it (segmentElsewhere). */
const normaliseStrictOrNull = (x: Spanned | null): string | null => (x ? normaliseStrict(spanFree(x).text) : null);
/** A segment's takhrij spans must each be one «[…]» of its text. */
export function takhrijErrors(seg: Pick<Segment, 'id' | 'text' | 'takhrij'>): string[] {
  // a takhrij: one «[…]» (one more inside it at most); a lead-in: one line, its brackets so too
  const bracket = /^\[[^[\]\n]*(\[[^[\]\n]*\][^[\]\n]*)*\]$/;
  const lead = /^(?=\S)(?:[^[\]\n]|\[[^[\]\n]*(\[[^[\]\n]*\][^[\]\n]*)*\])*(?<=\S)$/;
  return (seg.takhrij ?? [])
    .filter((t) => !(t.start >= 0 && t.end <= seg.text.length && (t.replaces ? lead : bracket).test(seg.text.slice(t.start, t.end))))
    .map((t) => `sources: ${seg.id} takhrij ${t.start}–${t.end} is not ${t.replaces ? 'one line with its «[…]» closed' : 'one «[…]»'}`);
}

/**
 * The knowledge layer's point fields each belong to one kind (spec §2.2): al-Muharrar's verdict to a reason point, a
 * ruling topic to a ruling (a ruling lesson; a lesson where the scholars disagree on a ruling; or a points-section point
 * on a ruling its verse's lessons do not give, D99 audit), the «لم يسمّه القرآن» fold to a disagreement. Structural, like
 * a disagreement without views.
 */
export function kindErrors(sections: (readonly [string, Point[]])[]): string[] {
  const out: string[] = [];
  for (const [name, list] of sections)
    list.forEach((p, i) => {
      if (p.reason && p.kind !== 'reason') out.push(`${name}[${i}]: reason (al-Muharrar's verdict) is only for a point of kind 'reason', not '${p.kind}'`);
      if (p.topic && p.kind !== 'ruling' && !(name === 'lessons' && p.kind === 'disagreement') && name !== 'points')
        out.push(`${name}[${i}]: topic is only for a ruling: a lesson of kind 'ruling' or 'disagreement', or a point; not this '${p.kind}'`);
      if (p.unnamed && p.kind !== 'disagreement')
        out.push(`${name}[${i}]: unnamed (the «لم يسمّه القرآن» fold) is only for a point of kind 'disagreement', not '${p.kind}'`);
    });
  return out;
}

type Quran = { s: number; verses: { key: string; words: { p: number; dk: string; end?: true }[] }[] };
const quranCache = new Map<number, Quran>();
async function quran(s: number): Promise<Quran> {
  let q = quranCache.get(s);
  if (!q) {
    q = JSON.parse(await readFile(path.join(contentDir, 'quran', `surah-${s}.json`), 'utf8')) as Quran;
    quranCache.set(s, q);
  }
  return q;
}
/** The verse's words (Digital Khatt), without the verse-end mark; null when the verse or its surah is unknown. */
async function verseWords(key: string): Promise<string[] | null> {
  const [s] = key.split(':').map(Number) as [number];
  try {
    const q = await quran(s);
    const vv = q.verses.find((x) => x.key === key);
    return vv ? vv.words.filter((w) => !w.end).map((w) => w.dk) : null;
  } catch {
    return null;
  }
}
async function wordCount(key: string): Promise<number | null> {
  return (await verseWords(key))?.length ?? null;
}

/** A surah introduction ("2:intro"): content/surahs/{s}.json against content/sources/{s}/intro.json. */
export type GateResult = { key: string; pass: boolean; errors: string[]; warnings: string[]; issues: Issue[] };
const failed = (key: string, errors: string[]): GateResult => ({ key, pass: false, errors, warnings: [], issues: [] });

/**
 * The full Ibn Kathir text an `ibn-kathir:*` segment was cut from: its tafsir.app entry and the next one
 * (unit 1:7 also holds the head of entry 2:1). Null when the downloaded sources are not on this machine.
 */
const ikFull = new Map<string, Promise<string[] | null>>();
function ibnKathirFull(segId: string): Promise<string[] | null> {
  let hit = ikFull.get(segId);
  if (!hit) {
    hit = (async () => {
      const m = /^ibn-kathir:(?:intro:(\d+)|(\d+):(\d+))$/.exec(segId);
      if (!m) return null;
      const s = Number(m[1] ?? m[2]);
      const a = m[1] ? 1 : Number(m[3]);
      try {
        const e = await tafsirApp('ibn-katheer', s, a);
        if (!e) return null;
        const end = Math.max(e.end, a);
        const next = end < verseCounts[s - 1]! ? await tafsirApp('ibn-katheer', s, end + 1) : s < 114 ? await tafsirApp('ibn-katheer', s + 1, 1) : null;
        return [e.text, ...(next ? [next.text] : [])];
      } catch {
        return null;
      }
    })();
    ikFull.set(segId, hit);
  }
  return hit;
}

/** The person cards, read once: holders are checked against them (rules.ts, holder-quran-figure). */
let peopleCards: Promise<Card[]> | undefined;
const people = () => (peopleCards ??= readFile(path.join(contentDir, 'people.json'), 'utf8').then((x) => JSON.parse(x) as Card[]));

/** The cards a name mark may name (D92): people by id, groups and places with their kind before the id. */
let nameCards: Promise<Set<string>> | undefined;
const nameIds = () =>
  (nameCards ??= Promise.all(
    (['people', 'communities', 'places'] as const).map((f) =>
      readFile(path.join(contentDir, `${f}.json`), 'utf8').then(
        (x) => (JSON.parse(x) as { id: string }[]).map((c) => (f === 'people' ? c.id : `${f === 'places' ? 'place' : 'community'}:${c.id}`)),
        () => [],
      ),
    ),
  ).then((lists) => new Set(lists.flat())));

/**
 * Content as the rules read it: its name marks checked once here, then taken out, so every rule sees the words as
 * written (a name mark is a link, not words).
 */
async function unmarkedContent(raw: unknown, errors: string[]): Promise<unknown> {
  errors.push(...nameMarkErrors(raw, await nameIds(), '', fiveAuthorIds(await people())));
  return withoutNameMarks(raw);
}

/** The glossary's entries (content/glossary.json, D92), read once: the groups a holder may name, and the terms. */
let glossaryTerms: Promise<Term[]> | undefined;
const glossaryEntries = () =>
  (glossaryTerms ??= readFile(path.join(contentDir, 'glossary.json'), 'utf8').then(
    (x) => JSON.parse(x) as Term[],
    () => [],
  ));
/** The glossary's term ids: a term mark may name one of them. */
const glossary = async () => new Set((await glossaryEntries()).map((t) => t.id));

/** The stories' ranges (content/stories.json, the knowledge layer's; none yet until WP A6), read once. */
let storyRanges: Promise<RulesContext['stories']> | undefined;
const stories = () =>
  (storyRanges ??= readFile(path.join(contentDir, 'stories.json'), 'utf8').then(
    (x) => JSON.parse(x) as RulesContext['stories'],
    () => [],
  ));

/**
 * The raw sources (outside the repo, `TIBYAN_SOURCES`) that two checks need: the full Ibn Kathir text, which settles
 * holder-weak-chain across al-Yasir's cuts (without it that rule only warns), and al-Yasir's page text, for the
 * print check (skipped without it). Everything else runs from the repo alone.
 */
const fullTextAvailable = existsSync(path.join(sourcesDir, 'tafsirapp', 'ibn-katheer'));

/** Run the content rules and split their issues into errors and warnings. */
async function rules(
  content: RulesContent,
  segText: (id: string) => Promise<string | null> | string | null,
  errors: string[],
  warnings: string[],
  verse?: string[],
  names?: ReadonlyMap<string, Marked[]>,
) {
  const issues = await checkRules(content, {
    segText,
    fullText: fullTextAvailable ? ibnKathirFull : undefined,
    people: await people(),
    verseWords: verse,
    stories: await stories(),
    names,
    glossary: await glossaryEntries(),
  });
  // a warning read and cleared (cleared.ts) is dropped while it still reads as it did; an entry that matches nothing
  // here any more is reported, to be removed
  for (const i of issues) if (!isCleared(content.key, i)) (i.level === 'error' ? errors : warnings).push(formatIssue(i));
  if (content.key)
    for (const c of staleClears(content.key, issues))
      warnings.push(`${c.where}: [${c.rule}] cleared in pipeline/check/cleared.ts, but no such warning arises now: remove the entry: «${c.text}»`);
  return issues;
}

async function checkIntro(key: string): Promise<GateResult> {
  const s = key.split(':')[0]!;
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(path.join(contentDir, 'surahs', `${s}.json`), 'utf8'));
  } catch (e) {
    return failed(key, [`cannot read content: ${(e as Error).message}`]);
  }
  const errors: string[] = [];
  const names = namesByText(raw);
  raw = await unmarkedContent(raw, errors);
  const parsed = v.safeParse(SurahIntro, raw);
  if (!parsed.success)
    return failed(
      key,
      parsed.issues.slice(0, 20).map((i) => `schema: ${v.getDotPath(i) ?? ''} ${i.message}`),
    );
  const c = parsed.output;
  if (String(c.surah) !== s) errors.push(`surah ${c.surah} != ${s}`);
  if (c.status === 'ready' && c.points.length === 0) errors.push('ready but no points');
  const sources = JSON.parse(await readFile(path.join(contentDir, 'sources', s, 'intro.json'), 'utf8')) as { segments: VerseSources['segments'] };
  const segById = new Map(sources.segments.map((x) => [x.id, x as Spanned]));
  errors.push(...(await sourceErrors(sources.segments)));
  errors.push(...kindErrors([['points', c.points]]));
  const sentences: { where: string; s: Sentence }[] = [];
  const inline: [string, string][] = [];
  c.points.forEach((p, i) => {
    if (p.reason) sentences.push({ where: `points[${i}].reason`, s: { text: 'reason', cites: [p.reason.cite] } });
    inline.push([`points[${i}].q`, p.q]);
    p.views?.forEach((vw, k) => inline.push([`points[${i}].views[${k}].label`, vw.label]));
    p.sentences.forEach((x, j) => sentences.push({ where: `points[${i}].sentences[${j}]`, s: x }));
    p.views?.forEach((vw, k) => vw.sentences.forEach((x, j) => sentences.push({ where: `points[${i}].views[${k}].sentences[${j}]`, s: x })));
  });
  for (const [where, text] of inline) await checkInline(where, text, errors);
  // an introduction has no terms of its own: a term mark opens the glossary's entry
  await checkSentences(sentences, segById, null, await glossary(), errors);
  const warnings: string[] = [];
  const segRaw = new Map(sources.segments.map((x) => [x.id, spanFree(x).text]));
  const issues = await rules({ points: c.points }, (id) => segRaw.get(id) ?? null, errors, warnings, undefined, names);
  return { key, pass: errors.length === 0, errors, warnings, issues };
}

const QURAN_TOKEN = /⟦(\d+):(\d+)(?::(\d+)(?:-(\d+))?)?⟧/g;
/** Quran tokens point to real words, and no Quran is hand-typed: for any AI text (sentences, headings, labels). */
async function checkInline(where: string, text: string, errors: string[]) {
  if (/[﴿﴾]/.test(text)) errors.push(`${where}: hand-typed Quran (﴿﴾) — use ⟦s:a:w-w⟧ tokens`);
  for (const m of text.matchAll(QURAN_TOKEN)) {
    const n = await wordCount(`${m[1]}:${m[2]}`);
    const from = m[3] ? Number(m[3]) : null;
    const to = m[4] ? Number(m[4]) : from;
    if (n == null) errors.push(`${where}: token ${m[0]} → no such verse`);
    else if (from != null && (from < 1 || to! > n || from > to!)) errors.push(`${where}: token ${m[0]} → words out of range (1–${n})`);
  }
}

/** A word's letter skeleton: loose-normalised with every alif and alif maqsura dropped, so the mushaf's
 *  spellings without an alif («الثمرت», «أصبعهم», «رَٰجِعُونَ») match the same words typed in modern spelling. */
function skeleton(text: string): string {
  // a waw carrying a dagger alif is the mushaf's way of writing a long a («ٱلصَّلَوٰةَ», «ٱلرِّبَوٰٓا۟»): drop it like an alif
  const plain = text.replace(/و(?=[\u064b-\u065f\u06d6-\u06ed]*\u0670)/g, '');
  return normaliseLoose(plain).replace(/[اى]/g, '').replace(/ +/g, ' ').trim();
}
/** How many words in a row make typed Quran: fewer would flag common phrases («إن الله»). */
const TYPED_RUN = 4;
/** Runs of TYPED_RUN Quran words (loose), from this verse and the three either side, read across verse ends. */
async function quranGrams(key: string): Promise<Set<string>> {
  const [s, a] = key.split(':').map(Number) as [number, number];
  const q = await quran(s);
  const words = q.verses
    .filter((x) => Math.abs(Number(x.key.split(':')[1]) - a) <= 3)
    .flatMap((x) => (x.words as { dk?: string; end?: true }[]).filter((w) => !w.end && w.dk).map((w) => skeleton(w.dk!)))
    .filter(Boolean);
  const out = new Set<string>();
  for (let i = 0; i + TYPED_RUN <= words.length; i++) out.add(words.slice(i, i + TYPED_RUN).join(' '));
  return out;
}
/** Longer runs are typed Quran from anywhere in the mushaf: six words in a row are never a chance match. */
const TYPED_RUN_FAR = 6;
let farGrams: Set<string> | null = null;
async function quranGramsFar(): Promise<Set<string>> {
  if (farGrams) return farGrams;
  const out = new Set<string>();
  for (let s = 1; s <= 114; s++) {
    const words = (await quran(s)).verses
      .flatMap((x) => (x.words as { dk?: string; end?: true }[]).filter((w) => !w.end && w.dk).map((w) => skeleton(w.dk!)))
      .filter(Boolean);
    for (let i = 0; i + TYPED_RUN_FAR <= words.length; i++) out.add(words.slice(i, i + TYPED_RUN_FAR).join(' '));
  }
  return (farGrams = out);
}
/** «:» kept through normaliseLoose as a word of its own (it keeps only letters and digits) */
const COLON_WORD = 'نقطتاننقطتان';
/** a «…» quote, kept through normaliseLoose as a word of its own */
const QUOTE_WORD = 'اقتباسمقتبس';
const ORDINAL = '(?:الاول|الثاني|الثالث|الرابع|الاخير)';
/** «رجّح الطبري الأول», «وردّ الطبري الثاني», «القول الثاني», «على الأول», «القولين الأولين», «قولين آخرين»,
 *  «القول الآخر», «قولًا آخر», «احتمالًا آخر», «الوجه الآخر», «في الثاني», «أحد القولين/الوجهين», «الأقوال الأخرى»,
 *  «في الرواية/القراءة الأخرى»: a view pointed to by its place in a list, or as "the other one" (reader red-team).
 *  Fine: a plain count («قولان», «أقوال», «وجهين»); a list item stated right after it («والقول الثاني: …»,
 *  «القراءة الأخرى «…»»); a list stated earlier in the sentence («قولين: …، وقرّب الأول»). Quotes («…») are the
 *  scholar's own words and are left alone. */
const escapeRe = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const countedViewRe = (names: string[]) =>
  new RegExp(
    [
      ` (?:[وف]?(?:رجح|اختار|اختيار)\\S*(?: \\S+){0,2}? (?:القول )?|[وف]?(?:القول|الراي|المعني|الوجه) )${ORDINAL}`,
      // «ضعّف مجاهد الثاني»: the scholar is a name the sentence marks, one of the five tafsir authors (never marked), or a
      // name of the shape «ابن …» or «ال…ي» (D92: the marks, not a list of the names met so far)
      ` [وف]?(?:قرب|رد|ضعف|صحح|قوي|استبعد|انكر)(?: (?:ابن \\S+|ال\\S+ي|${[...FIVE_AUTHORS, ...names].map((n) => escapeRe(normaliseLoose(n))).join('|')}))? (?:القول )?${ORDINAL}`,
      ` [وف]?علي (?:القول )?${ORDINAL}`,
      ` [وفب]?(?:القولين|الوجهين) الاولين`,
      ' قولين اخرين',
      ' [وف]?(?:القول|الوجه) الاخر',
      ' [وف]?(?:قولا?|احتمالا?) اخر',
      ' [وف]?في الثاني',
      ' [وف]?(?:علي )?احد (?:القولين|الوجهين)',
      ' [وفب]?الاقوال الاخري',
      ' [وف]?(?:في |علي )?(?:الروايه|القراءه) الاخري',
    ]
      .map((x) => `${x}(?= |$)`)
      .join('|'),
    'g',
  );
const COUNTED_VIEW = countedViewRe([]);
/** a count, then a few words and «:»: the list is stated in the sentence */
const LIST_STATED = new RegExp(
  ` [وفب]?(?:قولان|قولين|وجهان|وجهين|معنيان|معنيين|امران|امرين|اقوال|احتمالان|احتمالين|روايتان|روايتين|قراءتان|قراءتين)(?: \\S+){0,3} ${COLON_WORD}(?= )`,
);
/** `names`: the people the sentence marks, as written. */
export function countedView(text: string, names: string[] = []): string | null {
  const l = ` ${normaliseLoose(text.replace(/«[^»]*»/g, ` ${QUOTE_WORD} `).replace(/:/g, ` ${COLON_WORD} `))} `;
  for (const m of l.matchAll(names.length ? countedViewRe(names) : COUNTED_VIEW)) {
    const after = l.slice(m.index + m[0].length);
    if (after.startsWith(` ${COLON_WORD} `) || after.startsWith(` ${QUOTE_WORD} `)) continue;
    if (LIST_STATED.test(l.slice(0, m.index + 1))) continue;
    return m[0].trim();
  }
  return null;
}
/** A view's or point's first sentence opening «وفي رواية أخرى…»: it points back to a report the reader may not
 *  have met (reader red-team). Inside a view, after its first report, it is fine. */
export function otherReportOpening(text: string): string | null {
  const m = ` ${normaliseLoose(text)} `.match(/^ [وف]?في روايه اخري(?= )/);
  return m ? m[0].trim() : null;
}
/** A summary that counts the views («قولان», «أقوال», «أكثر من قول», «اختلف العلماء/المفسرون») without saying what
 *  any is (reader red-team). The views count as named by «قيل», «أي:», a ⟦token⟧ and its meaning («⟦…⟧: …»,
 *  «⟦…⟧ أي/يعني/بمعنى/هو…»), «رجّح/اختار … أنّ…» or «… قول من قال», «منها:» / «منها أنّ…», «الصحيح/أصحها عند»;
 *  or, after the count, by «:» and three words or more, by «هل … أم», or by «أم»/«أو» between two clauses.
 *  Returns the count words, or null. A summary names only a disagreement on the core meaning (writer.md). */
const SUMMARY_COUNT = / (?:[وف]?اكثر من قول|[وفب]?(?:قولان|قولين|وجهان|وجهين)|[وفب]?اقوال|[وف]?اختلف (?:العلماء|المفسرون))(?= |$)/;
const VIEW_NAMED =
  / (?:[وف]?قيل|[وف]?(?:رجح|ارجح|الراجح|اختار|المختار)\S*(?: \S+){0,4}? (?:ان|انه|انها|انهما|انهم|انهن|قول من قال)|منها (?:ان|انه|انها|انهم)|[وف]?(?:الصحيح|اصحها|اصح) عند)(?= |$)/;
const TOKEN_MEANING = /⟦[^⟧]+⟧\s*(?::|،?\s*(?:أي|يعني|بمعنى|هو|هي|هم|هما)(?=[\s،:]))/;
export function countedSummary(text: string): string | null {
  const own = text.replace(/«[^»]*»/g, ' ');
  if (/(?:^|[\s،(])أي\s*:/.test(own) || /منها\s*:/.test(own) || TOKEN_MEANING.test(own)) return null;
  const l = ` ${normaliseLoose(own.replace(/⟦[^⟧]*⟧/g, ' رمز ').replace(/:/g, ` ${COLON_WORD} `))} `;
  const m = SUMMARY_COUNT.exec(l);
  if (!m) return null;
  if (VIEW_NAMED.test(l.replaceAll(` ${COLON_WORD}`, ''))) return null;
  const after = l
    .slice(m.index + m[0].length)
    .split(' ')
    .filter(Boolean);
  const colon = after.indexOf(COLON_WORD);
  if (colon >= 0 && after.slice(colon + 1).filter((w) => w !== COLON_WORD).length >= 3) return null;
  const words = after.filter((w) => w !== COLON_WORD);
  const hal = words.findIndex((w) => w === 'هل' || w === 'وهل');
  if (hal >= 0 && words.slice(hal + 1).includes('ام')) return null;
  if (words.some((w, i) => (w === 'ام' || w === 'او') && i > 0 && i < words.length - 1)) return null;
  return m[0].trim();
}
/** al-Samarra'i's reasoning must read as his, not as Tibyan's own fact (S20 check, red-team): a sentence that stands
 *  on his cites alone names him or opens with «وذكر», «وعنده» or «ويرى» (after a sentence that names him). When
 *  al-Tabari, Ibn Kathir, al-Sa'di or Ibn 'Uthaymin also back it, the claim stands on them and his cite is extra
 *  support. Who he is the sentence's marks say (D92): it marks the card of the author of the books it cites
 *  («⟦n:samarrai⟧السامرائي⟦/n⟧», or «فاضل السامرائي»), never his name found by its words. */
const SPEAKER_OPENING = new RegExp(`^(?:${['وذكر', 'وعنده', 'ويرى'].map((w) => normaliseLoose(w)).join('|')}) `);
/** `authorMarked`: the sentence marks the card of its cited books' author. */
export function namesSpeaker(text: string, authorMarked = false): boolean {
  const l = normaliseLoose(text.replace(/⟦\/?t(?::[a-z0-9-]+)?⟧/g, ''));
  return authorMarked || SPEAKER_OPENING.test(`${l} `);
}
/** A sentence whose every cite is al-Samarra'i's and which does not name him: `marks`, the people it marks. */
export const unnamedSamarrai = (x: Pick<Sentence, 'text' | 'cites'>, marks: Marked[] = [], cards: Card[] = []): boolean =>
  x.cites.length > 0 &&
  x.cites.every((c) => c.seg.startsWith('samarrai-')) &&
  !namesSpeaker(
    x.text,
    marks.some((m) => x.cites.some((c) => bookAuthors(c.seg.split(':')[0]!, cards).has(m.id))),
  );
/** The first run of Quran words typed in the app's own text (tokens and term markup taken out), or null:
 *  four words from this verse and its neighbours, or six from anywhere in the mushaf. */
function typedQuran(text: string, grams: Set<string>, far: Set<string>): string | null {
  for (const part of text.replace(/⟦\/?t(?::[a-z0-9-]+)?⟧/g, '').split(/⟦[^⟧]*⟧/)) {
    const w = skeleton(part).split(' ').filter(Boolean);
    for (let i = 0; i + TYPED_RUN <= w.length; i++) {
      const g = w.slice(i, i + TYPED_RUN).join(' ');
      if (grams.has(g)) return g;
      const g6 = w.slice(i, i + TYPED_RUN_FAR).join(' ');
      if (i + TYPED_RUN_FAR <= w.length && far.has(g6)) return g6;
    }
  }
  return null;
}

/** Quotes: whole statements, not fragments, and not pasted passages. */
const QUOTE_WORDS: [number, number] = [3, 40];

/** Segments of other verses of the same surah, for a cite that points there (e.g. al-Tabari's view on the basmala at 1:3). */
const otherVerseSegs = new Map<string, Segment | null>();
async function segmentElsewhere(id: string, surah: string): Promise<Segment | null> {
  if (otherVerseSegs.has(id)) return otherVerseSegs.get(id)!;
  const m = /^[a-z-]+:(\d+):(\d+)$/.exec(id);
  let seg: Segment | null = null;
  if (m && m[1] === surah) {
    try {
      const src = JSON.parse(await readFile(path.join(contentDir, 'sources', m[1]!, `${m[2]}.json`), 'utf8')) as VerseSources;
      seg = src.segments.find((x) => x.id === id) ?? null;
    } catch {
      /* no such verse file */
    }
  }
  otherVerseSegs.set(id, seg);
  return seg;
}

/** A hadith's collection or grade, or Ibn Kathir's verdict on a report («رواه مسلم», «في الصحيحين», «إسناده صحيح», «من الإسرائيليات»). */
async function checkSentences(
  sentences: { where: string; s: Sentence }[],
  segById: Map<string, Spanned>,
  myWords: number | null,
  termIds: Set<string>,
  errors: string[],
  surah?: string,
) {
  for (const { where, s: sen } of sentences) {
    await checkInline(where, sen.text, errors);
    for (const m of sen.text.matchAll(/⟦t:([a-z0-9-]+)⟧/g)) if (!termIds.has(m[1]!)) errors.push(`${where}: term ${m[1]} not defined here or in the glossary`);
    const opens = (sen.text.match(/⟦t:/g) ?? []).length;
    const closes = (sen.text.match(/⟦\/t⟧/g) ?? []).length;
    if (opens !== closes) errors.push(`${where}: unbalanced term tokens`);
    if (sen.words && (myWords == null || sen.words[0] < 1 || sen.words[1] > myWords || sen.words[0] > sen.words[1]))
      errors.push(`${where}: words ${sen.words} out of range (1–${myWords ?? 0})`);
    for (const [j, cite] of sen.cites.entries()) {
      if (cite.full) {
        errors.push(
          `${where}.cites[${j}]: a cite to Ibn Kathir's full text; D82 withdrew them: cite «اليسير في اختصار تفسير ابن كثير» (the ibn-kathir segment or its takhrij) or another book`,
        );
        continue;
      }
      const seg = segById.get(cite.seg) ?? (surah ? await segmentElsewhere(cite.seg, surah) : null);
      if (!seg) {
        errors.push(`${where}.cites[${j}]: unknown segment ${cite.seg}`);
        continue;
      }
      const wrong = quoteError(seg, cite.seg, cite.quote);
      if (wrong) errors.push(`${where}.cites[${j}]: ${wrong}`);
    }
  }
}

export async function checkVerse(key: string): Promise<GateResult> {
  if (key.endsWith(':intro')) return checkIntro(key);
  const [s, a] = key.split(':');
  const errors: string[] = [];
  let raw: unknown;
  try {
    raw = JSON.parse(await readFile(path.join(contentDir, 'verses', s!, `${a}.json`), 'utf8'));
  } catch (e) {
    return failed(key, [`cannot read content: ${(e as Error).message}`]);
  }
  const names = namesByText(raw);
  raw = await unmarkedContent(raw, errors);
  const parsed = v.safeParse(VerseContent, raw);
  if (!parsed.success) {
    return failed(
      key,
      parsed.issues.slice(0, 20).map((i) => `schema: ${v.getDotPath(i) ?? ''} ${i.message}`),
    );
  }
  const c = parsed.output;
  if (c.key !== key) errors.push(`key ${c.key} != ${key}`);
  const sources = JSON.parse(await readFile(path.join(contentDir, 'sources', s!, `${a}.json`), 'utf8')) as VerseSources;
  const segs = new Map(sources.segments.map((x) => [x.id, x]));
  const segById = new Map<string, Spanned>(segs);
  errors.push(...(await sourceErrors(sources.segments)));
  const myWords = (await wordCount(key))!;

  const sentences: { where: string; s: Sentence }[] = [];
  const inline: [string, string][] = [];
  c.summary.forEach((x, i) => sentences.push({ where: `summary[${i}]`, s: x }));
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons],
    ['eloquence', c.eloquence],
  ] as const) {
    list.forEach((p, i) => {
      inline.push([`${name}[${i}].q`, p.q]);
      p.views?.forEach((vw, k) => inline.push([`${name}[${i}].views[${k}].label`, vw.label]));
      p.sentences.forEach((x, j) => sentences.push({ where: `${name}[${i}].sentences[${j}]`, s: x }));
      p.views?.forEach((vw, k) => vw.sentences.forEach((x, j) => sentences.push({ where: `${name}[${i}].views[${k}].sentences[${j}]`, s: x })));
      if (p.kind === 'disagreement' && !p.views) errors.push(`${name}[${i}]: disagreement without views`);
    });
  }
  errors.push(
    ...kindErrors([
      ['points', c.points],
      ['lessons', c.lessons],
      ['eloquence', c.eloquence],
    ]),
  );
  // the knowledge layer's cited fields: al-Muharrar's verdict quotes its segment exactly, as every cite does (D34); a
  // who line is a sentence of the app's like any other (its gate rules: rules.ts who-line)
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons],
    ['eloquence', c.eloquence],
  ] as const)
    list.forEach((p, i) => p.reason && sentences.push({ where: `${name}[${i}].reason`, s: { text: 'reason', cites: [p.reason.cite] } }));
  c.who?.forEach((w, i) => w.line && sentences.push({ where: `who[${i}].line`, s: w.line }));
  c.connections.previous?.forEach((x, i) => sentences.push({ where: `connections.previous[${i}]`, s: x }));
  c.connections.verses.forEach((l, i) => l.note && sentences.push({ where: `connections.verses[${i}].note`, s: l.note }));
  c.terms.forEach((t, i) => t.definition.forEach((x, j) => sentences.push({ where: `terms[${i}].definition[${j}]`, s: x })));

  if (c.status === 'ready' && c.summary.length === 0) errors.push('ready but no summary');
  if (c.status === 'ready' && c.points.length === 0) errors.push('ready but no points');

  const termIds = new Set([...c.terms.map((t) => t.id), ...(await glossary())]);
  // Duplicate keys crash keyed lists in the app (redteam-app #7)
  for (const [what, ids] of [
    ['connections.verses key', c.connections.verses.map((l) => l.key)],
    ['term id', c.terms.map((t) => t.id)],
  ] as const) {
    const seen = new Set<string>();
    for (const id of ids) {
      if (seen.has(id)) errors.push(`duplicate ${what}: ${id}`);
      seen.add(id);
    }
  }
  for (const [where, text] of inline) await checkInline(where, text, errors);
  await checkSentences(sentences, segById, myWords, termIds, errors, s);
  for (const [i, h] of c.hardWords.entries()) {
    if (h.words[0] < 1 || h.words[1] > myWords || h.words[0] > h.words[1]) errors.push(`hardWords[${i}]: words out of range`);
  }
  const warnings: string[] = [];
  const grams = await quranGrams(key);
  const far = await quranGramsFar();
  for (const [where, text] of [...inline, ...sentences.map(({ where, s: x }) => [where, x.text] as [string, string])]) {
    const hit = typedQuran(text, grams, far);
    if (hit) warnings.push(`${where}: Quran typed as text («${hit}»): show it as a ⟦s:a:w-w⟧ token`);
  }
  for (const [where, text] of [...inline, ...sentences.map(({ where, s: x }) => [where, x.text] as [string, string])]) {
    const hit = countedView(
      text,
      (names.get(text) ?? []).filter(isPerson).map((m) => m.form),
    );
    if (hit) warnings.push(`${where}: a view named by its number («${hit}»): say what the view is, the reader hasn't met the list yet`);
  }
  c.summary.forEach((x, i) => {
    if (countedSummary(x.text))
      warnings.push(
        `summary[${i}]: the views are counted, not named: name the views if the disagreement is on the core meaning; otherwise drop the clause, since its point holds it`,
      );
  });
  const cards = await people();
  for (const { where, s: x } of sentences)
    if (unnamedSamarrai(x, names.get(x.text), cards))
      warnings.push(
        `${where}: cites al-Samarra'i but does not name him: write «⟦n:samarrai⟧السامرائي⟦/n⟧», or open with «وذكر…», «وعنده…» or «ويرى…» after a sentence that names him`,
      );
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons],
    ['eloquence', c.eloquence],
  ] as const)
    list.forEach((p, i) =>
      [
        { where: `${name}[${i}]`, first: p.sentences[0] },
        ...(p.views ?? []).map((vw, k) => ({ where: `${name}[${i}].views[${k}]`, first: vw.sentences[0] })),
      ].forEach(({ where, first }) => {
        const hit = first && otherReportOpening(first.text);
        if (hit)
          warnings.push(
            `${where}.sentences[0]: opens with «${hit}», pointing back to a report the reader may not have met: say whose report it is and what it says`,
          );
      }),
    );
  const issues = await rules(
    c,
    async (id) => segText(segs.get(id)) ?? normaliseStrictOrNull(await segmentElsewhere(id, s!)),
    errors,
    warnings,
    (await verseWords(key)) ?? undefined,
    names,
  );
  return { key, pass: errors.length === 0, errors, warnings, issues };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const keys = process.argv.slice(2);
  const skipped = [
    ...(printCheckAvailable() ? [] : ['the print check (al-Yasir page text)']),
    ...(fullTextAvailable ? [] : ['settling holder-weak-chain (full Ibn Kathir text): it only warns']),
  ];
  if (skipped.length) console.error(`raw sources not found at ${sourcesDir}; skipped: ${skipped.join('; ')}`);
  let ok = true;
  for (const k of keys) {
    const r = await checkVerse(k);
    if (!r.pass) ok = false;
    const { issues: _issues, ...shown } = r;
    console.log(JSON.stringify(shown));
  }
  process.exit(ok ? 0 : 1);
}
