// Content rules for the scripted gate, from the content red-team (its
// recurring classes A, B, F, G, and the UX red-team's U0). Each catches an error class the writer and
// the checker model let through, mechanically:
//   excluded-author      a cite into Ibn Kathir / al-Muharrar where an excluded author speaks (class A, D30, D56, D62, D63)
//   excluded-named       an excluded author named in the app's own text (class A, D56)
//   vague-name           «صاحب المحرر», «صاحب السراج»: an author named by his book (any of books.ts) (D75: name people)
//   holder-group         a holder that opens no person card and no glossary group, or an excluded author (class G)
//   holder-duplicate     one person listed twice in a view under two names his card knows (class G)
//   holder-unsupported   a holder no cite of the view names (class G; warning)
//   holder-weak-chain    a holder named only through al-Tabari reports with a weak or broken chain (al-'Awfi,
//                        Bishr/al-Dahhak or Ibn Jurayj to Ibn 'Abbas; «حُدِّثت عن» for anyone)
//   holder-quran-figure  a holder whose name opens only a Quran figure's card («إبراهيم» for al-Nakha'i)
//   named-weak-chain     a man named in a sentence («قال X», «رُوي عن X») whose every route there is a weak chain
//                        (warning: a sentence may name him for a report it then rejects)
//   hadith-unsourced     the Prophet ﷺ quoted with no collection or grading (class B, D46)
//   quote-drops-attribution  a cite quote cut right after «يقولون:», «زعمت الأشاعرة», «فإن قيل:» or right before «وهذا
//                        باطل»: shown alone on tap, a view the scholar refutes reads as his own (warning)
//   hadith-own-grade     the Prophet ﷺ quoted, graded only in Tibyan's own voice («ثبت عن النبي ﷺ»; warning)
//   reading-frame        «وفي قراءة أخرى» for a codex or irregular reading (class F, D63)
//   paraphrase-as-quote  «قال X:» followed by words that are not X's (U0)
//   allah-speech         «قال الله:» followed by anything but a Quran token (U0, D37)
//   narrowed-power       «على ما يشاء قدير» narrows «على كل شيء قدير» (creed)
//   attribute-tawil      an attribute of Allah explained away in Tibyan's own words or word meanings: «مجاز», «استعارة»,
//                        «استولى» for استوى, «اليد: القدرة», «الرحمة: إرادة الإنعام», «يأتي أمره» for 2:210 (creed, D64)
//   short-book-name, book-logic, vague-label  plain wording (plain.md; warnings): a bare «الميسر»/«اليسير», the
//                        book's compressed reasoning («من جهة», «أعم من»), a label that only names a category
//   eloquence-too-long   an eloquence answer, or a view of one, of more than three short sentences (warning; D86)
// The knowledge layer (D85), each an error the spec names starting as a warning
// until its switch in LAYER_ERRORS is turned on:
//   bare-term            a field term (the glossary's `forms`; «المخاطَب», «المبهم») in a heading, a label or a who line;
//                        in a sentence, unmarked and unexplained in the verse up to there (a warning)
//   reason-verdict       a reason point without al-Muharrar's cited verdict, or a verdict its quote or heading refutes
//   who-line             a who/what line that does not restate its cited point in its fixed frame (a repeat of the
//                        summary: a warning)
//   detail-in-summary    «وقيل» in the summary, or the summary reporting an unnamed identification or a Jewish or
//                        Christian report
//   unnamed-fold         an identity question with many views, or a view from Wahb or Ka'b, not folded (warning)
//   unnamed-lead         a folded «لم يسمّه القرآن» point without its lead, or with the lead also a view
//   isr-phrase           a report from the books of the Jews and Christians without its mark or a verdict
//   isr-holder           a view of Wahb's or Ka'b's alone, or their account, without the mark (warning)
//   isr-yasir            a marked report not from al-Yasir (D47 as amended by D85)
//   isr-wording          a verdict on such a report not in the agreed form (warning)
//   list-mark            a «فهرس» mark its point does not bear out
//   topic-required       a ruling without its topic («أحكام أخرى» warns)
//   conflict-mark, conflict-heading  the conflict mark off a lesson that compares two texts; an al-Shinqiti point whose
//                        heading does not say «يُجمع بين» (warning)
//   compares-mark        `compares` off a wording point, or naming a verse the point does not quote, or its own
//   prayer-span          a prayer's words outside the verse, or a prayer no quote at its verse calls one («دعاء», «سأل»)
//   heading-judgment     a heading or view label that states a ruling or verdict its own quotes never say
//   device-named         a style label no quote of its point names (devices.ts NAMED), or «مناسبة ختام الآية» off the verse's end
// Pure functions: the verse's content in, issues out. Segment and full-text lookups are injected.
import { normaliseLoose, normaliseStrict, normaliseStrictMapped } from '../../src/lib/text/normalise.ts';
import { looseIndex } from '../lib/anchors.ts';
import { cardsByKey, holderNameKey, type Card } from '../tools/people-check.ts';
import { conflictPoint, foldWords, nameEnding, reconciles, verseQuestions } from '../../src/lib/content/lists.ts';
import { NAMED } from '../../src/lib/content/devices.ts';
import { withoutNameMarks } from '../../src/lib/content/tokens.ts';
import { bookById } from '../../src/lib/content/books.ts';

export type RuleId =
  | 'excluded-author'
  | 'excluded-named'
  | 'holder-group'
  | 'holder-duplicate'
  | 'holder-unsupported'
  | 'holder-weak-chain'
  | 'holder-quran-figure'
  | 'named-weak-chain'
  | 'hadith-unsourced'
  | 'hadith-own-grade'
  | 'reading-frame'
  | 'paraphrase-as-quote'
  | 'allah-speech'
  | 'narrowed-power'
  | 'role-scope'
  | 'quoted-source'
  | 'quote-drops-attribution'
  | 'vague-name'
  | 'reason-source'
  | 'hadith-uncollected'
  | 'too-long'
  | 'second-person'
  | 'first-person'
  | 'short-book-name'
  | 'book-logic'
  | 'vague-label'
  | 'count-said-twice'
  | 'refutes-unmarked'
  | 'heading-judgment'
  | 'device-named'
  | 'attribute-tawil'
  | 'eloquence-too-long'
  | 'bare-term'
  | 'reason-verdict'
  | 'who-line'
  | 'why-attribution'
  | 'detail-in-summary'
  | 'unnamed-fold'
  | 'unnamed-lead'
  | 'isr-phrase'
  | 'isr-holder'
  | 'isr-yasir'
  | 'isr-wording'
  | 'list-mark'
  | 'topic-required'
  | 'conflict-mark'
  | 'conflict-heading'
  | 'compares-mark'
  | 'prayer-span';
export const RULES: RuleId[] = [
  'excluded-author',
  'excluded-named',
  'holder-group',
  'holder-duplicate',
  'holder-unsupported',
  'holder-weak-chain',
  'holder-quran-figure',
  'named-weak-chain',
  'hadith-unsourced',
  'hadith-own-grade',
  'reading-frame',
  'paraphrase-as-quote',
  'allah-speech',
  'narrowed-power',
  'role-scope',
  'quoted-source',
  'quote-drops-attribution',
  'vague-name',
  'reason-source',
  'hadith-uncollected',
  'too-long',
  'second-person',
  'first-person',
  'short-book-name',
  'book-logic',
  'vague-label',
  'count-said-twice',
  'refutes-unmarked',
  'heading-judgment',
  'device-named',
  'attribute-tawil',
  'eloquence-too-long',
  'bare-term',
  'reason-verdict',
  'who-line',
  'why-attribution',
  'detail-in-summary',
  'unnamed-fold',
  'unnamed-lead',
  'isr-phrase',
  'isr-holder',
  'isr-yasir',
  'isr-wording',
  'list-mark',
  'topic-required',
  'conflict-mark',
  'conflict-heading',
  'compares-mark',
  'prayer-span',
];
/** Rules that only warn: too noisy to block a verse, but each hit is worth a look. */
const WARN_ONLY = new Set<RuleId>([
  'quote-drops-attribution',
  'holder-unsupported',
  'named-weak-chain',
  'hadith-own-grade',
  'hadith-uncollected',
  'too-long',
  'second-person',
  'first-person',
  'short-book-name',
  'book-logic',
  'vague-label',
  'count-said-twice',
  'refutes-unmarked',
  'eloquence-too-long',
  'unnamed-fold',
  'isr-holder',
  'isr-wording',
  'conflict-heading',
]);
/**
 * The knowledge layer's rules that the spec makes errors (D85; spec §5) start as warnings. Each is switched to an error
 * here when the authoring package that clears it has landed: after WP A1 for most, reason-verdict after A2,
 * topic-required after A4. One switch per rule, in this one place: the verse rules here and the card rules in cards.ts.
 * A rule's sub-case the spec makes a warning stays a warning when its rule is switched on.
 */
export type LayerRule =
  | 'bare-term'
  | 'reason-verdict'
  | 'who-line'
  | 'why-attribution'
  | 'detail-in-summary'
  | 'unnamed-lead'
  | 'isr-phrase'
  | 'isr-yasir'
  | 'list-mark'
  | 'topic-required'
  | 'conflict-mark'
  | 'prayer-span'
  | 'card-cites'
  | 'card-yasir'
  | 'card-unnamed'
  | 'card-source'
  | 'story-file'
  | 'place-file';
export const LAYER_ERRORS: Record<LayerRule, boolean> = {
  'bare-term': true,
  'reason-verdict': true,
  'who-line': true,
  // D88: on since the two passes naming each reason's scholar (why1, why2) landed
  'why-attribution': true,
  'detail-in-summary': true,
  'unnamed-lead': true,
  'isr-phrase': true,
  'isr-yasir': true,
  'list-mark': true,
  'topic-required': true,
  'conflict-mark': true,
  'prayer-span': true,
  'card-cites': true,
  'card-yasir': true,
  'card-unnamed': true,
  'card-source': true,
  'story-file': true,
  'place-file': true,
};
/** A rule's level: warning-only rules, layer rules not yet switched on, and a sub-case that only warns (`warn`). */
export const levelOf = (rule: RuleId | LayerRule, warn = false): 'error' | 'warning' =>
  warn || WARN_ONLY.has(rule as RuleId) || (rule in LAYER_ERRORS && !LAYER_ERRORS[rule as LayerRule]) ? 'warning' : 'error';

export type Issue = { rule: RuleId; level: 'error' | 'warning'; where: string; message: string; text: string };
export const formatIssue = (i: Issue) => `${i.where}: [${i.rule}] ${i.message}: «${i.text}»`;

// Structural types: the parts of the content schema these rules read.
type Cite = { seg: string; quote: string; full?: true };
type Sentence = { text: string; cites: Cite[]; isr?: true; refutes?: true };
type View = { label: string; holders: string[]; sentences: Sentence[]; isr?: true };
type Point = {
  q: string;
  kind?: string;
  sentences: Sentence[];
  views?: View[];
  reason?: { verdict: 'established' | 'not-established'; cite: Cite };
  unnamed?: 'm' | 'f';
  lists?: string[];
  topic?: string;
  device?: string[];
  against?: string;
  compares?: string[];
};
type Span = readonly [number, number];
export type RulesContent = {
  /** the verse key («2:210»), for the rules that depend on the verse */
  key?: string;
  summary?: Sentence[];
  points: Point[];
  lessons?: Point[];
  eloquence?: Point[];
  connections?: { previous?: Sentence[]; verses: { note?: Sentence }[] };
  terms?: { definition: Sentence[] }[];
  hardWords?: { text: string; gloss: string }[];
  /** the knowledge layer's who/what lines and prayer spans (spec §2.2) */
  who?: { kind: string; point: string; words?: Span; line?: Sentence }[];
  prayers?: { words: Span; point?: string }[];
};
export type RulesContext = {
  /** a segment's text (as stored, or strict-normalised), or null if unknown */
  segText: (id: string) => Promise<string | null> | string | null;
  /** the full Ibn Kathir text around an `ibn-kathir:*` segment (the tafsir.app entries it came from), or null */
  fullText?: (id: string) => Promise<string[] | null> | string[] | null;
  /** the person cards (content/people.json), to see which card a holder opens; the rule is skipped without them */
  people?: Card[];
  /** the verse's Quran words (Digital Khatt, without the verse-end mark), for prayer-span; skipped without them */
  verseWords?: string[];
  /** the stories' ranges (content/stories.json), for the story mark; none yet means a story mark has no story */
  stories?: { id: string; from: string; to: string }[];
  /** the names each text marks (people, groups, places), by the text with its name marks taken out (namesByText): the
   *  rules read content unmarked, so a rule that asks who a sentence names looks its marks up here (D92) */
  names?: ReadonlyMap<string, Marked[]>;
  /** the glossary's entries (content/glossary.json), for the groups a holder may name (`holders`) and the field terms
   *  and creed words the rules recognise (`forms`, `creed`; D92); a rule that needs them reads none without them */
  glossary?: Term[];
};

/** A glossary entry, as the rules read it. */
export type Term = { id: string; label: string; holders?: string[]; forms?: string[]; headingForms?: string[]; creed?: 'sect' | 'sunni' | 'term' };

/** A name a text marks: the card id (a person's, or «community:id», «place:id») and the words marked. */
export type Marked = { id: string; form: string };
/** Is this mark a person's (not a group's or a place's)? */
export const isPerson = (m: Marked) => !m.id.includes(':');
/**
 * The names each string of content marks (⟦n:id⟧…⟦/n⟧: a person, a group or a place), keyed by the string with its
 * name marks taken out, as the rules read it.
 */
export function namesByText(raw: unknown, into = new Map<string, Marked[]>()): Map<string, Marked[]> {
  if (typeof raw === 'string') {
    const found = [...raw.matchAll(/⟦n:([a-z0-9:-]+)⟧(.*?)⟦\/n⟧/g)].map((m) => ({ id: m[1]!, form: m[2]! }));
    if (found.length) {
      const key = withoutNameMarks(raw);
      into.set(key, [...(into.get(key) ?? []), ...found]);
    }
  } else if (Array.isArray(raw)) for (const x of raw) namesByText(x, into);
  else if (raw && typeof raw === 'object') for (const x of Object.values(raw)) namesByText(x, into);
  return into;
}

// --- text helpers --------------------------------------------------------------------------------

const FOLD_LETTER: Record<string, string> = {
  '\u0622': 'ا',
  '\u0623': 'ا',
  '\u0625': 'ا',
  '\u0671': 'ا',
  '\u0672': 'ا',
  '\u0673': 'ا',
  ى: 'ي',
  ة: 'ه',
  ؤ: 'و',
  ئ: 'ي',
};
/**
 * Strict normalisation, harakat removed and letter variants folded, punctuation and ﷺ kept: for the app's
 * own text. `map[i]` is the index in `s` of folded character i, so a hit can quote the writer's own words.
 */
export function foldMapped(s: string): { text: string; map: number[] } {
  const strict = normaliseStrictMapped(s);
  let t = '';
  const m: number[] = [];
  for (let i = 0; i < strict.text.length; i++) {
    const ch = strict.text[i]!;
    if (/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/.test(ch)) continue;
    t += FOLD_LETTER[ch] ?? ch;
    m.push(strict.map[i]!);
  }
  let text = '';
  const map: number[] = [];
  let last = 0;
  for (const x of t.matchAll(SALLA)) {
    text += t.slice(last, x.index) + 'ﷺ';
    for (let i = last; i <= x.index; i++) map.push(m[i]!);
    last = x.index + x[0].length;
  }
  text += t.slice(last);
  for (let i = last; i < t.length; i++) map.push(m[i]!);
  return { text, map };
}
const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/g;
const SALLA = /صلي الله عليه (?:واله )?وسلم/g;
/** The same text as `foldMapped(s).text`, without the map: for whole source texts. */
export function fold(s: string): string {
  return normaliseStrict(s)
    .replace(MARKS, '')
    .replace(/[\u0622\u0623\u0625\u0671\u0672\u0673]/g, 'ا')
    .replace(/[ىئ]/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(SALLA, 'ﷺ');
}
/** The original words behind folded span [from, to) of `raw`, clipped. */
const original = (raw: string, map: number[], from: number, to: number, n = 90) =>
  clip(raw.slice(map[from] ?? 0, (map[Math.min(to, map.length) - 1] ?? raw.length - 1) + 1).trim(), n);
/** Loose words (harakat, punctuation and letter variants folded). */
const words = (s: string) => normaliseLoose(s).split(' ').filter(Boolean);
/** Arabic-letter word boundaries (\b does not work on Arabic). */
const L = '[\\u0621-\\u064a]';
const B = `(?<!${L})`;
const E = `(?!${L})`;
const re = (src: string, flags = '') => new RegExp(src.replaceAll('‹', B).replaceAll('›', E), flags);
const clip = (s: string, n = 90) => (s.length > n ? s.slice(0, n) + '…' : s);
/** The app's own text, without inline token markup: terms keep their words, Quran tokens become ⟦Q⟧. */
const plain = (s: string) => s.replace(/⟦t:[a-z0-9-]+⟧|⟦\/t⟧/g, '');

// --- excluded authors (D30, D56, D62, D63) -------------------------------------------------------

/**
 * The excluded authors these books quote, loose-normalised. `strict`: the same name belongs to Sunni
 * narrators too (أبو جعفر الرازي, أبو حاتم الرازي, يزيد بن الأصم, أبو العباس الأصم), so it only counts
 * with a reporting verb right before it.
 */
const EXCLUDED: { tokens: string[]; strict?: true }[] = [
  { tokens: ['القرطبي'] },
  { tokens: ['الرازي'], strict: true },
  { tokens: ['فخر', 'الدين'] },
  { tokens: ['الزمخشري'] },
  { tokens: ['ابن', 'عطيه'] },
  { tokens: ['ابن', 'حزم'] },
  { tokens: ['البيضاوي'] },
  { tokens: ['ابن', 'حجر'] },
  { tokens: ['النووي'] },
  { tokens: ['ابو', 'علي', 'الفارسي'] },
  { tokens: ['ابو', 'مسلم', 'الاصبهاني'] },
  { tokens: ['ابو', 'مسلم', 'الاصفهاني'] },
  { tokens: ['الاصم'], strict: true },
  // Ash'ari authors of rhetoric and tafsir that al-Samarra'i, al-Muharrar and al-Shinqiti quote (Ahl al-Sunna only, D74).
  // Sunni narrators share some of these names (أبو حيان التيمي, عبد القاهر بن السري, ابن عدي الجرجاني): strict.
  { tokens: ['ابن', 'عاشور'] },
  { tokens: ['التحرير', 'والتنوير'] },
  { tokens: ['ابو', 'حيان'], strict: true },
  { tokens: ['البحر', 'المحيط'] },
  { tokens: ['عبد', 'القاهر'], strict: true },
  { tokens: ['الجرجاني'], strict: true },
  { tokens: ['دلائل', 'الاعجاز'] },
  { tokens: ['الزركشي'] },
  { tokens: ['السيوطي'] },
  { tokens: ['الالوسي'] },
  // Abu Bakr Ibn al-'Arabi (أحكام القرآن), Ash'ari; and the Sufi Ibn 'Arabi
  { tokens: ['ابن', 'العربي'] },
  { tokens: ['ابن', 'عربي'] },
  { tokens: ['روح', 'المعاني'] },
  // their books, as al-Samarra'i names them («جاء في (الكشاف)», «وفي التفسير الكبير»)
  { tokens: ['الكشاف'] },
  { tokens: ['تفسير', 'الرازي'] },
  { tokens: ['التفسير', 'الكبير'] },
  { tokens: ['مفاتيح', 'الغيب'] },
  { tokens: ['المحرر', 'الوجيز'] },
  { tokens: ['انوار', 'التنزيل'] },
  { tokens: ['الجامع', 'لاحكام'] },
  { tokens: ['فتح', 'الباري'] },
];
/** Tokens before «الرازي» / «الأصم» that make them a Sunni narrator's nisba, not the excluded author. */
const SUNNI_NISBA_BEFORE = new Set('جعفر حاتم زرعه حميد سالم الرحيم ثابت ابراهيم الفرات الربيع هشام سليمان يعني هو بن العباس عمر محمد'.split(' '));

/** Does token `t` spell `name` (a first name token), allowing a clitic: و ف ك ب, or ل with ال/ابن. */
function tokenIs(t: string, name: string): boolean {
  if (t === name) return true;
  const kunya = name === 'ابو' ? ['ابو', 'ابي', 'ابا'] : [name];
  for (const n of kunya) {
    if (t === n) return true;
    if (/^[وفكب]/.test(t) && t.slice(1) === n) return true;
    if (n.startsWith('ال') && /^[وف]?لل/.test(t) && t.replace(/^[وف]?لل/, 'ال') === n) return true;
    if (n.startsWith('ا') && /^[وف]?ل/.test(t) && t.replace(/^[وف]?ل/, '') === n) return true;
  }
  return false;
}
/** Excluded names in a token list: index and length of each. */
function excludedIn(t: string[]): { at: number; len: number; strict: boolean }[] {
  const out: { at: number; len: number; strict: boolean }[] = [];
  for (let i = 0; i < t.length; i++)
    for (const n of EXCLUDED) {
      if (!tokenIs(t[i]!, n.tokens[0]!)) continue;
      if (!n.tokens.every((x, k) => k === 0 || t[i + k] === x)) continue;
      out.push({ at: i, len: n.tokens.length, strict: !!n.strict });
      break;
    }
  return out;
}

/** Reporting verbs, loose, with و/ف prefixes taken off: «حكى/قال/نقل/ذكر/عزاه…» and their suffixed forms. */
const VERBS = new Set(
  (
    'قال قاله قالها قالا يقول حكي حكاه حكاها حكاهما يحكي نقل نقله نقلها ينقل ذكر ذكره ذكرها ذكرهما يذكر ' +
    'عزاه عزاها عزا استدل رجح رجحه اختار اختاره قواه استبعده اورد اورده رواه قول كقول توقف ادعي ادعاه زعم'
  ).split(' '),
);
/** An excluded author named anywhere in a text (the app's own sentences, labels, holders). */
export function excludedName(text: string): string | null {
  const t = words(text);
  for (const n of excludedIn(t)) {
    if (n.strict && (SUNNI_NISBA_BEFORE.has(t[n.at - 1] ?? '') || t[n.at - 1] === 'ابن')) continue;
    return t.slice(n.at, n.at + n.len).join(' ');
  }
  return null;
}

/** Closing verbs («… قاله القرطبي», «ورجّحه الرازي»): they point back, at what came before them. */
const TAIL_VERBS = new Set('قاله قالها حكاه حكاها حكاهما ذكره ذكرها ذكرهما نقله نقلها عزاه عزاها اختاره رجحه قواه استبعده اورده رواه قول كقول'.split(' '));
/**
 * After a quote, only verbs that give the words to someone count. «قوّاه/رجّحه/اختاره الرازي» after a
 * quote says he agreed with it, not that it is his (2:34: Ibn Kathir's own view, «وقد قوّاه الرازي»).
 */
const AUTHORSHIP_TAILS = new Set('قاله قالها حكاه حكاها حكاهما ذكره ذكرها ذكرهما نقله نقلها عزاه عزاها اورده رواه قول كقول'.split(' '));
/** Any attribution: between a quote and a closing «حكاه القرطبي», it is what the closing verb points to. */
const ANY_ATTRIBUTION = new Set([...VERBS, 'يقوله', 'قالوا', 'ادعي', 'زعم', 'زعموا', 'ذهب', 'روي']);
/** Titles and kunya parts that may stand between the verb and the name («قال الحافظ ابن حجر»). */
const TITLES = new Set('الحافظ الامام الشيخ العلامه القاضي المفسر ابو ابي ابا عبد الله محمد بن احمد بكر الفخر صاحب'.split(' '));
const bareVerb = (t: string | undefined) => (t === undefined ? '' : VERBS.has(t) || ANY_ATTRIBUTION.has(t) ? t : t.replace(/^[وف]/, ''));
const verbOf = (t: string | undefined) => {
  const v = bareVerb(t);
  return VERBS.has(v) ? v : null;
};

/**
 * A source text as tokens: loose words, and the punctuation that bounds a speaker's words: a sentence
 * stop (. ؛ ! ؟ or a line break), Salama's brackets [ ] (Ibn Kathir's own words from other manuscripts,
 * D56: an insertion is a passage of its own), a section rule (* * *), a Quran quotation ﴿, a colon.
 */
type Tok = { k: 'w'; w: string } | { k: 'stop' | 'open' | 'close' | 'sep' | 'quran' | 'colon' };
function lex(raw: string): Tok[] {
  const out: Tok[] = [];
  for (const m of fold(raw.replace(/\r?\n+/g, ' ¶ ')).matchAll(/[\u0621-\u064a0-9\u0660-\u0669]+|[.؛!؟¶]|[[\]*﴿:]/g)) {
    const t = m[0];
    if (/^[.؛!؟¶]$/.test(t)) out.push({ k: 'stop' });
    else if (t === '[') out.push({ k: 'open' });
    else if (t === ']') out.push({ k: 'close' });
    else if (t === '*') out.push({ k: 'sep' });
    else if (t === '﴿') out.push({ k: 'quran' });
    else if (t === ':') out.push({ k: 'colon' });
    else out.push({ k: 'w', w: t });
  }
  return out;
}
const wordAt = (t: Tok[], i: number) => {
  const x = t[i];
  return x && x.k === 'w' ? x.w : undefined;
};

type Hit = { phrase: string; verb: string; start: number; end: number };
/**
 * Excluded names with a reporting verb before them («وحكى القرطبي», «قاله فخر الدين», «قال الحافظ ابن حجر»),
 * as token ranges. A strict name needs the verb right before it.
 */
function excludedHits(t: Tok[]): Hit[] {
  const idx: number[] = [];
  t.forEach((x, i) => x.k === 'w' && idx.push(i));
  const ws = idx.map((i) => (t[i] as { w: string }).w);
  const out: Hit[] = [];
  for (const n of excludedIn(ws)) {
    if (n.strict && SUNNI_NISBA_BEFORE.has(ws[n.at - 1] ?? '')) continue;
    let j = n.at - 1;
    if (!n.strict) while (j >= 0 && n.at - j <= 4 && TITLES.has(ws[j]!)) j--;
    // «وقد توقف في ذلك القرطبي»: «في ذلك/فيه» may stand between the verb and the name.
    if (!n.strict && ws[j] === 'ذلك' && ws[j - 1] === 'في') j -= 2;
    else if (!n.strict && (ws[j] === 'فيه' || ws[j] === 'فيها')) j--;
    // «جاء في (الكشاف): …», «وجاء في تفسير الرازي»: the book reports what follows
    if (!n.strict && ws[j] === 'في' && /^[وف]?جاء$/.test(ws[j - 1] ?? '')) {
      out.push({ phrase: ws.slice(j - 1, n.at + n.len).join(' '), verb: 'جاء في', start: idx[j - 1]!, end: idx[n.at + n.len - 1]! + 1 });
      continue;
    }
    if (ws[j] === 'قد') j--;
    const v = verbOf(ws[j]);
    if (!v || j < 0) continue;
    out.push({ phrase: ws.slice(j, n.at + n.len).join(' '), verb: ws[j - 1] === 'كما' ? `كما ${v}` : v, start: idx[j]!, end: idx[n.at + n.len - 1]! + 1 });
  }
  return out;
}
/** For tests: the first excluded name with a reporting verb in a text. */
export const excludedWithVerb = (text: string) => excludedHits(lex(text))[0]?.phrase ?? null;

/** Words after a verb that are not its subject («قال: إن…», «ذهب إلى…», «قال ذلك»). */
const PARTICLES = new Set('ان انه انها انهم في ذلك هذا هذه له لهم لها تعالي الله ايضا الي علي من ما القول قول قولا قولين الاقوال اقوال ثلاثه'.split(' '));
/** Unnamed groups: «وقال الجمهور» inside an excluded author's speech is still his report (2:49). */
const GROUPS = new Set('بعضهم بعض اخرون قوم غيره غيرهم الجمهور اكثر اكثرهم جماعه طايفه العلماء المفسرون اهل'.split(' '));
/** Nouns a reporting verb takes when its subject is left implicit («وذكر حديثَ حذيفة», «قال في تفسيره»). */
const OBJECTS = new Set('حديث الحديث حديثا اثرا خبرا قصه اجماع الاجماع عن عنه عنهم هاهنا هنا فيه بشارات'.split(' '));
const NOT_A_NAME = new Set([...PARTICLES, ...GROUPS, ...OBJECTS]);
const FRAME_VERBS = new Set('قال قالت حكي ذكر نقل روي رواه حدثنا اخبرنا حدثني اخبرني'.split(' '));
/** A new named speaker starts at token i: «وقال مجاهد», «قال ابن جرير», «حدثنا…». */
function frameAt(t: Tok[], i: number): boolean {
  const v = bareVerb(wordAt(t, i));
  if (!FRAME_VERBS.has(v)) return false;
  if (v === 'حدثنا' || v === 'اخبرنا' || v === 'حدثني' || v === 'اخبرني') return true;
  const n = wordAt(t, i + 1);
  return n !== undefined && !NOT_A_NAME.has(n) && excludedIn([n, wordAt(t, i + 2) ?? '', wordAt(t, i + 3) ?? '']).every((x) => x.at !== 0);
}
const hasQult = (t: Tok[]) => t.some((x) => x.k === 'w' && /^[وف]?قلت$/.test(x.w));
const hasStop = (t: Tok[]) => t.some((x) => x.k !== 'w' && x.k !== 'colon' && x.k !== 'quran');
/**
 * Where an excluded author's words end: a bracket or section rule; after a stop, a verse heading; a new
 * named reporter («، وحكى ابن خويز منداد…», 2:103); or his closing «والله أعلم» / «اهـ» / «انتهى».
 */
function closes(t: Tok[]): boolean {
  for (let i = 0; i < t.length; i++) {
    const x = t[i]!;
    if (x.k === 'open' || x.k === 'close' || x.k === 'sep') return true;
    if (x.k === 'w' && (x.w === 'اه' || x.w === 'انتهي')) return true;
    if (x.k === 'w' && x.w === 'اعلم' && wordAt(t, i - 1) === 'والله') return true;
    if (frameAt(t, i)) return true;
    if (x.k === 'stop') {
      const next = t.slice(i + 1).findIndex((y) => y.k !== 'stop');
      if (next >= 0 && t[i + 1 + next]!.k === 'quran') return true;
    }
  }
  return false;
}
/** The book's author giving his own verdict («، والظاهر…», «والصحيح…»): his voice again. */
const VERDICT = new Set('والظاهر والصحيح والاظهر والراجح والحق والاول والمشهور'.split(' '));
/** Words that carry a closing attribution forward onto what follows («حكاه القرطبي في تفسيره عن أبي بكر…»). */
const CONTINUES = new Set('عن عنه عنهما عنهم عنها الي في وغيره ايضا'.split(' '));
/** Does a closing «حكاه/نقله X» (pointing back) also own the words right after it? */
function tailRunsOn(after: Tok[]): boolean {
  if (hasStop(after) || hasQult(after) || after.some((x) => x.k === 'w' && VERDICT.has(x.w))) return false;
  const first = after.find((x) => x.k === 'w') as { w: string } | undefined;
  return !first || CONTINUES.has(first.w);
}
/**
 * Another attribution, which a closing «حكاه X» would point to instead of the quote: «وقد ادّعى القشيري»,
 * «فذهب من ذهب من النحاة», «ورُوي هذا عن…». Not «وقال بعضهم», a possibility the same author lists (2:36).
 * `subject`: it must name who («كما يقوله طائفة»), so that «قول من ذهب أنها مصر» (2:58) is not one.
 */
function otherAttribution(t: Tok[], subject = false): boolean {
  return t.some((x, i) => {
    if (x.k !== 'w' || !ANY_ATTRIBUTION.has(bareVerb(x.w))) return false;
    const n = wordAt(t, i + 1) ?? '';
    return !['بعضهم', 'بعض', 'اخرون', 'قوم'].includes(n) && !(subject && (PARTICLES.has(n) || !n));
  });
}

const bookOf = (seg: string) => seg.split(':')[0]!;
/**
 * al-Samarra'i's books are one family: each printed book is its own segment book («samarrai-tabir:2:23» is
 * «التعبير القرآني»), and they share his name and his narrow role.
 */
const familyOf = (book: string) => (book.startsWith('samarrai-') ? 'samarrai' : book);
/**
 * Books whose cites belong only in some sections of the content. al-Samarra'i is used for wording points alone
 * («ما قاله العلماء في ألفاظ الآية»), never for meaning, creed, rulings or definitions: his cites stand only in `eloquence`.
 */
const SCOPED: Record<string, { sections: string[]; why: string }> = {
  samarrai: { sections: ['eloquence'], why: "al-Samarra'i is quoted only for wording points, in the eloquence section" },
  'ibn-uthaymin-tafsir': {
    sections: ['points', 'eloquence', 'lessons', 'connections'],
    why: "Ibn 'Uthaymin's «التفسير» backs only wording points, his own puzzles and «مسألة» rulings, never a summary or a definition",
  },
  'daf-iham': { sections: ['points'], why: "al-Shinqiti's «دفع إيهام الاضطراب» is cited only in its «كيف يُجمع بين…؟» point" },
};
/** The section a sentence stands in: «eloquence[0].views[1].sentences[0]» → «eloquence». */
const sectionOf = (where: string) => where.split(/[.[]/)[0]!;

/**
 * The «قلت» exception: the book's author speaks in his own voice («قلت: …»), and the sentence gives the
 * words to nobody else: it names no excluded author, and any speaker it names includes the book's author. Who the
 * book's author is the sentence's own marks say (D92): `author` is the words it marks for the card of the cited
 * book's author (bookAuthors), or the name of one of the five tafsir authors, who are never marked (FIVE_AUTHORS), loose.
 */
function ownVoice(sentence: string, author: string[]): boolean {
  if (excludedName(sentence)) return false;
  const named = [...normaliseLoose(plain(sentence)).matchAll(/(?:^| )[وف]?(?:قال|ذكر|حكي|نقل|روي|يري|قاله|حكاه|ذكره|نقله|رواه) (\S+(?: \S+)?)/g)]
    .map((m) => m[1]!)
    .filter((x) => !/^(ان|انه|انها|ذلك|هذا|هذه|في|الله|تعالي)( |$)/.test(x));
  // a speaker is read two words long: «محمد بن» of «محمد بن جرير الطبري» is him
  const his = (x: string) => author.some((a) => `${x} `.startsWith(`${a} `) || `${a} `.startsWith(`${x} `));
  return named.length === 0 || named.some(his);
}

/** Reach of the windows, in loose characters (vocalised and bare texts get the same reach). */
const BACK = 120;
const AHEAD = 80;
/** How far back a bare «قال:» in the quote looks for its speaker. */
const SPEAKER_BACK = 600;
const indexCache = new Map<string, ReturnType<typeof looseIndex>>();
const looseIndexOf = (text: string) => {
  let x = indexCache.get(text);
  if (!x) indexCache.set(text, (x = looseIndex(text)));
  return x;
};

/** Reporting verbs whose subject a writer leaves implicit, «قال:» / «وذكر حديث…»: «he said / he mentioned». */
const BARE_VERBS = new Set('قال قالوا ذكر حكي نقل اورد استدل'.split(' '));
/** What follows a verb whose subject is implicit: an object or particle, never «الله» (Allah speaking) or «بعضهم». */
const BARE_NEXT = new Set([...OBJECTS, ...'ان انه انها انهم في ذلك هذا هذه ايضا القول قول قولا قولين الاقوال اقوال ثلاثه له لهم'.split(' ')]);
function bareAt(t: Tok[], i: number): boolean {
  if (!BARE_VERBS.has(bareVerb(wordAt(t, i)))) return false;
  const n = t[i + 1];
  return n !== undefined && (n.k === 'colon' || (n.k === 'w' && BARE_NEXT.has(n.w)));
}
/** «عن» + a narrator («عن ابن عباس», «عن مجاهد»), not «عن الأشياء». */
const NARRATOR_START = new Set(
  'ابن ابي ابو ابا عبد ام مجاهد قتاده عكرمه الحسن عطاء السدي الضحاك الربيع الشعبي سعيد علي عمر عثمان عايشه انس جابر معاذ كعب وهب مالك الزهري النبي رسول'.split(
    ' ',
  ),
);
const CHAIN_BEFORE = new Set('حدثنا حدثني اخبرنا اخبرني ثنا'.split(' '));
const narratorAt = (t: Tok[], j: number) => bareVerb(wordAt(t, j)) === 'عن' && NARRATOR_START.has(wordAt(t, j + 1) ?? '');
/**
 * Who speaks at a bare verb in or right before the quote: the nearest person named before it. «قال
 * القرطبي: … ﴿…﴾ وذكر حديث تقليب القلوب…، وذكر حديث حذيفة» (2:7); «وحكى فخر الدين ثلاثة أقوال…
 * والثالث: … قال: وهذا قول الحسن» (2:66); «الحافظ ابن حجر… مال إلى الثاني، وقال: …» (2:97). The search
 * stops at a bracket, «قلت», «بعضهم», or anyone else named. Returns the excluded author's phrase, or null.
 */
function bareSpeakerIsExcluded(t: Tok[], from: number): string | null {
  for (let i = from; i < t.length; i++) {
    if (!bareAt(t, i)) continue;
    for (let j = i - 1; j >= 0; j--) {
      const k = t[j]!.k;
      if (k === 'open' || k === 'close' || k === 'sep') return null;
      const w = wordAt(t, j);
      if (w === undefined || bareAt(t, j)) continue;
      if (w === 'بعضهم' || /^[وف]?قلت$/.test(w)) return null;
      const h = excludedHits(t.slice(j, j + 8)).find((x) => x.start === 0);
      if (h) return h.phrase;
      const rest = t.slice(j, j + 4).flatMap((x) => (x.k === 'w' ? [x.w] : []));
      const n = excludedIn(rest).find((x) => x.at === 0);
      // a strict name in a chain is the Sunni narrator who shares it («حدثنا عبد القاهر بن السري», «عن أبي حيان»)
      if (n && n.strict && (CHAIN_BEFORE.has(bareVerb(wordAt(t, j - 1)) ?? '') || narratorAt(t, j - 1) || rest[n.len] === 'بن')) return null;
      if (n && !(n.strict && SUNNI_NISBA_BEFORE.has(wordAt(t, j - 1) ?? ''))) return rest.slice(0, n.len).join(' ');
      if (frameAt(t, j) || narratorAt(t, j)) return null;
    }
    return null;
  }
  return null;
}

/** Words that open one of several unnamed answers: «وقيل: …، وقيل: …». */
const QIL = new Set(['قيل', 'وقيل', 'فقيل']);
const noQuran = (s: string) => s.replace(/﴿[^﴾]*﴾/g, ' ﴿ ');
/**
 * «وقيل: … وقيل: … وقيل: … ذكرها فخر الدين مع غيرها» (Ibn Kathir 2:30): a closing «ذكرها/حكاها X» after a run
 * of «وقيل» answers owns every answer in the run, not only the nearest. The quote must sit in a «قيل» answer,
 * and between it and the closing verb, in the same paragraph, there may be only more «قيل» answers.
 */
function qilRunTail(text: string, from: number, to: number): string | null {
  const ps = text.lastIndexOf('\n', from) + 1;
  const pe0 = text.indexOf('\n', to);
  const pe = pe0 < 0 ? text.length : pe0;
  const pre = lex(noQuran(text.slice(ps, from)));
  let k = -1;
  for (let i = pre.length - 1; i >= 0; i--) {
    const w = wordAt(pre, i);
    if (w && QIL.has(w)) {
      k = i;
      break;
    }
  }
  if (k < 0) return null;
  const since = pre.slice(k + 1);
  if (otherAttribution(since, true) || hasQult(since) || since.some((x) => x.k === 'open' || x.k === 'close' || x.k === 'sep')) return null;
  const post = lex(noQuran(text.slice(to, pe)));
  for (const h of excludedHits(post)) {
    if (!AUTHORSHIP_TAILS.has(h.verb)) continue;
    const between = post.slice(0, h.start);
    if (hasQult(between) || between.some((x) => x.k === 'open' || x.k === 'close' || x.k === 'sep') || otherAttribution(between, true)) return null;
    // every full sentence between the quote's own and the closing verb is another «قيل» answer
    let first = true;
    let cur: string[] = [];
    const sentences: string[][] = [];
    for (const x of between) {
      if (x.k === 'stop') {
        if (!first) sentences.push(cur);
        first = false;
        cur = [];
      } else if (x.k === 'w') cur.push(x.w);
    }
    if (!first) sentences.push(cur);
    if (sentences.some((s) => s.length >= 3 && !QIL.has(s[0]!))) return null;
    return h.phrase;
  }
  return null;
}

/** Judge one quote in one text: the offending phrase when an excluded author speaks there, else null. */
export function excludedAt(text: string, quote: string, sentence: string, book: string, author: string[] = []): string | null {
  const ix = looseIndexOf(text);
  const q = normaliseLoose(quote);
  const at = q ? ix.loose.indexOf(q) : -1;
  if (at < 0) return null;
  const from = ix.map[at]!;
  const to = ix.map[at + q.length - 1]! + 1;
  let b = ix.map[Math.max(0, at - BACK)]!;
  let a = ix.map[Math.min(ix.loose.length - 1, at + q.length + AHEAD)]! + 1;
  // al-Samarra'i's quotations end with their paragraph: who speaks in one paragraph does not carry into the next
  if (book.startsWith('samarrai-')) {
    b = Math.max(b, text.lastIndexOf('\n', from - 1) + 1);
    const end = text.indexOf('\n', to);
    if (end >= 0) a = Math.min(a, end);
  }
  const Q = lex(text.slice(from, to));
  const inQuote = excludedHits(Q)[0];
  if (inQuote) return `${inQuote.phrase} (inside the quote)`;
  const B = lex(text.slice(b, from));
  for (const h of excludedHits(B).reverse()) {
    const between = [...B.slice(h.end), ...Q.slice(0, 3)];
    // a closing «قاله X» points back; it owns the quote only if his clause runs on into it
    if (TAIL_VERBS.has(h.verb) ? !tailRunsOn(B.slice(h.end)) : closes(between)) continue;
    if (hasQult(between) && ownVoice(sentence, author)) continue;
    return `${h.phrase} … ${clip(q, 40)} (before the quote)`;
  }
  const A = lex(text.slice(to, a));
  for (const h of excludedHits(A)) {
    if (!AUTHORSHIP_TAILS.has(h.verb) && !h.verb.startsWith('كما ')) continue;
    // the closing verb points at the nearest claim: another attribution in between, or at the quote's end, takes it
    const between = A.slice(0, h.start);
    if (hasQult(between) || between.some((x) => x.k === 'open' || x.k === 'close' || x.k === 'sep') || otherAttribution(between)) continue;
    if (otherAttribution(Q.slice(-6), true)) continue;
    return `${clip(q, 40)} … ${h.phrase} (after the quote)`;
  }
  const run = qilRunTail(text, from, to);
  if (run) return `${clip(q, 40)} … ${run} (it closes the «وقيل» answers)`;
  const far = lex(text.slice(ix.map[Math.max(0, at - SPEAKER_BACK)]!, to));
  const bare = bareSpeakerIsExcluded(far, Math.max(0, far.length - Q.length - 3));
  if (bare) return `${bare} … ${clip(q, 40)} (he is the unnamed «قال/ذكر» at the quote)`;
  return null;
}

/**
 * Spans of a segment that quote someone else: from an opening «"», «“» or «« » to its closing mark.
 * al-Samarra'i marks only quoted words this way (al-Razi, al-Zamakhshari, Abu Hayyan, al-Alusi, a hadith);
 * his own examples go in parentheses.
 *
 * A quote may run on over several paragraphs, and the print then opens each paragraph again but closes only
 * the last («فقال: "… \nوالنكتة: "… على نعبد".»), near the new line's start. So a straight «"» opens when it follows a space,
 * a colon or a line start and a letter follows it, and a closing mark otherwise. A quote ends at the first
 * closing mark of its kind, unless a «…» cut line or 4000 characters come first; then it ends with its line.
 */
const OPEN_BEFORE = /[\s:([«“]/;
const isOpening = (text: string, i: number) =>
  text[i] !== '"' || ((i === 0 || OPEN_BEFORE.test(text[i - 1]!)) && i + 1 < text.length && !/\s/.test(text[i + 1]!));
export function quotedSpans(text: string): [number, number][] {
  const spans: [number, number][] = [];
  const close: Record<string, string> = { '"': '"', '“': '”', '«': '»' };
  for (let i = 0; i < text.length; i++) {
    const want = close[text[i]!];
    if (!want || !isOpening(text, i)) continue;
    const eol = text.indexOf('\n', i);
    const lineEnd = eol < 0 ? text.length : eol;
    const cut = text.indexOf('\n…\n', i);
    const limit = Math.min(i + 4000, cut >= 0 ? cut : text.length);
    let to = lineEnd;
    for (let j = text.indexOf(want, i + 1); j >= 0 && j < limit; j = text.indexOf(want, j + 1)) {
      if (want === '"' && isOpening(text, j)) {
        // a paragraph opened again inside the same quote sits near its line's start; any other opening
        // mark starts a new quote, so this one was left open and ends with its line
        if (j > lineEnd && j - text.lastIndexOf('\n', j) <= 24) continue;
        break;
      }
      to = j + 1;
      break;
    }
    spans.push([i, to]);
    i = to - 1;
  }
  return spans;
}

/**
 * quote-drops-attribution. The app shows a cite's quote alone when its sentence is tapped, so a quote cut just after
 * «لأن القدرية يقولون:» or «وزعمت الأشاعرة أن…» shows a view the scholar refutes as his own words (2:178, 2:187,
 * 2:253, 2:254, 2:272 before d56ed12). Looked for in the quote's clause: back to a full stop, a question mark, a line's
 * start or the scholar's answer («قلنا», «فالجواب», «والصحيح»), at most FRAME_BACK loose characters, the Quran's words
 * left out. The frame is a refuted party's: a sect saying it («قالت المعتزلة», «لأن القدرية يقولون»), «لأنهم
 * يقولون», «أنهم لما قالوا», «زعم/زعموا/زعمت/يزعمون» (not a narrator's «قال: زعم قتادة»); not Ahl al-Sunna, the Salaf
 * or the scholars saying it. The quote is what they say, right after the frame («يقولون: ⟨…⟩», «زعم بعض أهل الغباء
 * ⟨…⟩»), or the rest of their claim («يقولون: إن فعل العبد ليس بمشيئة الله؛ ⟨وإنما العبد مستقل بعمله⟩»). The
 * sentence naming the party does not help: the quote is shown alone. Measured and left out: a bare «يقولون» and an
 * objector's «فإن قيل/فإن قال قائل» (over all verses, 0 of 5 and 1 of 9 hits were harmful: narrations, questions,
 * premises the scholar accepts).
 * Fine when the quote itself carries the frame or names the party, carries a refutation («وقد أبطل…», «وهذا تحريف»),
 * or opens in the scholar's voice («وهذه الآية صريحة في…», «فنقول», «فالصواب»). Also a quote followed at once by its
 * refutation («وهذا باطل», «وقد أبطل», «داخل من الخطأ», «وليس كذلك»), unless the writer marked the sentence `refutes`:
 * it reports the view in order to say it is wrong.
 */
const SECT =
  '[وفل]?(?:ال)?(?:معتزله|جهميه|اشاعره|اشعريه|قدريه|خوارج|مرجيه|مرجئه|فلاسفه|متكلمون|متكلمين|معطله|رافضه|جبريه|كراميه)|[وفل]?اهل (?:التعطيل|الكلام|البدع|الاهواء)';
const STRONG_FRAME = re(
  `‹(?:[وف]?(?:قالت|قال|تقول|ذهبت|ذهب) (?:${SECT})|(?:${SECT}) (?:تقول|يقولون|قالوا|تزعم|يزعمون)|[وفل]?(?:لانهم|انهم|فانهم) (?:يقولون|يزعمون|لما قالوا)|[وفل]?(?:يزعمون|زعموا|زعمت)|[وف]?(?:من|قد|وقد|فقد) زعم|[وف]?زعم (?=بعض|قوم|ناس|اهل|اخرون|قايل))›`,
  'g',
);
/** The scholar's own side saying it: «وأهل السنة يقولون», «والسلف يقولون». */
const OWN_SIDE = re('‹[وف]?(?:اهل السنه|والجماعه|السلف|العلماء|اهل العلم|المحققون|الجمهور|المسلمون|المومنون|الصحابه|الايمه|الائمه)› ?$');
/** Where the scholar answers in his own voice: a frame before it is not his quote's. */
const OWN_VOICE = re('‹(?:قلنا|فالجواب|والجواب|الجواب|فنقول|والصحيح|والصواب|والحق|والراجح|قال ابو جعفر)›', 'g');
/** The quote gives the view to its party itself. */
const QUOTE_FRAMED = re(`‹(?:[وفل]?(?:يقولون|يزعمون|زعموا|زعم|زعمت|قالت|قيل|قالوا|قايل|يعنون|يريدون|عندهم|قولهم|بقولهم)|${SECT})›`);
/** The quote refutes, or opens in the scholar's voice. */
const QUOTE_OWN = re(
  '^ ?(?:[وف]?(?:هذا|هذه)|[وف]?نقول|قلنا|[وف]?الجواب|[وف]?الصحيح|[وف]?الصواب|[وف]?الحق|[وف]?الراجح)›|‹[وف]?(?:باطل|ابطل|بطلان|تحريف|خطا|غلط|مردود|ليس كذلك|الرد علي)›',
);
const REFUTED_AFTER = re('^ ?(?:(?:[وف]?(?:هذا|هو|هذا القول|هذا الكلام) )?[وف]?(?:باطل|خطا|غلط|مردود)|[وف]?قد ابطل|داخل من الخطا|[وف]?ليس (?:الامر )?كذلك)›');
const FRAME_BACK = 80;
/** Between the frame and the quote: «أن» at most, or for a frame whose subject follows («زعم بعض أهل الغباء أن»)
 *  up to three words before it. */
const CLAIM_DIRECT = /^ ?(?:(?:ب|ل)?(?:ان|انه|انها|انهم))? ?$/;
const CLAIM_DIRECT_SUBJECT = /^(?: (?!(?:ب|ل)?ان)[^ ]+){0,3}? ?(?:(?:ب|ل)?(?:ان|انه|انها|انهم))? ?$/;
/** Or their claim begun («إن فعل العبد ليس بمشيئة الله»), with no word of the scholar's in it, the quote going on with
 *  it («وإنما…», «لكن…», «وأما…»). */
const CLAIM_GOES_ON = /^(?: [^ ]+){0,3}? (?:(?:ب|ل)?(?:ان|انه|انها|انهم)) /;
const SCHOLAR_BETWEEN = re('‹(?:[وف]?(?:هذا|هذه|هو عين|ليس (?:كذلك|الامر|بصحيح)|باطل|خطا|بصحيح|دعوي|مجرد|بخلاف|والصواب|والصحيح|فانكارهم|فقل))›');
const QUOTE_GOES_ON = re('^ ?(?:[وف]?انما|[وف]?لكن|ولكن|[وف]?اما|بل)›');
/** The frame inside the scholar's reply: «ليس الأمر كما زعموا», «الرد على من يقول». */
const REPLY_FRAME = re('‹(?:كما|علي|الذي|التي|الذين)› ?$');
/** `refutes`: the writer's mark that the sentence reports the view in order to say it is wrong (D92: the mark, not a list
 *  of refuting words in the sentence). */
async function dropsAttribution(cite: Cite, ctx: RulesContext, refutes = false): Promise<string | null> {
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  const ix = looseIndexOf(seg);
  const q = normaliseLoose(cite.quote);
  const at = q ? ix.loose.indexOf(q) : -1;
  if (at < 0) return null;
  const from = ix.map[at]!;
  const to = ix.map[Math.min(at + q.length, ix.map.length) - 1]! + 1;
  if (!QUOTE_OWN.test(q) && !QUOTE_FRAMED.test(q)) {
    // the clause before the quote, the Quran's words out of it («﴿أم يقولون افتراه﴾» is no frame)
    const raw = seg.slice(Math.max(0, from - 600), from).replace(/﴿[^﴾]*﴾/g, ' ');
    const clause = normaliseLoose(raw.slice(Math.max(raw.lastIndexOf('\n'), raw.lastIndexOf('.'), raw.lastIndexOf('؟'), raw.lastIndexOf('?')) + 1));
    const answer = [...clause.matchAll(OWN_VOICE)].at(-1);
    const own = answer ? clause.slice(answer.index! + answer[0].length) : clause;
    const window = own.slice(-FRAME_BACK);
    const cut = own.length - window.length;
    const shown = (m: RegExpMatchArray) => `…${window.slice(Math.max(0, m.index! - 20))} ⟨quote⟩`;
    for (const m of window.matchAll(STRONG_FRAME)) {
      const lead = window.slice(0, m.index!);
      // the speaker before the frame, read before the window's cut: «أهل العلم يقولون»
      if (OWN_SIDE.test(own.slice(0, cut + m.index!))) continue;
      const between = window.slice(m.index! + m[0].length);
      const subjectAfter = /زعم|قالت|قال |ذهب/.test(m[0]);
      if ((subjectAfter ? CLAIM_DIRECT_SUBJECT : CLAIM_DIRECT).test(between)) return shown(m);
      if (CLAIM_GOES_ON.test(between) && !SCHOLAR_BETWEEN.test(between) && QUOTE_GOES_ON.test(q) && !REPLY_FRAME.test(lead)) return shown(m);
    }
  }
  const after = normaliseLoose(seg.slice(to, to + 80));
  const refuted = REFUTED_AFTER.exec(after);
  // «وليس كذلك» as a verdict ends its clause; «وليس كذلك سياق آية الكرسي» compares
  const verdict = !refuted || !refuted[0].endsWith('كذلك') || /^[^.؛،\n]{0,30}?كذلك\s*[.؛،\n]/.test(seg.slice(to, to + 60));
  if (refuted && verdict && !refutes) return `⟨quote⟩ ${after.slice(0, 50)}…`;
  return null;
}

/**
 * attribute-tawil (D64; Ahl al-Sunna, the first rule): Tibyan's own words never explain Allah's attributes away.
 * Always an error: a figure of speech («مجاز», «استعارة», «كناية عن»), «استولى/الاستيلاء» for الاستواء,
 * «علو مكانة لا علو مكان». About Allah: «هذا تمثيل/تخييل», an attribute given as its effect («اليد: القدرة/النعمة», «الرحمة:
 * إرادة الإنعام», «الغضب: الانتقام/العقوبة», «المحبة: الثواب», «الوجه: الذات», «الحياء: الترك», «ينزل أمره/رحمته/ملك»
 * in the descent, «يأتي أمره/عذابه» in His coming (2:210)). A sentence that reports such a view to refute it carries the
 * writer's mark `refutes` and is not read here (D92: no list of refuting words decides it; the creed pass checks that
 * it says the view is wrong). «معكم بعلمه» (المعية) is the Salaf's own wording and passes.
 */
const TAWIL_ALWAYS = [
  re('(?<!‹(?:ذو|ذي|ذا|وذو) )‹[وفب]?(?:ال)?مجاز(?:ا|ي|يا)?›|‹[وفب]?المجازيه›'),
  re('‹[وفب]?(?:ال)?استعار(?:ه|ات|يه)›'),
  re('‹كنايه عن›'),
  re('‹علو (?:ال)?(?:مكانه|منزله|قدر|شان|قهر|رتبه) لا (?:علو )?(?:ال)?(?:مكان|ذات)›'),
];
/** الاستواء in the words, or a token of a verse that has it */
const ISTAWA = /استوي|استواء|يستوي|العرش|⟦(?:2:29|7:54|10:3|13:2|20:5|25:59|32:4|41:11|57:4)\b/;
const ISTAWA_VERSES = new Set(['2:29', '7:54', '10:3', '13:2', '20:5', '25:59', '32:4', '41:11', '57:4']);
const ISTAWLA = re('‹[وفب]?(?:ال)?استيلاء›|‹[وف]?استول(?:ي|وا)›');
/** what joins an attribute to the meaning given for it: «اليد: القدرة», «أي: نعمته», «بالنعمة» */
const TO =
  '(?: ?: ?|،? (?:اي|يعني|معناه|معناها|معناهما|المراد به|المراد بها|المراد|بمعني|هي|هو|هما) ?:? ?| ب(?=ال|اراد|نعم|قدر|قو|ثواب|اثاب|انتقام|عقوب|ذات|ترك))';
/** words between an attribute and its meaning: «فاليد في قوله ⟦38:75:7-8⟧ بمعنى النعمة», «محبة الله للمتقين: ثوابه» */
const GAP = '(?: ل[^ :⟦]{1,14})?(?: (?:في قوله|في الايه|في هذه الايه|هنا))?(?: ?⟦[^⟧]*⟧)?';
const ABOUT_ALLAH = re('الله|‹(?:ربنا|ربك|ربه|ربهم|الرب|سبحانه|تعالي|الرحمن)›|⟦');
/** a figure of speech, about Allah («هذا تمثيل لعظمته»); «تمثيل» negated is the creed's own word (likening) */
const TAWIL_FIGURE = [
  // not the creed's «تمثيل» (likening): «وليس في هذا تمثيل، أي تشبيه»
  re('(?<!‹(?:في|ليس|بلا|ولا|غير) )‹(?:هذا|هو|ذلك|وهذا|وهو|فهو|وذلك|انه|انها|انما هو|انما هي) (?:تمثيل|تخييل|تصوير)›(?! ب|،? اي:? تشبيه)'),
  re('‹(?:ال)?(?:تمثيل|تخييل|تصوير) (?:و(?:ال)?تخييل|لعظمته|لعظمه|لقدرته|لقدره|لا حقيقه|وليس حقيقه)›'),
];
const TAWIL_EFFECT = [
  re(`‹[وف]?(?:اليد|اليدان|اليدين|يد الله|يدا الله|يداه|يديه|يده|بيده|بيديه)›${GAP}${TO}(?:‹(?:قدرته|نعمته|نعمتاه|نعمتيه|النعمه|القدره|القوه|قوته|نعمه)›)`),
  re(`‹[وف]?(?:الرحمه|رحمته|رحمه الله)›${GAP}${TO}(?:اراده )?(?:‹(?:الانعام|انعامه|الاحسان)›)`),
  re(`‹[وف]?(?:الغضب|غضبه|غضب الله)›${GAP}${TO}(?:اراده )?(?:‹(?:الانتقام|العقوبه|العقاب|انتقامه|عقوبته|عقابه)›)`),
  re(`‹[وف]?(?:المحبه|محبته|محبه الله|حبه|يحبهم|يحبه|يحب)›${GAP}${TO}(?:‹(?:الثواب|الاثابه|ثوابه|اثابته|يثيبهم|يثيبه|يثيب)›)`),
  re(`‹[وف]?(?:الوجه|وجهه|وجه الله|وجه ربك|وجه ربه)›${GAP}${TO}(?:‹(?:الذات|ذاته)›)`),
  re(`‹[وف]?(?:الحياء|الاستحياء|يستحيي|يستحي)›${GAP}${TO}(?:لا )?(?:‹(?:الترك|يترك|ترك)›)`),
];
const NUZUL_CTX = /السماء الدنيا|ثلث الليل|الثلث الاخير|كل ليله|نزول (?:الله|الرب|ربنا)|ينزل (?:الله|ربنا|ربكم)/;
const NUZUL = re(`‹[وف]?(?:ينزل|نزوله|النزول|نزول الله|نزول الرب)›(?:${TO}| )(?:ينزل |نزول )?‹(?:امره|رحمته|ملك|ملائكته|الملك)›`);
const ITYAN_CTX = /⟦(?:2:210|89:22|6:158|16:33)\b|ياتيهم الله|ياتي الله|اتيان الله|اتيانه|مجيء الله|مجيئه|جاء ربك|يجيء الله|ياتي ربك/;
const ITYAN = re('‹(?:ياتي|ياتيهم|اتيان|مجيء|يجيء|جاء)› (?:‹(?:امره|عذابه|امر الله|عذاب الله|قضاوه|حكمه|ملكه)›)');
const ITYAN_AFFIRMED = /بنفسه|حقيق|علي ظاهره|اضاف|لا تعارض|لا يعارض/;
/** A negation in the three words before `at`, in its clause: «ليس مجازًا», «بلا تمثيل ولا تخييل», «من غير تكييف». */
const NEGATION = re('‹[وف]?(?:ليس|ليست|لا|غير|بلا|دون|نفي|ينفي|ننفي|نفوا|يمتنع|يستحيل)›');
function negatedBefore(own: string, at: number): boolean {
  const clause = own
    .slice(Math.max(0, at - 60), at)
    .split(/[،.؛:؟!]/)
    .pop()!;
  return NEGATION.test(clause.trim().split(/\s+/).slice(-3).join(' '));
}
/** Wording that explains an attribute away (attribute-tawil), or null. `key` is the verse's, for 2:210. */
export function attributeTawil(text: string, key?: string): string | null {
  const raw = fold(plain(text));
  const own = raw.replace(/«[^»]*»/g, ' «» ');
  for (const r of TAWIL_ALWAYS) {
    const m = r.exec(own);
    if (m && !negatedBefore(own, m.index)) return m[0];
  }
  if (ISTAWA.test(own) || ISTAWA_VERSES.has(key ?? '')) {
    const m = ISTAWLA.exec(own);
    if (m) return m[0];
  }
  if (!ABOUT_ALLAH.test(own)) return null;
  for (const r of TAWIL_FIGURE) {
    const m = r.exec(own);
    if (m && !negatedBefore(own, m.index)) return m[0];
  }
  for (const r of TAWIL_EFFECT) {
    const m = r.exec(own);
    if (m) return m[0];
  }
  if (NUZUL_CTX.test(own)) {
    const m = NUZUL.exec(own) ?? re('‹ينزل (?:امره|رحمته)›').exec(own);
    if (m) return m[0];
  }
  if ((key === '2:210' || ITYAN_CTX.test(own)) && !ITYAN_AFFIRMED.test(own)) {
    const m = ITYAN.exec(own);
    if (m) return m[0];
  }
  return null;
}

/**
 * Plain wording (plain.md; the maintainer's rule: never confuse the reader), on Tibyan's own text only — sentences,
 * questions, view labels — with quotes «…» and Quran tokens left out:
 *   short-book-name  a book called by a bare short name: «الميسر» not after «التفسير» (but not the gambling of 2:219
 *                    beside «الخمر», «القمار»), «اليسير» named as a book («عند اليسير», «في «اليسير»:») not followed
 *                    by «في اختصار تفسير ابن كثير» (but not «الشيء اليسير», «اليسير من العمل»)
 *   book-logic       the book's compressed reasoning (plain.md §5): «من جهة» (not a side or kin: «من جهة الشرق», «من جهة
 *                    أبيه», «من جهة إلى جهة»), «من حيث» before a noun («من حيث الأجل»; not «من حيث لا يشعرون»),
 *                    «باعتبار», «أعم/أخص من», «عموم وخصوص», «الصفات المتعدية/اللازمة», «بعد التدقيق», «والتحقيق أن»
 *   vague-label      a view label or heading that only names a category: «كلٌّ منهما أوسع من الآخر من جهة», «فيه
 *                    تفصيل», «بينهما فرق», «لكل منهما معنى يناسبه», a view labelled «الخلاف في…» or «قول آخر»
 *   count-said-twice a disagreement's framing that says how many views there are («وللعلماء فيه قولان، ورجّح الطبري…»,
 *                    «ذكر الطبري لذلك معنيين», «على أقوال كثيرة»): the tag under its heading already says «للعلماء فيها
 *                    قولان» (Points.svelte), so the count is said twice, and wrong once views are merged. writer.md: the
 *                    framing names the preference, never a count. Not a person the Quran leaves unnamed: its fold
 *                    gives the count its own way.
 *   refutes-unmarked a sentence that names a refuted party or its claim («الجبرية», «من زعم أن», «الذين يقولون إن»)
 *                    and says, in Tibyan's own words, that it is wrong («ردّ على», «باطل», «لا حجة», «أخطأ»), with no
 *                    `refutes` mark: writer.md marks every sentence that reports a view in order to refute it, and the
 *                    quote check reads the mark (quote-drops-attribution). Not a view's own sentence: there the claim
 *                    is the view's, not one the app refutes.
 */
const GAMBLING_NEAR = /خمر|قمار|يقامر|مقامر|ازلام|انصاب|رهان|يلعب|شطرنج|نرد/;
// gambling, not the book: «من الميسر», «إثم الميسر», «منافع الميسر», «تحريم الميسر»; Allah as the One who makes a thing
// easy, not the book: «الميسّر لها», «الميسّر لهم» (al-Sa'di at 2:232)
const MUYASSAR = re(
  '(?<!‹(?:[وفبل]?التفسير|للتفسير|من|اثم|واثم|منافع|ومنافع|حكم|تحريم|لعب) )‹(?:[وفبك]?الميسر|للميسر)›(?! في غريب| ?ل(?:ه|ها|هم|هما|هن|كم|كما|كن|نا|ك|ي)›)',
  'g',
);
const YASIR_BOOK = re(
  '«اليسير»(?! في اختصار)|‹(?:[وف]?(?:عند|ذكر|زاد|جمع|رجح|اختار|نقل|قال|يري|فسر|فسره|فسرها|كما في)|(?:الطبري|كثير|السعدي|الميسر|عثيمين) و) ?اليسير›(?! في اختصار| من)|‹[وف]?في اليسير› ?:',
);
/** a count of views or meanings: «قولان», «ثلاثة أقوال», «معنيين», «أكثر من قول», «أقوال كثيرة» */
const VIEW_COUNT = re(
  '‹[وفل]?(?:قولان|قولين|وجهان|وجهين|معنيان|معنيين|(?:ثلاثه|اربعه|خمسه|سته|سبعه|ثمانيه|تسعه|عشره) (?:اقوال|اوجه|معان)|عده (?:اقوال|اوجه|معان)|اكثر من (?:قول|وجه|معني)|اقوال كثيره)›',
);
/** The count of views a framing sentence states in Tibyan's own words (not inside a quote), or null. */
export function viewCount(text: string): string | null {
  const m = VIEW_COUNT.exec(tibyanWords(text));
  return m ? m[0] : null;
}
/** A refuted party, or a claim framed as theirs («من زعم أن», «الذين يقولون: إن», «وزعموا»). */
const REFUTED_PARTY = re(
  `‹(?:${SECT})›|‹[وفل]?(?:من|لمن|الذين|القايلين|قوما|قوم) (?:زعم|زعموا|يزعم|يزعمون|قال|قالوا|يقول|يقولون|يري|يرون)›(?=(?: \\S+){0,3}? ?:? (?:ان|بان|انه|انها)›)|‹[وف]?(?:زعموا|يزعمون|زعمت|تزعم)›`,
);
/** Tibyan's own words saying a view is wrong. */
const SAYS_WRONG = re(
  '‹(?:[وف]?(?:رد|الرد|ردا) (?:علي|عليهم|عليه|عليها)|[وف]?(?:باطل|باطله|باطلا)|لا حجه|[وف]?(?:اخطا|اخطاوا|اخطووا|اخطوا|خطا)|[وف]?(?:ال)?ضلال)›',
);
/**
 * heading-judgment: the rulings and verdicts a heading may state, each with the words that bear it out in a quote. A
 * heading is Tibyan's own: it may ask anything. But one that states a ruling or a verdict («تحريم إتيان المرأة في
 * دبرها», «الكافر يخلد في النار») states the scholars' claim, so the point's own quotes (a view label: the view's) must
 * say it, in one of the words the scholars use for it (the five rulings and their kin: «الأصول من علم الأصول» p. 10–12).
 * Only verdict forms are read, without «ال»: «تعلّم السحر كفر», never «يودّون الكفر» or «الكفار», who are people
 * named by what they are; and a question states nothing. Not «ردّة»: written without its marks it is «ردّه الطبري».
 */
const JUDGMENTS: { name: string; stated: string; said: string }[] = [
  {
    name: 'obligatory',
    stated: 'وجوب|يجب|تجب|واجب|فرض|يلزم|يلزمه|يلزمهم|لازم',
    said: 'وجوب|يجب|تجب|وجب|واجب|فرض|فريضة|فرضية|فرائض|فرضت|تفرض|يفرض|مفروض|افترض|يلزم|يلزمه|لازم|لزم|لزوم|إلزام|حتم|أمر|أمره|يؤمر|مأمور|يتعين|تعين|متعين',
  },
  {
    name: 'forbidden',
    stated: 'تحريم|يحرم|تحرم|حرام|محرم|محرمين|محرمان|لا يجوز|لا تجوز|لا يحل',
    said: 'تحريم|يحرم|تحرم|حرم|حرام|أحرم|محرم|لا يجوز|لا تجوز|لا يحل|لم يحل|نهي|نهى|ينهى|ينهي|نهاهم|منهي|محظور|حظر',
  },
  {
    name: 'allowed',
    stated: 'جواز|يجوز|تجوز|جائز|يباح|مباح|إباحة|حلال',
    said: 'جواز|يجوز|تجوز|جاز|جائز|يباح|مباح|أباح|إباحة|حلال|أحل|يحل|حل|لا بأس|لا جناح|رخص|رخصة',
  },
  {
    name: 'recommended',
    stated: 'استحباب|يستحب|مستحب|يسن|مشروعية|يشرع|مشروع',
    said: 'استحباب|يستحب|مستحب|سنة|يسن|مسنون|مشروع|مشروعية|شرعية|يشرع|شرع|ندب|مندوب|يندب',
  },
  { name: 'disliked', stated: 'كراهة|يكره|مكروه', said: 'كراهة|يكره|مكروه|كره' },
  { name: 'invalid', stated: 'باطل|بطلان|لا يصح|لا تصح|فاسد', said: 'باطل|بطل|يبطل|تبطل|بطلان|إبطال|لا يصح|لا تصح|غير صحيح|فاسد|فساد|لا يقبل|لا تقبل|مردود' },
  { name: 'disbelief', stated: 'كفر|يكفر|تكفير|مرتد', said: 'كفر|يكفر|تكفير|كافر|كفار|ردة|مرتد|ارتد' },
  { name: 'shirk', stated: 'شرك|يشرك', said: 'شرك|مشرك|يشرك|أشرك' },
  { name: 'major sin', stated: 'كبيرة|كبائر', said: 'كبيرة|كبائر|موبقة|موبقات' },
  { name: 'forever in the Fire', stated: 'يخلد|يخلدون|خلود|مخلد|مخلدون', said: 'خلود|يخلد|يخلدون|مخلد|خالد|خالدين|خالدون|أبدا|أبد|أبدي|لا يخرجون' },
  { name: 'innovation', stated: 'بدعة|بدع|مبتدع', said: 'بدعة|بدع|مبتدع|محدث|محدثة|أحدث' },
];
// the families are written as the scholars spell them, and folded here as the text they are read in is (ئ، ؤ، أ، ة). A
// heading's verdict takes «و» or «ف» at most («بتحريمه», «بفرض الزكاة» name a ruling, they do not give one); a quote's
// word may take any prefix, and a «ة» turns «ت» before an ending («إباحته»).
const tied = (forms: string) =>
  fold(forms)
    .split('|')
    .map((w) => w.replace(/ه$/, '(?:ه|ت)'))
    .join('|');
const JUDGMENT_STATED = JUDGMENTS.map((j) => ({
  name: j.name,
  re: re(`‹[وف]?(?:${fold(j.stated)})(?:ا|ه)?›`),
  back: re(`‹ا?[وفبل]?(?:ال|لل)?(?:${tied(j.said)})(?:ه|ها|هم|ا|ات|ين|ون|ت|تم)?›`),
}));
/** every quote under these sentences */
const quotesOf = (ss: Sentence[]) => ss.flatMap((x) => x.cites.map((ct) => ct.quote));
/** device-named: each style's naming words (devices.ts NAMED), read in a quote as a judgment's are */
const DEVICE_NAMED = Object.entries(NAMED).map(([id, forms]) => ({
  id,
  // no «ا» before the word, as a judgment's may take («أنكر» is not «نكر», «أجمع» not «جمع»), and «ك» may («كالتأكيد»)
  re: re(`‹[وفبلك]?(?:ال|لل)?(?:${tied(forms)})(?:ه|ها|هم|ا|ات|ين|ون|ت|تم)?›`),
}));
/** The style labels of a point that none of its quotes names (`khatm` and `ikhtiyar` are read otherwise). */
export function unnamedDevices(devices: readonly string[], quotes: string[]): string[] {
  const said = quotes.map(fold);
  return devices.filter((id) => {
    const d = DEVICE_NAMED.find((x) => x.id === id);
    return d !== undefined && !said.some((q) => d.re.test(q));
  });
}
/** The judgments a heading states that its quotes never say, by name and the heading's word. */
export function unbackedJudgments(heading: string, quotes: string[]): string[] {
  if (/[؟?]\s*$/.test(heading)) return [];
  const own = fold(
    plain(heading)
      .replace(/«[^»]*»/g, ' ')
      .replace(/⟦[^⟧]*⟧/g, ' '),
  );
  const said = quotes.map(fold);
  return JUDGMENT_STATED.flatMap((j) => {
    const hit = j.re.exec(own);
    return hit && !said.some((q) => j.back.test(q)) ? [`${j.name} («${hit[0].trim()}»)`] : [];
  });
}
/** A sentence that names a refuted party or its claim and says, in Tibyan's own words, that it is wrong, or null. */
export function reportedToRefute(text: string): string | null {
  const own = tibyanWords(text);
  const party = REFUTED_PARTY.exec(own);
  const wrong = party && SAYS_WRONG.exec(own);
  return party && wrong ? `${party[0].trim()} … ${wrong[0].trim()}` : null;
}
/** Tibyan's own words: quotes and Quran tokens out (a book's name in «…» is kept: «في «الميسر»»). */
const tibyanWords = (text: string) =>
  fold(plain(text))
    .replace(/«\s*((?:التفسير )?(?:الميسر|اليسير))\s*»/g, ' $1 ')
    .replace(/«[^»]*»/g, ' «» ')
    .replace(/⟦[^⟧]*⟧/g, ' ⟦⟧ ');
export function shortBookName(text: string): string | null {
  const f = fold(plain(text)).replace(/⟦[^⟧]*⟧/g, ' ⟦⟧ ');
  const y = YASIR_BOOK.exec(f);
  if (y) return y[0].trim();
  const own = tibyanWords(text);
  for (const m of own.matchAll(MUYASSAR)) {
    const near = own.slice(Math.max(0, m.index! - 30), m.index! + m[0].length + 30);
    if (!GAMBLING_NEAR.test(near)) return m[0].trim();
  }
  return null;
}
const SIDE =
  'الشرق|الغرب|الشمال|الجنوب|القبله|اليمين|اليسار|مني|عرفه|عرفات|مكه|المدينه|اليمن|الشام|العراق|البحر|البر|السماء|الارض|الكعبه|الباب|الجبل|البلاد|هذه البلاد|ابيه|امه|ابيها|امها|ابويه|الاب|الام|الاباء|الامهات|الرجال|النساء';
const BOOK_LOGIC = re(
  `‹[وف]?(?:اما )?من جهه›(?! (?:${SIDE})›| الي جهه)|‹[وف]?من حيث (?:ال[^ ]+|هو|هي|هم|هما|كونه|كونها|كون)›|‹[وفب]?باعتبار›|‹(?:اعم|اخص) (?:من|منه|منها|منهما)›|‹(?:عموم وخصوص|العموم والخصوص)›|‹(?:ال)?صف(?:ه|ات) (?:ال)?(?:متعديه|لازمه)›|‹بعد التدقيق›|‹[وف]?التحقيق ان›`,
);
export function bookLogic(text: string): string | null {
  return BOOK_LOGIC.exec(tibyanWords(text))?.[0].trim() ?? null;
}
const VAGUE = [
  re('‹(?:كل|كلا) ?(?:واحد )?منهما (?:اوسع|اعم|اخص|اضيق|اشمل|اكثر) من الاخر(?: (?:من جهه|في شيء|من وجه|في امر|في جهه))?$'),
  re('^(?:[وف]?(?:فيه|في ذلك|في المساله|في هذا|المساله فيها) )?تفصيل$'),
  re('^(?:بينهما|بينهن|بينها) (?:فرق|اختلاف|تفاوت)$'),
  re('^لكل (?:واحد )?منهما معني(?: (?:يناسبه|يخصه|خاص|خاص به|مختلف))?$'),
];
const VAGUE_VIEW = [
  re('^(?:ال)?خلاف في '),
  re('^(?:فيه|في ذلك|في المساله) (?:خلاف|قولان|اقوال|ثلاثه اقوال)$'),
  re('^(?:قول|راي|معني|وجه) (?:اخر|ثالث|ثان|رابع)$'),
  re('^(?:غير ذلك|اقوال اخري)$'),
];
/** A view label or heading that names only a category («فيه تفصيل», «كلٌّ منهما أوسع من الآخر من جهة»). */
export function vagueLabel(text: string, view: boolean): boolean {
  const t = fold(plain(text))
    .replace(/[؟?.،:!]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  return VAGUE.some((r) => r.test(t)) || (view && VAGUE_VIEW.some((r) => r.test(t)));
}

/** A cite of al-Samarra'i that falls inside words he quotes (quotedSpans): the quoted span, or null. */
async function quotedAround(cite: Cite, ctx: RulesContext): Promise<string | null> {
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  const ix = looseIndexOf(seg);
  const q = normaliseLoose(cite.quote);
  const at = q ? ix.loose.indexOf(q) : -1;
  if (at < 0) return null;
  const from = ix.map[at]!;
  const to = ix.map[at + q.length - 1]! + 1;
  const span = quotedSpans(seg).find(([a, b]) => from < b && to > a);
  return span ? clip(seg.slice(span[0], span[1]), 120) : null;
}

/** Check one cite's surroundings for an excluded author: the offending phrase, or null. `marks`: the people the sentence marks. */
async function excludedAround(cite: Cite, sentence: string, marks: Marked[], ctx: RulesContext): Promise<string | null> {
  const book = bookOf(cite.seg);
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  // the cited book's author as the sentence names him, for the «قلت» exception: the words it marks for his card, or, for
  // the five tafsir authors (never marked), their names
  const authors = ctx.people ? bookAuthors(book, ctx.people) : new Set<string>();
  const five = ctx.people ? FIVE_AUTHORS.filter((n) => holderCards(n, ctx.people!).some((c) => authors.has(c.id))) : [];
  const author = [...marks.filter((m) => authors.has(m.id)).map((m) => m.form), ...five].map((x) => normaliseLoose(x));
  // in the segment: only the passage holding the quote (a «…» line joins passages that are not adjacent)
  for (const part of seg.split(/\s*\n…\n\s*|\s…\s/)) {
    if (!normaliseLoose(part).includes(normaliseLoose(cite.quote))) continue;
    const hit = excludedAt(part, cite.quote, sentence, book, author);
    if (hit) return `${hit}, in the segment`;
    break;
  }
  // in the full Ibn Kathir text: across the «…», where al-Yasir's cut hid who is speaking
  if (book === 'ibn-kathir' && ctx.fullText)
    for (const full of (await ctx.fullText(cite.seg)) ?? []) {
      if (!looseIndexOf(full).loose.includes(normaliseLoose(cite.quote))) continue;
      const hit = excludedAt(full, cite.quote, sentence, book, author);
      if (hit) return `${hit}, in the full text`;
      break;
    }
  return null;
}

// --- holders (class G) ---------------------------------------------------------------------------

const loose = (s: string) => normaliseLoose(s.replace(/ﷺ|رضي الله عنهما?|رحمه الله/g, ' '));
/** A holder's qualifier, not part of his name («مالك في رواية»), loose. */
const QUALIFIER_LOOSE = / في (?:روايه|الروايه الاخري|قول)(?: .*)?$/;
/**
 * Who a holder, or a name a sentence marks, is (D92): the person card it opens by people-check's lookup (`holderCards`),
 * keyed by its id, with every name the card knows, whole («سفيان الثوري», «سفيان», «الثوري»; its full name); or, where it opens no one card
 * or no cards are given, the name as written. The cards are the only list of a man's names.
 */
type Who = { key: string; card?: Card; names: string[] };
function whoIs(h: string, people?: Card[]): Who {
  const own = loose(h).replace(QUALIFIER_LOOSE, '');
  const cards = people ? holderCards(h, people) : [];
  if (cards.length !== 1) return { key: own, names: [own] };
  const card = cards[0]!;
  return { key: `@${card.id}`, card, names: [...new Set([own, ...[card.name, card.full, ...card.aliases].map(loose)])] };
}
/**
 * The men the weak-chain rulings name (writer.md; A3): Ibn 'Abbas (the al-'Awfi, Bishr and Ibn Jurayj routes) and al-Hasan
 * (Ma'mar), by their cards, or as the rulings write them where no cards are given; and Ibn Mas'ud, whom al-Tabari's Kufan
 * chains name bare («عن مسروق، عن عبد الله»).
 */
const isMan = (who: Who, id: string, name: string) => who.key === `@${id}` || who.key === loose(name);
const IBN_ABBAS = (who: Who) => isMan(who, 'ibn-abbas', 'ابن عباس');
const HASAN = (who: Who) => isMan(who, 'hasan', 'الحسن');
const IBN_MASUD = (who: Who) => isMan(who, 'ibn-masud', 'ابن مسعود') || who.key === loose('عبد الله بن مسعود');

/**
 * Words of a holder that, found in a cite, show the cite names him: each word of his name as the holder writes it
 * («الربيع بن أنس» → الربيع, انس), and each name his card knows, whole («ابن شهاب» for «الزهري»): never one word of
 * another of his names, which another man may share («مسلم» in «محمد بن مسلم الزهري»).
 */
const FILLER = new Set('ابن بن ابو ابي ابا عبد الله ام في روايه عنه الاخري من ال'.split(' '));
function holderSigns(h: string, who: Who): string[] {
  const signs = new Set<string>();
  const l = loose(h);
  const sig = l.split(' ').filter((w) => !FILLER.has(w) && w.length >= 3);
  if (sig.length) sig.forEach((w) => signs.add(w));
  else signs.add(l);
  for (const n of who.names) signs.add(n);
  // al-Tabari's Kufan chains name Ibn Mas'ud bare: «عن مسروق، عن عبد الله». His students' names make it him.
  if (IBN_MASUD(who)) for (const s of IBN_MASUD_STUDENTS) signs.add(`${s} عن عبد الله`);
  return [...signs];
}
/**
 * A man's names as an al-Tabari chain or Ibn Kathir's «وقال X عن ابن عباس» writes them, for the weak-chain checks: each
 * of his names whole («ابن إسحاق», «محمد بن إسحاق», «الربيع بن أنس», «الربيع»: the names as written and his card's),
 * never one word of a longer name («إسحاق» in «حدثنا إسحاق» is not Ibn Ishaq; «أنس» is not al-Rabi' b. Anas). A given
 * name with no «بن» in it counts only standing alone: not after «بن/أبي» nor before «بن» («علي بن زيد» is not 'Ali,
 * «عبد الله بن عمر» not Ibn Mas'ud). «إسحاق», «أبي» («حدثني أبي»), «أحمد» and «محمد» never count alone: in the books'
 * chains each is many men (NOT_ALONE_IN_CHAIN, a list over the books' unmarked text).
 */
function chainForms(names: string[], who?: Who): string[] {
  const forms = new Set<string>();
  for (const n of [...names, ...(who?.names ?? [])]) {
    const l = loose(n).replace(QUALIFIER_LOOSE, '');
    if (l && !NOT_ALONE_IN_CHAIN.has(l)) forms.add(l);
  }
  if (who && IBN_MASUD(who)) for (const s of IBN_MASUD_STUDENTS) forms.add(`${s} عن عبد الله`);
  return [...forms];
}
const NOT_ALONE_IN_CHAIN = new Set(['اسحاق', 'ابي', 'احمد', 'محمد']);
const formSource = (form: string) => {
  const w = form
    .split(' ')
    .map((x, i) => (x === 'بن' || x === 'ابن' ? '(?:بن|ابن)' : /^اب[ويا]$/.test(x) ? 'اب[ويا]' : i === 0 && x.startsWith('ال') ? `(?:ال|ل)${x.slice(2)}` : x));
  // a given name with no «بن» or kunya in it («علي», «عبد الله») stands alone: not a father's name, nor carried on
  // (a student's phrase «الأحوص عن عبد الله» keeps his kunya before it: «أبي الأحوص»)
  const one = !/^(?:اب[ويا]|ام|ابن) |(?:^| )(?:بن|ابن|عن) /.test(form);
  return `${one ? '(?<!(?:بن|ابن|اب[ويا]|ام) )' : ''}‹[وفلب]?${w.join(' ')}ا?›${one ? '(?! (?:بن|ابن) )' : ''}`;
};
/** Does a cite's quote (loose, padded with spaces) name this man by one of his chain forms? */
const namesIn = (q: string, forms: string[]) => forms.some((f) => re(formSource(f)).test(q));
/** The last name-word (loose) of Ibn Mas'ud's students, who in al-Tabari's chains say only «عن عبد الله». */
const IBN_MASUD_STUDENTS = ['مسروق', 'علقمه', 'وايل', 'شقيق', 'الاسود', 'الاحوص', 'زر', 'مره', 'عبيده', 'الزعراء'];
/** Does a cite's quote (loose, padded with spaces) carry this sign, allowing a clitic («عن», «وقال» are separate words) and
 * the accusative alef al-Tabari writes after a name («سألت مجاهدًا», «فأتى مسروقًا»). */
const carries = (q: string, sign: string) => (sign.includes(' ') ? q.includes(` ${sign} `) : re(`‹[وفلب]?${sign.replace(/^ال/, '(?:ال|ل)')}ا?›`).test(q));

/**
 * How far before a quote its chain («حدثنا… عن مجاهد قال:») may start, and how far after it a list of
 * others who said the same («…، وكذا قال مجاهد وعطاء») may run, in loose characters.
 */
const CHAIN_BACK = 250;
const ALSO_AHEAD = 150;
/**
 * A cite's quote with the words around it in its segment, where the chain and the «وكذا قال…» list name
 * who said it. An excluded author ends the reach: names past him are his report, not this quote's chain
 * (2:1: «…ولم يفسروها [حكاه القرطبي في تفسيره عن أبي بكر وعمر…]»). Brackets do not: they are Ibn Kathir's
 * own words (D56), often his own list of who said it.
 */
/** The line of the segment a cite's quote sits in (loose, padded): an al-Tabari report, an Ibn Kathir paragraph. A
 *  sound cite whose line names a man may carry his words though his name is too far back for `withChain`. */
async function lineOf(cite: Cite, ctx: RulesContext): Promise<string> {
  const seg = await ctx.segText(cite.seg);
  if (!seg) return '';
  const ix = looseIndexOf(seg);
  const q = normaliseLoose(cite.quote);
  const at = ix.loose.indexOf(q);
  if (at < 0) return '';
  const from = ix.map[at]!;
  const to = ix.map[Math.min(at + q.length, ix.map.length) - 1]!;
  const end = seg.indexOf('\n', to);
  return ` ${normaliseLoose(seg.slice(seg.lastIndexOf('\n', from) + 1, end < 0 ? seg.length : end))} `;
}
async function withChain(cite: Cite, ctx: RulesContext): Promise<string | null> {
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  const q = normaliseLoose(cite.quote);
  const wordsOf = (raw: string) => lex(raw).flatMap((x) => (x.k === 'w' ? [x.w] : []));
  const barrier = (ws: string[]) => {
    const at = new Set(excludedIn(ws).map((n) => n.at));
    return ws.map((_, i) => at.has(i));
  };
  const around = (part: string): string | null => {
    const ix = looseIndexOf(part);
    const at = ix.loose.indexOf(q);
    if (at < 0) return null;
    const from = ix.map[at]!;
    const to = ix.map[at + q.length - 1]! + 1;
    let start = ix.map[Math.max(0, at - CHAIN_BACK)]!;
    let end = ix.map[Math.min(ix.loose.length - 1, at + q.length + ALSO_AHEAD)]! + 1;
    // al-Tabari numbers each report («٢٣١٦-»): a quote's chain is its own report's, never the one before or after it
    if (bookOf(cite.seg) === 'tabari') {
      const mark = REPORT_MARK;
      const own = [...part.slice(start, from).matchAll(mark)].at(-1);
      if (own) start += own.index!;
      const next = part.slice(to, end).search(mark);
      if (next >= 0) end = to + next;
    }
    const before = wordsOf(part.slice(start, from));
    const after = wordsOf(part.slice(to, end));
    const bb = barrier(before).lastIndexOf(true);
    const ab = barrier(after).indexOf(true);
    return [...before.slice(bb + 1), q, ...after.slice(0, ab < 0 ? after.length : ab)].join(' ');
  };
  let found: string | null = null;
  for (const part of seg.split(/\s*\n…\n\s*|\s…\s/)) {
    found = around(part);
    if (found) break;
  }
  // al-Yasir's «…» cut can fall between a report and its chain («… \n…\n وعنه رواية أخرى»): for Ibn Kathir,
  // the full text's window counts too
  if (found && bookOf(cite.seg) === 'ibn-kathir' && ctx.fullText)
    for (const full of (await ctx.fullText(cite.seg)) ?? []) {
      const more = around(full);
      if (more) return `${found} ${more}`;
    }
  return found;
}

/** An al-Tabari report number («٢٣١٦-»), at a line start or after a full stop or closing quote: reports often run on. */
/** Where one al-Tabari report ends and the next text begins: a report number («١٠١٧ -»), a «* * *» break,
 *  or al-Tabari's own voice («قال أبو جعفر»), so his own words after a report are not read as that report. */
const REPORT_MARK = /(?:^|\n|[.»"]\s+)(?:[٠-٩0-9]{3,5}\s?[-–]|\*\s?\*\s?\*|قال أبو جعفر)/g;
/** al-Tabari's chains the maintainer ruled too weak to make a holder alone (writer.md, checker.md). */
type Weak = 'awfi' | 'bishr' | 'jurayj' | 'mamar' | 'missing' | 'abandoned' | 'weak' | 'hudhali';
const WEAK_LABEL: Record<Weak, string> = {
  awfi: "the al-'Awfi family chain («محمد بن سعد… حدثني عمي»)",
  bishr: "Bishr b. 'Umara from al-Dahhak",
  jurayj: "Ibn Jurayj straight to Ibn 'Abbas (a missing link)",
  mamar: "Ma'mar straight to al-Hasan («معمر عن الحسن»: a missing link, Ma'mar never heard al-Hasan)",
  missing: '«حُدِّثت عن», «عمن حدثه», «عن رجل» or «بلغني» (an unnamed link)',
  abandoned:
    'a narrator the critics abandoned (ليث بن أبي سليم، حسين بن قيس، الحكم بن ظهير، جابر الجعفي، الكلبي، مقاتل بن سليمان، أبو مالك النخعي، النضر أبو عمر الخزاز، الحسن بن عمارة، ثوير بن أبي فاختة، عمرو بن ثابت، يوسف بن خالد السمتي، عمرو بن عبيد، جويبر بن سعيد، الفرات بن السائب، عبد الوهاب بن مجاهد)',
  weak: 'a weak narrator (يزيد بن أبي زياد: ضعيف، كبر فتغيّر؛ الحارث الأعور: ضعيف، كذّبه الشعبي؛ ابن لهيعة: ضعيف، اختلط بعد احتراق كتبه، إلا من رواية ابن المبارك وابن وهب والمقرئ)',
  hudhali: 'Abu Bakr al-Hudhali, whom the critics abandoned («أبي بكر الهذلي», «وأبي بكر -يعني الهذلي-», «أبي بكر عن الحسن»)',
};
/** Narrators the critics abandoned (متروك; Ibn Hajar «فتُرك»): a chain through one is weak for whoever it reaches. */
const ABANDONED =
  / (?:عن|حدثنا|حدثني|اخبرنا|قال) ليث | حسين بن قيس | حنش عن عكرم\S* | الحكم بن ظهير | جابر الجعفي | جابر بن يزيد (?:الجعفي|بن الحارث) | عن الكلبي | مقاتل بن سليمان | عبد الملك بن (?:ال)?حسين | النضر (?:بن عبد الرحمن|ابو عمر) | ابو عمر الخزاز | الحسن بن عماره | ثوير | عمرو بن ثابت | يوسف بن خالد | عمرو بن عبيد (?!الله )| جويبر | (?:ال)?فرات بن السايب | عبد الوهاب بن مجاهد | سمعت ليثا? | جابر عن (?:مجاهد|عكرمه|عامر|الشعبي|ابي جعفر|محمد بن علي|عطاء|طاوس|سالم|الحكم|القاسم) /;
/** Narrators the critics call weak, not abandoned (ضعيف): still too weak to make a holder alone. Al-Harith al-A'war
 *  (al-Sha'bi called him a liar) goes bare in al-Tabari's chains as «عن الحارث، عن علي»: a bare «الحارث» is he only
 *  there or next to «الأعور» («الحارث بن سويد، عن علي» is another man). */
const WEAK_NARRATOR = / يزيد بن ابي زياد | الحارث الاعور | الاعور الحارث | الحارث عن علي (?!بن (?!ابي طالب ))/;
/** Ibn Lahi'a: weak (he mixed after his books burnt), except from those Ibn Hajar calls «أعدل» in him: Ibn al-Mubarak, Ibn Wahb, al-Muqri'. */
const LAHIA = / (?:عبد الله )?(?:بن|ابن) لهيعه /;
/** More weak narrators (ضعيف): Isma'il b. Muslim al-Makki (from al-Hasan; not al-'Abdi), Tarif b. Shihab Abu Sufyan al-Sa'di, Hafs b. 'Umar al-'Adani, 'Ali b. Zayd b. Jud'an and Ishaq b. Yahya b. Talha (when they pass a report on), Muhammad b. 'Awn al-Khurasani. */
const WEAK_MORE =
  / اسماعيل بن مسلم (?:المكي )?عن الحسن | طريف بن شهاب | ابي سفيان السعدي | حفص بن عمر العدني | حفص بن عمر (?:قال )?(?:حدثنا|عن) الحكم بن ابان | علي بن زيد (?:بن جدعان )?عن | اسحاق بن يحيي (?:بن طلحه )?عن | محمد بن عون الخراساني /;
const LAHIA_SOUND =
  / (?:ابن وهب|ابن المبارك|عبد الله بن المبارك|المقرئ|عبد الله بن يزيد)(?: قال)? (?:اخبرني|اخبرنا|حدثني|حدثنا|عن) (?:عبد الله )?(?:بن|ابن) لهيعه /;
/** Abu Bakr al-Hudhali (متروك): «أبي بكر الهذلي», «وأبي بكر -يعني الهذلي-», and a bare Abu Bakr from al-Hasan or
 *  Qatada, whose student he was (Abu Bakr b. 'Ayyash was born too late to hear al-Hasan). Not «أبو بكر بن عياش»,
 *  nor Abu Bakr al-Siddiq. */
const HUDHALI = / [وف]?اب[وي] بكر (?:يعني )?الهذلي | [وف]?اب[وي] بكر عن (?:الحسن|قتاده) /;
/** A bare Abu Bakr: al-Hudhali when the same report names him so elsewhere. */
const BARE_ABU_BAKR = / [وف]?اب[وي] بكر (?!بن |الصديق |رضي )/;
/** Ma'mar right before al-Hasan («معمر، عن الحسن», «معمر قال، قال الحسن»): Ma'mar never heard al-Hasan.
 *  Not «أبو معمر», nor «الحسن بن …». Like Ibn Jurayj to Ibn 'Abbas, it breaks the chain for al-Hasan only:
 *  «معمر، عن الحسن وقتادة» still reaches Qatada. */
const MAMAR_HASAN = /(?<! ابو) معمر (?:عن|قال(?: قال)?) الحسن (?!بن )/;
/** An unnamed man in the chain («عمن حدثه», «عن رجل», «فيما بلغنا»): a missing link, like «حُدِّثت عن». */
/* «جعفر بن محمد، عن أبيه، عن علي»: mursal, Muhammad al-Baqir never met 'Ali. «عن رجل» counts only as a chain link («عن رجل، عن…», «عن رجل من…»), not in a question («سألت الحسن عن رجل…») */
// an unnamed sheikh too: «حدثني شيخ من غافق», «عن شيخ لم يسمه», «عن بعض أشياخه», «عن أشياخ منهم»
const UNNAMED =
  / (?:عمن حدثه|عمن سمع|عمن ذكره|عمن اخبره|عن رجل (?:عن|من)|حدثني رجل|عمن لا يتهم|عن بعض اهل|فيما بلغنا|بلغني|(?:حدثني|حدثنا|اخبرني|اخبرنا|عن|سمعت) (?:شيخ|شيخا|بعض اشياخ\S*|اشياخ)|بعض اشياخنا|جعفر بن محمد عن ابيه (?:عن|ان) علي\S*) /;
const cardIndex = new WeakMap<Card[], { byKey: Map<string, string[]>; byId: Map<string, Card> }>();
/** The cards a holder opens, by people-check's own lookup (`holderNameKey`, `cardsByKey`). Two cards can share an alias: all are returned. */
export function holderCards(h: string, people: Card[]): Card[] {
  let ix = cardIndex.get(people);
  if (!ix) {
    ix = { byKey: cardsByKey(people), byId: new Map(people.map((c) => [c.id, c])) };
    cardIndex.set(people, ix);
  }
  return (ix.byKey.get(holderNameKey(h)) ?? []).map((id) => ix.byId.get(id)!);
}
/** Card kinds for people the Quran tells of (prophets, figures of its stories), never a scholar holding a view. */
const QURAN_FIGURE = new Set(['quran', 'story']);
/**
 * The person cards of a segment book's author (D92), read from the data, not a list of names: a card of kind «author»
 * whose full name holds the author's name as books.ts gives it («إسماعيل بن عمر بن كثير» in «إسماعيل بن عمر بن كثير
 * البصروي»), or that is the book itself by its title, for a book a committee wrote or abridged («التفسير الميسر»,
 * «اليسير في اختصار تفسير ابن كثير»). A part of a book («ibn-uthaymin-tafsir») and each of al-Samarra'i's books are found
 * through books.ts too.
 */
const authorIndex = new WeakMap<Card[], Map<string, ReadonlySet<string>>>();
const padLoose = (x: string) => ` ${normaliseLoose(x)} `;
export function bookAuthors(book: string, people: Card[]): ReadonlySet<string> {
  let byBook = authorIndex.get(people);
  if (!byBook) authorIndex.set(people, (byBook = new Map()));
  let ids = byBook.get(book);
  if (!ids) {
    const b = bookById.get(book);
    ids = new Set(
      b
        ? people
            .filter((c) => c.kind === 'author' && (padLoose(c.full).includes(padLoose(b.author)) || padLoose(c.full) === padLoose(b.title)))
            .map((c) => c.id)
        : [],
    );
    byBook.set(book, ids);
  }
  return ids;
}
/** Is this card the author of one of these segment books? */
const authorOf = (card: Card | undefined, books: Iterable<string>, people: Card[] | undefined) =>
  !!card && !!people && [...books].some((b) => bookAuthors(b, people).has(card.id));
/**
 * A holder that is a group the glossary defines («الأئمة الأربعة», «المالكية»): a form one of its entries lists in
 * `holders`, compared as people-check compares names.
 */
const groupHolder = (h: string, glossary: Term[] | undefined) => !!glossary?.some((t) => t.holders?.some((g) => holderNameKey(g) === holderNameKey(h)));
/**
 * The al-Tabari report a cite quotes, loose: `head`, its chain from its number («٢٣١٦-») to the quote, with the quote's
 * first words (a quote can open with «قال ابن عباس» after «قال ابن جريج،»); `whole`, the report to the next number.
 * The number is found however far back: a long report can tell a story between its chain and the words quoted, and
 * the holder's name may come again near them (2:228: «جويبر، عن الضحاك في قوله: "…" يعني الولد قال:»).
 * Null for al-Tabari's own words.
 */
async function tabariReport(cite: Cite, ctx: RulesContext): Promise<{ head: string; whole: string } | null> {
  if (bookOf(cite.seg) !== 'tabari') return null;
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  const ix = looseIndexOf(seg);
  const q = normaliseLoose(cite.quote);
  const at = ix.loose.indexOf(q);
  if (at < 0) return null;
  const from = ix.map[at]!;
  const last = [...seg.slice(0, from).matchAll(REPORT_MARK)].at(-1);
  if (!last) return null;
  if (!/^\s*[٠-٩0-9]/.test(last[0].replace(/^[.»"\s]+/, ''))) return null; // al-Tabari's own words, not a report
  const start = last.index! + last[0].length;
  const next = seg.slice(from + 1).search(REPORT_MARK);
  const end = next < 0 ? seg.length : from + 1 + next;
  const opening = q.split(' ').slice(0, 4).join(' ');
  return { head: ` ${normaliseLoose(seg.slice(start, from))} ${opening} `, whole: ` ${normaliseLoose(seg.slice(start, end))} ` };
}
/** A holder al-Hudhali's report reaches by another route too: named after «عن» before Abu Bakr («عن جرير بن حازم
 *  ومبارك عن الحسن، وأبي بكر عن الحسن وقتادة»: al-Hasan has Jarir's route, Qatada only al-Hudhali's). */
function otherRoute(head: string, forms: string[]): boolean {
  const ab = head.search(/ [وف]?اب[وي] بكر /);
  const before = ab < 0 ? '' : `${head.slice(0, ab)} `;
  return forms.some((f) => re(` عن ${formSource(f)}`).test(before));
}
/** The weak chain of the report a cite quotes (al-Tabari's, or Ibn Kathir's own weak routes to Ibn 'Abbas). */
async function weakChain(cite: Cite, ctx: RulesContext): Promise<Weak | null> {
  if (bookOf(cite.seg) === 'ibn-kathir') return ibnKathirWeakHead(cite, ctx);
  const report = await tabariReport(cite, ctx);
  if (!report) return null;
  const { head } = report;
  if (/^ (?:كما )?و?(?:حدثت|حدثنا عن) /.test(head)) return 'missing'; // also «وحُدِّثت عن», «كما حُدِّثت عن»
  if (UNNAMED.test(head)) return 'missing';
  if (head.includes(' محمد بن سعد ') && head.includes(' حدثني عمي ')) return 'awfi';
  if (head.includes(' بشر بن عماره ') && head.includes(' ابي روق ')) return 'bishr';
  if (/ ابن جريج (?:قال )?(?:قال|عن) ابن عباس /.test(head)) return 'jurayj';
  if (ABANDONED.test(head)) return 'abandoned';
  if (WEAK_NARRATOR.test(head)) return 'weak';
  if (LAHIA.test(head) && !LAHIA_SOUND.test(head)) return 'weak';
  if (WEAK_MORE.test(head)) return 'weak';
  // after the kinds that are weak for every holder: al-Hudhali's strand may sit beside a sound one
  if (HUDHALI.test(head) || (BARE_ABU_BAKR.test(head) && / [وف]?(?:يعني )?الهذلي /.test(report.whole))) return 'hudhali';
  if (MAMAR_HASAN.test(head)) return 'mamar';
  return null;
}
/** Is this weak chain weak for this person? «حُدِّثت عن», an abandoned or weak narrator: for anyone in it; Ma'mar to
 *  al-Hasan: for al-Hasan; the al-'Awfi, Bishr and Ibn Jurayj routes: for Ibn 'Abbas; al-Hudhali: for whoever has
 *  no other route in the same report. */
async function weakFor(w: Weak | null, who: Who, forms: string[], cite: Cite, ctx: RulesContext): Promise<boolean> {
  if (w === 'missing' || w === 'abandoned' || w === 'weak') return true;
  if (w === 'mamar') return HASAN(who);
  if (w === 'hudhali') {
    const report = await tabariReport(cite, ctx);
    return !report || !otherRoute(report.head, forms);
  }
  return w !== null && IBN_ABBAS(who);
}

/**
 * Ibn Kathir names a weak route himself just before the words he quotes: «وقال العوفي عن ابن عباس»,
 * «وقال الضحاك عن ابن عباس», «وقال ابن جريج عن ابن عباس». Only the clause the quote sits in counts.
 */
async function ibnKathirWeakHead(cite: Cite, ctx: RulesContext): Promise<Weak | null> {
  const seg = await ctx.segText(cite.seg);
  if (!seg) return null;
  const ix = looseIndexOf(seg);
  const at = ix.loose.indexOf(normaliseLoose(cite.quote));
  if (at < 0) return null;
  const from = ix.map[at]!;
  const clause =
    seg
      .slice(Math.max(0, from - 200), from)
      .split(/[.؛\n]/)
      .at(-1) ?? '';
  const opening = normaliseLoose(cite.quote).split(' ').slice(0, 5).join(' ');
  const head = ` ${normaliseLoose(clause)} ${opening} `;
  if (/ العوفي (?:عن|قال) ابن عباس /.test(head)) return 'awfi';
  if (/ الضحاك (?:عن|قال) ابن عباس /.test(head)) return 'bishr';
  if (/ ابن جريج (?:قال )?(?:عن|قال) ابن عباس /.test(head)) return 'jurayj';
  return null;
}

// --- hadith (class B, D46) -----------------------------------------------------------------------

/** The Prophet ﷺ quoted: «قال رسول الله ﷺ», «أن النبي ﷺ قال», «قوله ﷺ:», or «…» right after ﷺ. */
const PROPHET_QUOTE = [
  re('‹[وف]?قال (?:رسول الله|النبي)›'),
  re('‹(?:رسول الله|النبي) ?ﷺ? ?(?:انه )?(?:قال|يقول|كان يقول)›'),
  re('‹(?:[وف]?قال|يقول|قوله|بقوله) ﷺ'),
  /(?<!(?:للنبي|لرسول الله|للرسول) ?)ﷺ\s*[:،]?\s*(?:(?:[وف]?قال|يقول|بقوله|قوله)\s*[:،]?\s*)?«/,
  // the red-team's commonest form: «وفي الحديث: «…»», «كما في الحديث», «وفي حديث معاذ: «…»», «حديث: «…»»
  re('‹(?:ال)?حديث›[^«»⟦.؛]{0,40}«(?!(?:الميسر|المحرر|المختصر|السراج)»)'),
  // a collection named as the place of a quoted text: «وفي السنن: «…»»
  re('‹في (?:السنن|المسند|المسانيد|الصحيح|الصحيحين)›[^«»⟦.؛]{0,30}«'),
  // the Prophet ﷺ answering in a dialogue: «قال معاذ للنبي ﷺ: … فقال: «لا…»», «… ثم قال له: «…»»
  re('ﷺ[^«⟦]{0,250}?‹[وف]?قال(?: (?:له|لها|لهم|لهما))?› ?: ?«'),
];
/**
 * A collection, or a grader who graded it («صححه الترمذي»). «رُوي» is not a collection.
 */
const HADITH_SOURCE = re(
  '‹(?:[وف]?(?:رواه|رواها|روياه|اخرجه|اخرجاه|اخرجها|اخرج|خرجه|خرجاه)|في الصحيح|[وف]?الصحيحين|متفق عليه|[وفل]?البخاري|[وفل]?مسلم|' +
    '[وف]?صحيح (?:البخاري|مسلم|ابن حبان|ابن خزيمه)|صحيحه|صحيحيهما|[وف]?صححه|[وف]?حسنه|' +
    // a compiler who reports it («روى الإمام أحمد», «وروى أصحاب كتب السنن»), and the books of Sunan
    '[وف]?(?:روي|يروي|اخرج|خرج)(?: الامام| الحافظ)? (?:احمد|ابو داود|ابي داود|الترمذي|النسائي|ابن ماجه|مالك|الشافعي|الحاكم|ابن حبان|البيهقي|الطبراني|الدارمي|الدارقطني|ابن خزيمه|عبد الرزاق|ابن ابي شيبه|اصحاب السنن|اصحاب كتب السنن|اهل السنن)|' +
    '[وف]?(?:في )?كتب السنن)›',
);
/**
 * A grade with no collection: «ثبت عن النبي ﷺ», «صحّ عنه», «في الحديث الصحيح», «حديث حسن», «إسناده جيد», «من طرق يشد
 * بعضها بعضا», and a verdict against it («لا أصل له», «موضوع», «لا يصح عن»). «حسن» only in a grading phrase, because
 * the bare word is an everyday adjective («عدل حسن»). It is a grade only in a scholar's mouth: the sentence names him
 * (one of the five tafsir authors, or a scholar's or author's card it marks), or points back to him («صحّ عنده»). In
 * Tibyan's own voice it is a warning.
 */
const OWN_GRADE = re(
  '‹(?:[وف]?صحيح|(?<!في )الصحيح|[وف]?صح|حسن صحيح|حديث حسن|اسناده حسن|سنده حسن|بسند حسن|باسناد حسن|حسن لغيره|' +
    '[وف]?ثبت عن|[وف]?ثبت في|يشد بعضها بعضا|اسناده جيد|بسند جيد|باسناد جيد|اسناده صحيح|بسند صحيح|باسناد صحيح|' +
    'حسن غريب|صحيح غريب|لا اصل له|حديث موضوع|انه موضوع|وهو موضوع|(?:لا|لم) (?:يصح|يثبت) (?:عن|رفعه|اسناده|سنده))›',
);
/**
 * The authors of the five tafsir books every verse is explained from (al-Tabari, Ibn Kathir, al-Sa'di, «التفسير
 * الميسر», Ibn 'Uthaymin): never marked as names (writer.md «Names»), so they are read by their names. The rule itself
 * is this list. Every other person is read from the writer's marks (D92, `RulesContext.names`), never from a list of words.
 */
export const FIVE_AUTHORS = ['ابن كثير', 'الطبري', 'ابن جرير', 'السعدي', 'ابن سعدي', 'ابن عثيمين', 'العثيمين', 'التفسير الميسر'];
/** The cards of the five tafsir authors, by their names (FIVE_AUTHORS): the name marks that are refused. */
export const fiveAuthorIds = (people: Card[]): ReadonlySet<string> => new Set(FIVE_AUTHORS.flatMap((n) => holderCards(n, people).map((c) => c.id)));
let fiveAuthorsRe: RegExp | undefined;
const fiveAuthors = { test: (f: string) => (fiveAuthorsRe ??= re(`‹[وفل]?(?:${FIVE_AUTHORS.map((n) => escapeRe(fold(n))).join('|')})›`)).test(f) };
/** A pronoun back to a grader named before («صحّ عنده»). */
const GRADER_BACK = re('‹(?:عنده|عندهما|عندهم)›');

/** A sentence that is only a hadith's grade or collection («رواه البخاري ومسلم.», «وإسناده صحيح.»): it opens
 *  with one and quotes nothing. */
const GRADE_OPENING = re(
  '^ ?(?:[وف]?(?:هو|وهو) )?(?:[وف]?(?:رواه|رواها|روياه|اخرجه|اخرجاه|اخرجها|خرجه|خرجاه|صححه|حسنه|اسناده|سنده)|في الصحيح|في الصحيحين|متفق عليه|حديث (?:صحيح|حسن))›',
);
function gradeOnly(sentence: string): boolean {
  const f = fold(plain(sentence));
  return GRADE_OPENING.test(f) && !/[«⟦]/.test(sentence) && wordCount(sentence) <= 16;
}
/** A sentence that goes on with the report before it: the same hadith («وفي الحديث نفسه», «وفي آخر الحديث»,
 *  «وفي رواية/لفظ»), or the story told on («فقال ﷺ: «…»», «فقيل لأبي هريرة…», «فلما أراد…»). */
const REPORT_GOES_ON = re(
  '^ ?(?:وفي (?:الحديث نفسه|نفس الحديث|اخر الحديث|اخره|روايه|لفظ)|ف(?:قال|قالت|قالوا|قيل|لما|دعاه|دعا|ساله|سالوه|اجابه|امر|امره|اخبره|ذكر|ذكره|نزلت|نزل)(?:ه|ها|هم)?›)',
);
/** «فقال: «…»» or «وقال: «…»» right after a sentence naming the Prophet ﷺ: his words, the subject left in the sentence
 *  before («وروى ابن أبي حاتم عن رجل من الصحابة أن النبي ﷺ خطب في حجة الوداع. فقال: «…»», 2:279 before its fix). */
const SAYS_ON = re('^ ?[وف]قال ?: ?«');
const NAMES_PROPHET = re('‹(?:[وفبل]?النبي|[وفبل]?رسول الله) ?ﷺ');
function prophetGoesOn(list: Sentence[], at: number, f: string): boolean {
  return at > 0 && SAYS_ON.test(f) && NAMES_PROPHET.test(fold(plain(list[at - 1]!.text)));
}
const SOURCED_RANK = { yes: 2, own: 1, no: 0 } as const;
/**
 * Is a hadith's sentence sourced: by a collection or a graded grade in it, in the sentences it continues back to the
 * report's start, or in the next sentence when that is only the grade? 'own': only by a grade in Tibyan's own voice.
 */
function hadithSourced(list: Sentence[], at: number, grader: (text: string) => boolean): 'yes' | 'own' | 'no' {
  let own = false;
  const graded = (text: string) => {
    const f = fold(plain(text));
    if (HADITH_SOURCE.test(f)) return true;
    if (OWN_GRADE.test(f)) {
      if (grader(text)) return true;
      own = true;
    }
    return false;
  };
  for (let k = at; k >= 0; k--) {
    if (graded(list[k]!.text)) return 'yes';
    if (!REPORT_GOES_ON.test(fold(plain(list[k]!.text)))) break;
  }
  const next = list[at + 1];
  if (next !== undefined && gradeOnly(next.text)) {
    if (graded(next.text)) return 'yes';
    // «وإسناده صحيح.» after «وذكر ابن كثير أن النبي ﷺ قال: «…»»: the scholar of the sentence before grades it
    if (own && grader(list[at]!.text)) return 'yes';
  }
  return own ? 'own' : 'no';
}

// --- readings (class F, D63) ---------------------------------------------------------------------

const OTHER_READING = re('‹قراءه اخري›');
/** A codex or irregular reading: never «وفي قراءة أخرى», which is for the ten. */
const NON_CANONICAL = re('(?:ابن مسعود|حرف ابي|قراءه ابي|مصحف|شاذ|شواذ|شذوذ|‹[وف]?شذ›)');

// --- direct speech (U0) --------------------------------------------------------------------------

/**
 * Allah's speech framed as direct speech. «قال/يقول الله» may name whom He addressed before the colon
 * («قال الله لآدم:»), in up to 4 words with no other verb («قال الله هذا لليهود الذين قالوا:» is not it).
 * «قوله/قول الله» takes only honorifics before the colon: «قول الله تعالى يكون شرعيًا…:» is a topic, not speech.
 */
const HONORIFIC = '(?: (?:تعالي|عز وجل|جل وعلا|سبحانه|سبحانه وتعالي|تبارك وتعالي|جل ثناوه))*';
const ALLAH_SAYS = re(
  `(?:‹[وف]?(?:قال|يقول) (?:الله|تعالي|سبحانه|ربنا|ربكم|الرب|عز وجل|جل وعلا)›${HONORIFIC}((?: (?![وف]?(?:قال|قالوا|قالت|يقول|يقولون|فيقولون)›)[^\\s:«⟦.؛]+){0,4})|‹[وف]?(?:قوله|قول) (?:الله|تعالي)›${HONORIFIC})\\s*(:|«)\\s*«?\\s*`,
  'g',
);
const QURAN_TOKEN_AT = /^⟦\d+:\d+(?::\d+(?:-\d+)?)?⟧/;
/** A hadith qudsi: Allah's words as the Prophet ﷺ conveyed them, framed as a hadith (D46 then applies, not this rule). */
const QUDSI = re('(?:قدسي|فيما يرويه? عن ربه|‹(?:ال)?حديث›)');

/** «قال X:» with a named speaker: X is not Allah, the Prophet ﷺ, a group, or a preposition. */
const SPEAKER_SAYS = re('(?:^|[\\s؛.،(«])([وف]?قال(?:ت)?) ([^:«»⟦\\n]{2,50}?)\\s*:', 'g');
/**
 * Words that make X no named speaker: Allah and the Prophet ﷺ, a pronoun or preposition, and the unnamed («بعضهم»,
 * «الجمهور»): a list of grammar and of the nameless, which no mark can carry. Groups and the Quran's own figures are
 * read from the marks (quranSpeaker).
 */
const NOT_A_NAMED_SPEAKER = re(
  '(?:‹(?:الله|تعالي|سبحانه|ربنا|ربكم|ﷺ|رسول|النبي|له|لهم|لها|لي|في|عن|بعضهم|بعض|اخرون|قوم|قايل|اهل|المفسرون|العلماء|الجمهور|غيره|بعده|بعدها|قبله|ايضا|اكثرهم|جماعه|طايفه|هو|هي|ذلك|هذا)›|^(?:عن|في|ل))',
);
/**
 * A speaker who speaks in the Quran, not in a scholar's book (D92: the marks, not a list of words): X opens with a name
 * the sentence marks as a group («community:yahud») or as a man of the Quran's stories (a card of kind quran or story:
 * «إبليس», «موسى»). The longest marked name X opens with decides: «إبراهيم النخعي» is not «إبراهيم».
 */
function quranSpeaker(speaker: string, marks: Marked[], kinds: ReadonlyMap<string, string>): boolean {
  let best: Marked | undefined;
  let len = 0;
  for (const m of marks) {
    const f = fold(m.form).trim();
    if (f.length > len && ` ${speaker} `.startsWith(` ${f} `)) [best, len] = [m, f.length];
  }
  return !!best && (best.id.startsWith('community:') || QURAN_FIGURE.has(kinds.get(best.id) ?? ''));
}

// --- narrowed power ------------------------------------------------------------------------------

/** «على ما يشاء قدير» narrows «على كل شيء قدير»: His power is over everything, willed or not. */
const NARROWED = re('(?:علي ما يشاء قدير|علي كل ما يشاء|ما يشاء قدير|علي كل ما اراد|علي ما اراد|ما اراد قدير|علي ما يريد|ما يريد قدير)');

// --- the walk ------------------------------------------------------------------------------------

// --- reader-facing limits (D79) ----------------------------------------------------------------

/** The app's own words in a sentence: quotes («…») and Quran tokens out; with `colon`, also everything after a «:»
 *  (reported speech and glosses: «قال: …», «أي: …», «ومعناها: …»). Loose-normalised, with a space at each end. */
function ownWords(text: string, colon: boolean): string {
  let s = plain(text)
    .replace(/«[^»]*»/g, ' ')
    .replace(/⟦[^⟧]*⟧/g, ' ');
  if (colon) s = s.replace(/:.*$/s, ' ');
  return ` ${normaliseLoose(s)} `;
}

/** «في حديث صحيح», «جاءت أخبار كثيرة عن النبي ﷺ», «كما ثبت عن النبي ﷺ», «صحّ عن النبي ﷺ»: a hadith reported as
 *  sound with no collection named (red-team). «فإن صحّ عن النبي…» is a condition, «ليس فيها حديث صحيح» a denial.
 *  «وفي الصحيح أن…», «ثبت في الصحيح عن…», «لحديث أبي سعيد في الصحيح حين…»: the book's «في الصحيح» names no book the
 *  reader knows. It is a book unless the next words say whose view or among which views it is the correct one
 *  («في الصحيح عند ابن كثير», «في الصحيح من الأقوال»). */
const REPORTED =
  / (?:[وف]?(?:(?:ثبت|جاء|ورد) )?في الصحيح(?= |$)(?! عند | من (?:ال)?(?:اقوال|قولين|قولي|روايتين|روايات|مذهب|مذاهب)(?= |$))|[وف]?في حديث صحيح|(?<!ليس (?:فيها|فيه|في ذلك) )حديث صحيح عن|[وف]?(?:جاءت|وردت) (?:ال)?(?:اخبار|احاديث) كثيره|(?<! [وف]?ان )[وف]?(?:ثبت|صح) عن (?:النبي|رسول الله))(?= |$)/;
/** A hadith collection or a compiler named: the report is attributed. */
const COLLECTION =
  / [وفبل]?(?:رواه|روياه|اخرجه|اخرجاه|خرجه|البخاري|مسلم|الصحيحين|متفق عليه|الترمذي|ابو داود|ابي داود|النسائي|ابن ماجه|احمد|المسند|السنن|سنن|الموطا|موطا|ابن حبان|الحاكم|المستدرك|البيهقي|الطبراني|الدارقطني|ابن خزيمه|الدارمي|عبد الرزاق|ابن ابي شيبه|مصنف)(?= |$)/;
export function uncollectedReport(text: string): string | null {
  const l = ownWords(text, false);
  const m = REPORTED.exec(l);
  return m && !COLLECTION.test(l) ? m[0].trim() : null;
}

/** Words as the reader counts them: a Quran token is one word, term markup is not a word. */
export const wordCount = (text: string) =>
  plain(text)
    .replace(/⟦[^⟧]*⟧/g, ' Q ')
    .split(/\s+/)
    .filter((w) => /[\u0621-\u064aQ0-9]/.test(w)).length;
const MAX = { sentence: 35, lesson: 60, view: 80, summaryWords: 110, summarySentences: 5 };
const total = (xs: Sentence[]) => xs.reduce((n, x) => n + wordCount(x.text), 0);
/** Over-long sentences, lessons, views and summaries (red-team): each with its count. */
export function lengthIssues(c: RulesContent): { where: string; message: string; text: string }[] {
  const out: { where: string; message: string; text: string }[] = [];
  const summary = c.summary ?? [];
  const sw = total(summary);
  if (summary.length > MAX.summarySentences || sw > MAX.summaryWords)
    out.push({
      where: 'summary',
      message: `the summary has ${summary.length} sentences and ${sw} words (at most ${MAX.summarySentences} and ${MAX.summaryWords}): keep the core meaning, leave the rest to the points`,
      text: summary[0]?.text ?? '',
    });
  for (const { where, s } of collect(c).sentences) {
    const n = wordCount(s.text);
    if (n > MAX.sentence) out.push({ where, message: `a sentence of ${n} words (at most ${MAX.sentence}): split it`, text: s.text });
  }
  (c.lessons ?? []).forEach((p, i) => {
    const n = total([...p.sentences, ...(p.views ?? []).flatMap((vw) => vw.sentences)]);
    if (n > MAX.lesson)
      out.push({ where: `lessons[${i}]`, message: `a lesson of ${n} words (at most ${MAX.lesson}): keep the lesson, drop the rest`, text: p.q });
  });
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons ?? []],
    ['eloquence', c.eloquence ?? []],
  ] as const)
    list.forEach((p, i) =>
      p.views?.forEach((vw, k) => {
        const n = total(vw.sentences);
        if (n > MAX.view)
          out.push({
            where: `${name}[${i}].views[${k}]`,
            message: `a view of ${n} words (at most ${MAX.view}): keep the view and its proof, drop the rest`,
            text: vw.label,
          });
      }),
    );
  return out;
}

/** Second person in the app's own words (red-team; each form measured on every hit in the verses before it was kept,
 *  outside quotes, Quran tokens and anything after a «:»): «تجد», «لك أن», «يجب/وجب عليك», «فعليك», «فلا تسأل»,
 *  «كقولك», a sentence opening with a plain imperative («واعلموا») or «لا تفعلوا/تفعلون», and words ending in «كم»
 *  («عليكم», «ربكم»). Left out as imprecise: bare «لك» and «عليك» (glosses of the verse addressed to the Prophet),
 *  and imperatives that read as past verbs too («اتقوا», «ادعوا», «آمنوا»). */
const SECOND = / (?:[وف]?(?:لا )?تجد(?:ه|ها|هم)?|[وف]?لك ان|[وف]?(?:لا )?(?:يجب|وجب) عليك|فعليك|[وف]?(?:فلا|لا) تسال)(?= )/;
const SECOND_OPENING =
  /^ [وف]?(?:اعلموا|كلوا|خذوا|قولوا|كونوا|اذكروا|اشربوا|انظروا|اصبروا|استعينوا|ادخلوا|اعبدوا|توبوا|اطيعوا|اجتنبوا|احذروا|لا ت\S\S+(?:وا|ون))(?= )/;
/** «كم» that is not «you»: the question word, «حكم/حاكم/تراكم» and the mute («صمّ بكم عمي»). */
const NOT_KUM = new Set(['وكم', 'فكم', 'البكم', 'والبكم', 'ابكم', 'وابكم']);
export function secondPerson(text: string): string | null {
  const l = ownWords(text, true);
  const m = SECOND.exec(l) ?? SECOND_OPENING.exec(l) ?? / [وف]?كقولك(?= )/.exec(ownWords(text, false));
  if (m) return m[0].trim();
  const mute = /(?:^| )[وف]?صم(?= )/.test(normaliseLoose(plain(text)));
  return (
    l
      .split(' ')
      .find((w) => w.length > 2 && w.endsWith('كم') && !NOT_KUM.has(w) && !/(?:حكم|حاكم|راكم)$/.test(w) && !(mute && (w === 'بكم' || w === 'وبكم'))) ?? null
  );
}
/** First person plural in the app's own words (red-team): «نحن», words ending in «نا» («علينا», «قبلنا»,
 *  «صيامنا») that are not «هنا», a dual («كانا»), «أنا», «الزنا», «اثنا», an isnad word («حدثنا») or a tanween
 *  («ظنًّا», «منًّا»: read before the harakat go), and verbs opening with «ن» (WE_VERB, below). */
const NOT_NA = new Set([
  'هنا',
  'ههنا',
  'هاهنا',
  'وهنا',
  'فهنا',
  'انا',
  'وانا',
  'فانا',
  'كانا',
  'وكانا',
  'فكانا',
  'يكونا',
  'تكونا',
  'دنا',
  'سنا',
  'حدثنا',
  'وحدثنا',
  'اخبرنا',
  'واخبرنا',
  'انبانا',
  'ثنا',
]);
/**
 * A first person plural imperfect verb («نعمل», «نقول», «لنعلم», «فنستعين», «نتصوّر», «نشبّهها»), after و/ف and
 * ل/س: «ن» and three firm letters, the last not «ت», «ه», «ك» or «ن» (so not «نفسه», «نزلت», «نعمته», «نفسك»,
 * «نزلن»), or «ن» before the patterns تفعّل/استفعل/افتعل/فاعل; hollow, weak and hamzated verbs, and a few
 * ending in «ك» or «ن» («نترك», «نركن»), are listed by name. An object pronoun may follow. Measured on every hit
 * in the verses (31, all verbs) and on the 380 words it fits in the source books (all verbs but «نعتهم», «نجاكم»
 * and past verbs in «ـن», which are kept out). Nouns of three letters («نور», «نفس», «نار») never fit; hollow
 * nouns («نعيم», «نزول», «نصيب») are why the hollow verbs are listed rather than matched.
 */
const WE_VERB =
  /^[وف]?[لس]?(?:ن[^ اويهءى]{2}[^ اويتهءىكن]|ن[^ اويهءى]{2}ه(?=ه)|نت[^ اويهءى][^ ا][^ اويتهءىك]|نست[^ اويهءى][^ ا][^ اويتهءىك]|ن[^ اويهءى]ت[^ ه][^ اويتهءىك]|ن[^ اويهءى]ا[^ اويهءى][^ اويتهءىك]|نقول|نكون|نومن|نسال|ندعو|نرجو|نري|نخاف|نعود|نصلي|نطيق|نركن|نتبرا|نتولي|نثبت|نترك|نملك|ندرك)(?:ه|ها|هم|هما|هن)?$/;
/** Words that fit WE_VERB's letters but are not «we»: a second person object («نجاكم»), and nouns. */
const NOT_WE_VERB = /(?:كم|كما)$|^[وف]?(?:نماذج|نمارق)$/;
export function firstPersonPlural(text: string): string | null {
  let s = plain(text)
    .replace(/«[^»]*»/g, ' ')
    .replace(/⟦[^⟧]*⟧/g, ' ')
    .replace(/:.*$/s, ' ');
  // a tanween on «نا» marks an indefinite noun, not «us»
  s = s.replace(/[\u064b-\u065f\u0670\u0621-\u064a]*\u0646[\u064b-\u065f]*(?:\u064b[\u064b-\u065f]*ا|ا\u064b)(?![\u0621-\u064a])/g, ' ');
  for (const w of normaliseLoose(s).split(' ')) {
    if (w === 'نحن' || w === 'ونحن' || w === 'فنحن') return w;
    if (w.length > 2 && w.endsWith('نا') && !NOT_NA.has(w) && !/(?:زنا|اثنا)$/.test(w)) return w;
    if (WE_VERB.test(w) && !NOT_WE_VERB.test(w)) return w;
  }
  return null;
}

/** `list`, `at`: the list the sentence sits in (a point's, a view's, the summary, a definition) and its place there:
 *  a hadith told over several sentences is sourced once (hadithSourced). */
type Where = { where: string; s: Sentence; scope: string; view?: string; list: Sentence[]; at: number };
function collect(c: RulesContent) {
  const sentences: Where[] = [];
  const inline: [string, string][] = [];
  const views: [string, View][] = [];
  const pointText = (p: Point) =>
    fold(plain([p.q, ...p.sentences.map((x) => x.text), ...(p.views ?? []).flatMap((vw) => [vw.label, ...vw.sentences.map((x) => x.text)])].join(' ')));
  c.summary?.forEach((x, i) => sentences.push({ where: `summary[${i}]`, s: x, scope: fold(plain(x.text)), list: c.summary!, at: i }));
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons ?? []],
    ['eloquence', c.eloquence ?? []],
  ] as const)
    list.forEach((p, i) => {
      const scope = pointText(p);
      inline.push([`${name}[${i}].q`, p.q]);
      p.sentences.forEach((x, j) => sentences.push({ where: `${name}[${i}].sentences[${j}]`, s: x, scope, list: p.sentences, at: j }));
      p.views?.forEach((vw, k) => {
        const vwhere = `${name}[${i}].views[${k}]`;
        inline.push([`${vwhere}.label`, vw.label]);
        views.push([vwhere, vw]);
        vw.sentences.forEach((x, j) => sentences.push({ where: `${vwhere}.sentences[${j}]`, s: x, scope, view: vwhere, list: vw.sentences, at: j }));
      });
    });
  c.connections?.previous?.forEach((x, i, all) => sentences.push({ where: `connections.previous[${i}]`, s: x, scope: fold(plain(x.text)), list: all, at: i }));
  c.connections?.verses.forEach(
    (l, i) => l.note && sentences.push({ where: `connections.verses[${i}].note`, s: l.note, scope: fold(plain(l.note.text)), list: [l.note], at: 0 }),
  );
  c.terms?.forEach((t, i) => {
    const scope = fold(plain(t.definition.map((x) => x.text).join(' ')));
    t.definition.forEach((x, j) => sentences.push({ where: `terms[${i}].definition[${j}]`, s: x, scope, list: t.definition, at: j }));
  });
  return { sentences, inline, views };
}

// --- the knowledge layer (D85; spec §5) ----------------------------------------------------------

type Add = (rule: RuleId, where: string, message: string, text: string, warn?: boolean) => void;
/** One text the reader meets, in reading order: the summary, the who lines, each point's heading, sentences and views,
 *  the links. A heading is met alone (in the outline and the «فهرس» lists); a who line is held to a heading's rule. */
type Read = { where: string; text: string; as: 'heading' | 'sentence'; s?: Sentence };
const SECTIONS = [
  ['points', 'p'],
  ['lessons', 'l'],
  ['eloquence', 'e'],
] as const;
const sectionsOf = (c: RulesContent) => SECTIONS.map(([name, prefix]) => [name, prefix, (name === 'points' ? c.points : c[name]) ?? []] as const);
function readingOrder(c: RulesContent): Read[] {
  const out: Read[] = [];
  c.summary?.forEach((s, i) => out.push({ where: `summary[${i}]`, text: s.text, as: 'sentence', s }));
  c.who?.forEach((w, i) => w.line && out.push({ where: `who[${i}].line`, text: w.line.text, as: 'heading', s: w.line }));
  for (const [name, , list] of sectionsOf(c))
    list.forEach((p, i) => {
      out.push({ where: `${name}[${i}].q`, text: p.q, as: 'heading' });
      p.sentences.forEach((s, j) => out.push({ where: `${name}[${i}].sentences[${j}]`, text: s.text, as: 'sentence', s }));
      p.views?.forEach((vw, k) => {
        out.push({ where: `${name}[${i}].views[${k}].label`, text: vw.label, as: 'heading' });
        vw.sentences.forEach((s, j) => out.push({ where: `${name}[${i}].views[${k}].sentences[${j}]`, text: s.text, as: 'sentence', s }));
      });
    });
  c.connections?.previous?.forEach((s, i) => out.push({ where: `connections.previous[${i}]`, text: s.text, as: 'sentence', s }));
  c.connections?.verses.forEach((l, i) => l.note && out.push({ where: `connections.verses[${i}].note`, text: l.note.text, as: 'sentence', s: l.note }));
  return out;
}
/** A point by its id (fihris.ts `placed`: p0, l2, e1), or the summary. */
function pointAt(c: RulesContent, ref: string): { p?: Point; sentences: Sentence[]; views: View[] } | null {
  if (ref === 'summary') return c.summary?.length ? { sentences: c.summary, views: [] } : null;
  const m = /^([ple])(\d+)$/.exec(ref);
  if (!m) return null;
  const p = sectionsOf(c).find(([, prefix]) => prefix === m[1])?.[2][Number(m[2])];
  return p ? { p, sentences: p.sentences, views: p.views ?? [] } : null;
}
const allSentences = (p: Point) => [...p.sentences, ...(p.views ?? []).flatMap((vw) => vw.sentences)];
const citesOf = (p: Point) => allSentences(p).flatMap((x) => x.cites);
/** The app's own words: quotes and Quran tokens out, folded; first, the words `copy` finds («نسخة»). */
const ownText = (raw: string, copy?: RegExp) =>
  ` ${fold(plain(copy ? raw.replace(copy, ' ') : raw))
    .replace(/«[^»]*»/g, ' ')
    .replace(/⟦[^⟧]*⟧/g, ' ')} `;

// bare-term (maintainer, D75; spec §5, §3.6, §4.8; D92): a field term is never met unexplained. A heading, a view's label
// and a who line show without their marks, so they never carry one; a sentence explains it at its first use in the
// verse, by its mark (⟦t:id⟧ opens its definition) or in its own words. Which words are field terms the glossary says
// (`forms`, `headingForms`: data, not a list here), besides the two the spec names that have no entry.
type Family = { id: string; heading: RegExp; sentence?: RegExp };
const HARAKA = '[\\u064b-\\u065f]*';
/**
 * The spec's two words with no glossary entry (knowledge-layer.md, bare-term): «المخاطَب(ون)», the one addressed (not
 * «مخاطبة», the act of addressing: «عدل الله في مخاطبة عباده»), and «مبهم». The rule itself is these two words.
 */
const MUKHATAB = re('‹[وفبل]?(?:ال|لل)?مخاطب(?:ين|ون)?›', 'g');
const MUBHAM = re('‹[وفبل]?(?:ال|لل)?مبهم(?:ه|ات|ا)?›', 'g');
const SPEC_FAMILIES: Family[] = [
  { id: 'mukhatab', heading: MUKHATAB, sentence: MUKHATAB },
  { id: 'mubham', heading: MUBHAM, sentence: MUBHAM },
];
/**
 * A glossary spelling as a pattern (folded): with «ال», as written, «لل» for its «ال»; a phrase as written; else a noun
 * stem, with or without «ال» and with an ending. In a sentence (`verbs`), a definite masdar of three letters («النسخ»)
 * is its verb too, past or present, with its pronouns («نُسخ», «ينسخ», «نسختها»).
 */
function formPattern(form: string, verbs: boolean): string {
  const f = fold(form).trim();
  if (f.startsWith('ال')) {
    const stem = escapeRe(f.slice(2));
    return /^\S{3}$/.test(f.slice(2)) && verbs ? `(?:ال|لل)${stem}|(?:ال|لل)?[يت]?${stem}(?:ت|ه|ها|هما|هم|تها|ته|وا|ا)?` : `(?:ال|لل)${stem}`;
  }
  if (f.includes(' ')) return escapeRe(f);
  return `(?:ال|لل)?${escapeRe(f)}(?:ه|ات|ا|ين|ون|ان)?`;
}
/** The field terms the content check looks for: the spec's two, then each glossary entry with `forms`. And the words a
 *  verb-shaped term's stem makes as a noun of one act, spelled with «ة», which are never the verb («نسخة», a copy). */
const familyCache = new WeakMap<Term[], { families: Family[]; copy?: RegExp }>();
function fieldTerms(glossary: Term[] = []): { families: Family[]; copy?: RegExp } {
  let out = familyCache.get(glossary);
  if (out) return out;
  const families = [...SPEC_FAMILIES];
  const stems: string[] = [];
  for (const t of glossary) {
    if (!t.forms?.length && !t.headingForms?.length) continue;
    const both = t.forms ?? [];
    const alts = (verbs: boolean, list: string[]) => list.map((x) => formPattern(x, verbs)).join('|');
    families.push({
      id: t.id,
      heading: re(`‹[وفبل]?(?:${alts(false, [...both, ...(t.headingForms ?? [])])})›`, 'g'),
      ...(both.length ? { sentence: re(`‹[وفبل]?(?:${alts(true, both)})›`, 'g') } : {}),
    });
    for (const x of both) if (/^ال\S{3}$/.test(fold(x).trim())) stems.push(fold(x).trim().slice(2));
  }
  const copy = stems.length ? new RegExp(stems.map((st) => [...st].join(HARAKA) + `${HARAKA}ة`).join('|'), 'g') : undefined;
  out = { families, copy };
  familyCache.set(glossary, out);
  return out;
}
/** The families a text explains: a word inside a term span (⟦t:naskh⟧النسخ⟦/t⟧ opens the term's definition), a word
 *  followed by «أي…», «يعني…» or a definition's «:», or named after its explanation («(وهذا يسمى النسخ)», «وهو ما يسمى
 *  النسخ»). */
function glossed(raw: string, families: Family[], copy?: RegExp): Set<string> {
  const out = new Set<string>();
  const sentenceFamilies = families.filter((f) => f.sentence);
  for (const m of raw.matchAll(/⟦t:[a-z0-9-]+⟧([^⟦]*)⟦\/t⟧/g))
    for (const w of ownText(m[1]!, copy).split(' ')) {
      const f = w && sentenceFamilies.find((x) => new RegExp(x.sentence!.source).test(` ${w} `));
      if (f) out.add(f.id);
    }
  const own = ownText(raw.replace(/[()]/g, ' '), copy);
  const colon = fold(plain(copy ? raw.replace(copy, ' ') : raw)).replace(/«[^»]*»/g, ' ');
  for (const { id, sentence } of sentenceFamilies)
    for (const m of own.matchAll(sentence!)) {
      const after = own.slice(m.index! + m[0].length, m.index! + m[0].length + 40);
      const before = own.slice(Math.max(0, m.index! - 30), m.index!);
      const defined = new RegExp(`${escapeRe(m[0].trim())}\\s*:`).test(colon);
      if (
        defined ||
        re('^ ?(?:[^ ]+ ){0,5}[وف]?(?:اي|يعني)›').test(after) ||
        re('‹(?:[وف]?(?:يسمي|تسمي|سمي|يسميه|يسميها|يقال له|يقال لها))(?: [^ ]+)? ?$').test(before)
      )
        out.add(id);
    }
  return out;
}
/** «ما النسخ؟», «ما معنى النسخ؟»: the heading asks what the word means, and its point answers. Not «ما سبب النزول؟», which
 *  uses the label (the plain form is «سبب نزول الآية»). */
const ASKS_MEANING = re('^ (?:[وف]?ما|ماذا) (?:(?:معني|تعريف|المقصود ب|المراد ب) ?)?$');
function bareTerms(c: RulesContent, ctx: RulesContext, add: Add) {
  const { families, copy } = fieldTerms(ctx.glossary);
  const known = new Set<string>();
  for (const r of readingOrder(c)) {
    const own = ownText(r.text, copy);
    const reported: [number, number][] = [];
    if (r.as === 'heading')
      for (const { id, heading } of families)
        for (const m of own.matchAll(heading)) {
          // a heading met alone is not explained by the verse: reported here, never again as a sentence's word
          reported.push([m.index!, m.index! + m[0].length]);
          if (id !== 'sabab-al-nuzul' && ASKS_MEANING.test(own.slice(0, m.index!))) continue;
          add(
            'bare-term',
            r.where,
            `a field's technical word («${m[0]}») in a heading, a view's label or a who line, which the reader meets alone: say it plainly («إلى مَن الكلام؟», «هل رُفع حكمها؟», «منقول من كتب اليهود والنصارى», «سبب نزول الآية»)`,
            r.text,
          );
        }
    const here = r.as === 'sentence' ? glossed(r.text, families, copy) : new Set<string>();
    for (const { id, sentence } of families) {
      if (!sentence) continue;
      for (const m of own.matchAll(sentence)) {
        if (known.has(id) || here.has(id) || reported.some(([a, b]) => m.index! < b && a < m.index! + m[0].length)) continue;
        add(
          'bare-term',
          r.where,
          `a field's technical word («${m[0].trim()}») not explained here or before it in the verse: mark it (⟦t:id⟧, which opens its definition) or explain it at its first use («أي: رُفع حكمها، وجاء حكم آخر مكانه»), or say it plainly`,
          r.text,
          true,
        );
        break;
      }
    }
    for (const f of here) known.add(f);
  }
}

// reason-verdict (K1; spec §3.1)
const NOT_ESTABLISHED = re('‹(?:لم يثبت|لا يثبت|لا يصح|ليس صريحا)›');
const STRENGTHENED = re('‹(?:يتقوي|بمجموع)');
const PRESUPPOSES = re('^ ?(?:ما الحادثه التي نزل|ما سبب نزول)');

// isra'iliyyat (K6; D47 as D85 reads it)
/** «فيما يزعمون» is Ibn Kathir's verdict («فيما يزعمون، والله أعلم»), not the plain «فيما يزعمون أنهم مصدّقون به» (2:8). «عن
 *  كعب الأحبار» is left to isr-holder: Ka'b's words are mostly meaning opinions («ثناء على الله», 1:2), like Wahb's. */
const ISR_PHRASE = re(
  '(?:عن بعض علماء بني اسراييل|فيما بلغنا عن اهل الكتاب|فيما يزعمون(?! (?:ان|انهم|انه|انها)›)|يزعمون في بعض الكتب|من كتب اهل الكتاب|من كتب بني اسراييل|في الاسراييليات)',
);
/** A verdict on such a report, in any wording: «لا يُصدَّق ولا يُكذَّب», «لا يُعرف صدقها», «أبهمه الله», «لا طائل». */
const ISR_VERDICT = re('(?:لا [يتن]صدق ولا [يتن]كذب|لا يعرف صدق|ابهمه الله|لا طايل)');
/** The agreed form (F12): «…، فلا يُصدَّق ولا يُكذَّب.» in Tibyan's words, or the source's own verdict quoted. */
const ISR_AGREED = re('‹فلا يصدق ولا يكذب›');
/** A verdict sentence in Tibyan's words: «لا تُصدَّق ولا تُكذَّب», «الإسرائيليات», or reports given to the books of the Jews and
 *  Christians («أخبار كثيرة من كتب اليهود والنصارى», «مأخوذة من كتب بني إسرائيل», «فيما نقله اليهود»). Not «لا يُعرف صدقه
 *  إلا بخبر ثابت» alone (al-Tabari on any unproven claim, 2:159), the stories Allah told of them (2:84), or the glad tidings
 *  in their books (2:106). */
const ISR_TALK = re('(?:‹الاسراييليات›|‹لا [يتن]صدق ولا [يتن]كذب›)');
const ISR_BOOKS = '‹(?:كتب|اخبار) (?:اليهود|بني اسراييل|اهل الكتاب)›|‹نقل(?:ه)? (?:اليهود|بني اسراييل|اهل الكتاب)›';
const REPORT_WORD = re('‹(?:اخبار|اخبارا|روايات|روايه|ماخوذه|ماخوذ|منقوله|منقول|ياخذه|ياخذونه|نقله|ينقله|نقل|ترجع|يرجع|تات)›');
const isrVerdict = (own: string) => ISR_TALK.test(own) || (re(ISR_BOOKS).test(own) && REPORT_WORD.test(own.replace(re(ISR_BOOKS, 'g'), ' ')));
/** A report verb or «عن» right before a name: the sentence tells what he said («ذكر وهب», «ورُوي عن كعب الأحبار»), not
 *  only names him among a view's holders («فالصابئ عند وهب بن منبه»). */
const TELLS = re('‹(?:[وف]?(?:ذكر|قال|نقل|روي|حكي|زعم|يذكر|يقول|ينقل|يروي|يحكي|يزعم)|[وف]?عن) $');
/**
 * The men whose cards say most of what they tell is from the books of the Jews and Christians (`isr`: وهب بن منبه، كعب
 * الأحبار). A view only they hold is checked as such a report; so is a sentence that tells what one of them said, by
 * its name marks (D92), «وذكر وهب…», not «كعب بن عجرة», whose card is another.
 */
function isrPeople(ctx: RulesContext) {
  const ids = new Set((ctx.people ?? []).filter((x) => x.isr).map((x) => x.id));
  return {
    /** every holder of the view opens only such cards */
    holdView: (holders: readonly string[]) =>
      holders.length > 0 &&
      holders.every((h) => {
        const cards = holderCards(h, ctx.people ?? []);
        return cards.length > 0 && cards.every((x) => ids.has(x.id));
      }),
    /** the sentence tells what one of them said: a report verb right before the name it marks */
    told: (text: string) => {
      const own = fold(plain(text));
      return (ctx.names?.get(text) ?? []).some((x) => {
        if (!ids.has(x.id)) return false;
        const at = own.indexOf(fold(x.form));
        return at >= 0 && TELLS.test(own.slice(0, at));
      });
    },
  };
}

// unnamed (K5; spec §3, F1–F9)
/** «مَن…؟», «ما اسم», «ما هذه/هذا», «أيّ», «بأيّ», «كم»: the question asks who or which, not what is meant («من أين» asks
 *  where). «ما ⟦…⟧ التي…؟» is left out: it is mostly a meaning question («ما الحقوق التي للزوجات…؟»), 30 of them. */
const IDENTITY = re('^ ?(?:[وف]?من›(?! (?:اين|اي|ماذا|بعد|قبل|غير|اجل)›).*؟|ما اسم›|ما (?:هذه|هذا)›|[وف]?(?:اي|باي|كم)›)');
/** «مَن المقصود بـ…؟», «مَن المخاطَبون…؟»: what the words mean, the who/what line's disagreement (spec §4.1), not someone the
 *  Quran left unnamed. */
const MEANT = re('‹(?:[وفب]?(?:ال)?(?:مقصود|مقصودون|مقصودين|مراد|مشار|مخاطب|مخاطبون|موصوفون|مامورون)|يوجه|يخاطب|يخاطبهم)›');
const asksIdentity = (q: string) => IDENTITY.test(q) && !MEANT.test(q);
/** The summary saying the Quran left it unspecified: «ولم يحدّد الله هذا الجزء», «ألّا يُعيَّن نوعه، لأن القرآن لم يبيّنه». */
const UNSPECIFIED = re('‹(?:[وف]?لم|[وف]?الا|[وف]?لا) (?:يحدد|يحدده|يعين|يعينه|يسم|يسمه|يبين|يبينه)›');
/** A view that is the "not specified" answer: it belongs in the lead. */
const NOT_SPECIFIED = re('(?:لا يحدد|لم يحدد|لا يعلم|غير معلوم|لم يسم|لا يسمي|لم يعين|لا يعين|لا دليل|لا يعرف|ليس في تعيين)');

// lists (K3, K10; spec §3.2–3.6, §3.11)
// a lesson that compares two texts says so in its heading: «ينافي», «تعارض», «تخالف», or asks «كيف… وقد قال…؟»
const CONFLICT_LESSON = re('(?:ينافي|تنافي|تعارض|تخالف|يخالف|كيف .*وقد قال)');
/**
 * The scholars' own words for a prayer: a row of the list «دعاء» is one because a quote at its verse calls it one
 * («فهذا الدعاء من أجمع الأدعية», «سألوا ربهم»), never because of the word it opens with. Opening words are not a
 * source: «إنا لله وإنا إليه راجعون» (2:156) opens like a prayer in a word list, and no book there calls it one.
 */
const PRAYER_NAMED = re(
  '‹[وفبل]?(?:ال)?(?:دعاء|ادعيه|دعا|دعوا|دعاهم|دعوه|دعوات|يدعو|يدعون|تدعو|ندعو|سؤال|سال|سالا|سالوا|سالوه|يسال|يسالون|نسال|نسالك|اسالك|مساله|طلب|طلبا|طلبوا|يطلب|يطلبون)›',
);
const verseOrder = (k: string) => k.split(':').map(Number) as [number, number];

/** The knowledge layer's rules over one verse's content (pure). */
// why-attribution (maintainer, D88): a reason for the Quran's wording is a scholar's reflection, often given with «لعل» or
// «والله أعلم». The app never gives one as its own knowledge: the answer opens by naming who gave it. This covers every
// one-answer point in «ما قاله العلماء في ألفاظ الآية» (eloquence), and «لماذا / ما الحكمة / ما سر / ما فائدة / ما وجه»
// points and lessons elsewhere. A point with views names its holders already.
const WHY_HEADING = re('^ ?(?:لماذا|ما الحكمه|ما سر|ما فايده|ما وجه)›');
/** Who a reason may open with, besides a person the sentence marks: the five tafsir authors (never marked) and the
 *  scholars spoken of as a body. */
const WHY_NAMES = [...FIVE_AUTHORS, 'اللجنة', 'قيل', 'العلماء', 'المفسرون', 'المفسرين'];
let whyNames: RegExp | undefined;
function whyAttribution(c: RulesContent, ctx: RulesContext, add: Add) {
  whyNames ??= re(`‹[وفل]?(?:${WHY_NAMES.map((n) => escapeRe(fold(n))).join('|')})›`);
  for (const [name, , list] of sectionsOf(c))
    list.forEach((p, i) => {
      if (p.views?.length || !p.sentences.length) return;
      if (name !== 'eloquence' && !WHY_HEADING.test(fold(plain(p.q)))) return;
      const first = p.sentences[0]!;
      const text = fold(plain(first.text.replace(/⟦[^⟧]*⟧/g, ' ')));
      if (whyNames!.test(` ${text} `)) return;
      // a person the sentence marks, if he is one who could give a reason: not a prophet or another man of the Quran's stories
      const kind = new Map((ctx.people ?? []).map((x) => [x.id, x.kind]));
      if (ctx.names?.get(first.text)?.some((x) => isPerson(x) && !QURAN_FIGURE.has(kind.get(x.id) ?? ''))) return;
      add(
        'why-attribution',
        `${name}[${i}].sentences[0]`,
        "a reason for the wording is a scholar's, not the app's (D88): open the answer by naming who gave it («ذكر ابن عثيمين أن…», «يرى السامرائي أن…»), keeping his «لعل» or «والله أعلم»",
        first.text,
      );
    });
}

function layerRules(c: RulesContent, ctx: RulesContext, add: Add) {
  bareTerms(c, ctx, add);
  whyAttribution(c, ctx, add);
  /** the verse's words as the lists read them (lists.ts), for the marks a list reads: a names mark, an asked line */
  const quranWords = ctx.verseWords?.map((dk, j) => ({ p: j + 1, dk }));

  for (const [name, prefix, list] of sectionsOf(c))
    list.forEach((p, i) => {
      const where = `${name}[${i}]`;
      const q = ownText(p.q);
      const cites = citesOf(p);
      // reason-verdict: al-Muharrar's verdict, cited, and not refuted by its own quote or the heading
      if (p.kind === 'reason') {
        if (!p.reason)
          add(
            'reason-verdict',
            where,
            "a reason point without al-Muharrar's verdict: add `reason` («established» or «not-established», citing its sentence)",
            p.q,
          );
        else {
          const quote = fold(p.reason.cite.quote);
          if (!p.reason.cite.seg.startsWith('muharrar-asbab:'))
            add(
              'reason-verdict',
              `${where}.reason`,
              'the verdict cites another book: al-Muharrar («المحرر في أسباب نزول القرآن») judges the reason',
              p.reason.cite.seg,
            );
          if (p.reason.verdict === 'established' && NOT_ESTABLISHED.test(quote) && !STRENGTHENED.test(quote))
            add(
              'reason-verdict',
              `${where}.reason`,
              'marked established, but the quoted verdict says it is not («لم يثبت», «لا يصح», «ليس صريحًا»)',
              p.reason.cite.quote,
            );
          if (p.reason.verdict === 'not-established' && PRESUPPOSES.test(q))
            add('reason-verdict', `${where}.q`, 'the heading presupposes an event al-Muharrar does not establish: ask «هل ثبتت رواية في سبب نزول الآية؟»', p.q);
        }
      }
      // unnamed-fold, unnamed-lead (K5)
      const views = p.views ?? [];
      const isr = isrPeople(ctx);
      if (p.kind === 'disagreement' && !p.unnamed && asksIdentity(q)) {
        const why =
          views.length >= 3
            ? `${views.length} views`
            : views.some((vw) => isr.holdView(vw.holders))
              ? "a view held by Wahb or Ka'b alone"
              : views.some((vw) => vw.isr)
                ? 'a view from the books of the Jews and Christians'
                : null;
        if (why)
          add(
            'unnamed-fold',
            where,
            `an identity question with ${why}: if the Quran leaves it unnamed, set \`unnamed\`, lead with the cited «لم يسمِّ الله…» and fold the views (or clear with the checker)`,
            p.q,
          );
      }
      if (p.unnamed) {
        if (!p.sentences.length)
          add('unnamed-lead', where, 'an unnamed point without its lead: open with the cited sentence that the Quran did not name it', p.q);
        views.forEach((vw, k) => {
          if (NOT_SPECIFIED.test(ownText(vw.label)))
            add('unnamed-lead', `${where}.views[${k}].label`, 'the "not specified" answer is the lead, not a view: move its sentences to the lead', vw.label);
        });
        if (views.filter((vw) => !NOT_SPECIFIED.test(ownText(vw.label))).length < 2)
          add('unnamed-lead', where, 'fewer than two reported identifications remain to fold: drop `unnamed` and answer plainly', p.q);
      }
      // isr-phrase, isr-holder, isr-yasir
      const verdict = allSentences(p).some((x) => ISR_VERDICT.test(fold(x.text)));
      const sentences: [string, Sentence, View | undefined][] = [
        ...p.sentences.map((x, j): [string, Sentence, undefined] => [`${where}.sentences[${j}]`, x, undefined]),
        ...views.flatMap((vw, k) => vw.sentences.map((x, j): [string, Sentence, View] => [`${where}.views[${k}].sentences[${j}]`, x, vw])),
      ];
      const told = new Set<View>();
      views.forEach((vw, k) => {
        if (!vw.isr && !vw.sentences.some((x) => x.isr) && isr.holdView(vw.holders)) {
          told.add(vw);
          add(
            'isr-holder',
            `${where}.views[${k}]`,
            "a view held by Wahb or Ka'b alone: if it is a story detail from the books of the Jews and Christians, mark it `isr` with its verdict; if it is a meaning opinion, clear it with the checker",
            vw.label,
          );
        }
        if (vw.isr && !vw.sentences.some((x) => x.cites.some((ct) => ct.seg.startsWith('ibn-kathir:')) || /⟦\d/.test(x.text)))
          add(
            'isr-yasir',
            `${where}.views[${k}]`,
            'a report marked as from the books of the Jews and Christians that al-Yasir does not carry: it stays in the originals only (D47)',
            vw.label,
          );
      });
      for (const [sw, x, vw] of sentences) {
        const marked = x.isr || vw?.isr;
        const text = [x.text, ...x.cites.map((ct) => ct.quote)].map((t) => fold(t)).join(' | ');
        const phrase = ISR_PHRASE.test(text) && !marked && !verdict;
        if (phrase)
          add(
            'isr-phrase',
            sw,
            'a report from the books of the Jews and Christians, by its words, with no `isr` mark and no verdict in its point («فلا يُصدَّق ولا يُكذَّب», «أبهمه الله», «لا طائل»)',
            x.text,
          );
        // the account told in a sentence; a verdict in the point covers it (2:102 p9, Harut and Marut, the model)
        if (!marked && !phrase && !verdict && !(vw && told.has(vw)) && isr.told(x.text))
          add(
            'isr-holder',
            sw,
            "Wahb's or Ka'b's account told: if it is from the books of the Jews and Christians, mark it `isr` with its verdict, or leave it out",
            x.text,
          );
        if (x.isr && !x.cites.some((ct) => ct.seg.startsWith('ibn-kathir:')) && !/⟦\d/.test(x.text))
          add(
            'isr-yasir',
            sw,
            'a report marked as from the books of the Jews and Christians that al-Yasir does not carry: it stays in the originals only (D47)',
            x.text,
          );
      }
      // list-mark (K3)
      for (const mark of p.lists ?? []) {
        if (mark === 'virtue' && !cites.some((ct) => /^(?:ibn-kathir|muharrar-asbab):/.test(ct.seg)))
          add('list-mark', `${where}.lists`, 'a virtue point cites no hadith from al-Yasir («ibn-kathir:») or al-Muharrar', p.q);
        if (mark === 'parable' && !cites.some((ct) => /مثل|ضرب/.test(fold(ct.quote))))
          add('list-mark', `${where}.lists`, 'a parable point whose quotes never call it one («مثل», «ضرب»): a book at the verse must', p.q);
        if (mark === 'abrogation' && !/نسخ|رفع/.test(ownText([p.q, ...allSentences(p).map((x) => x.text), ...views.map((vw) => vw.label)].join(' '))))
          add('list-mark', `${where}.lists`, 'an abrogation point that says nothing of a ruling lifted («رُفع», «نُسخ»)', p.q);
        // names (D92): the list opens a point by its mark alone; a wording point says it by its device
        if (mark === 'names' && prefix === 'e')
          add('list-mark', `${where}.lists`, 'a wording point on the ending is marked by its device, `khatm`, not by `lists: [names]`', p.q);
        else if (mark === 'names' && quranWords && !nameEnding(foldWords(quranWords), c.key))
          add('list-mark', `${where}.lists`, "a names mark on a verse that does not end with one of Allah's names (lists.ts nameEnding)", p.q);
        if (mark === 'story') {
          const [s, a] = verseOrder(c.key ?? '0:0');
          const inside = (ctx.stories ?? []).some((st) => {
            const [fs, fa] = verseOrder(st.from);
            const [, ta] = verseOrder(st.to);
            return s === fs && a >= fa && a <= ta;
          });
          if (!inside) add('list-mark', `${where}.lists`, 'a story mark on a verse no story in content/stories.json covers', p.q);
        }
      }
      // virtue (D92): an introduction's «ما ورد في فضلها؟» (intro.md) is a row of the virtue list by its mark alone
      if (p.kind === 'about' && re('‹فضلها›').test(q) && !p.lists?.includes('virtue'))
        add('list-mark', `${where}.lists`, "the introduction's «ما ورد في فضلها؟» without `lists: [virtue]`: the virtue list reads the mark", p.q);
      // topic-required (K9)
      if (p.kind === 'ruling' && !p.topic) add('topic-required', where, 'a ruling without its topic (src/lib/content/topics.ts)', p.q);
      if (p.topic === 'other') add('topic-required', `${where}.topic`, '«أحكام أخرى»: used rarely; check no topic fits', p.q, true);
      // conflict-heading, conflict-mark (K10); `against` on exactly the points that reconcile two texts (lists.ts
      // conflictPoint), since the list and the point's explainer link read it alone (D92)
      const reconciling = conflictPoint(`${prefix}${i}`, p);
      if (reconciling && !p.against)
        add(
          'conflict-mark',
          `${where}.against`,
          'a point that reconciles two texts says what it sets its verse against: `against` «verse» (another verse), «within» (this verse), or «hadith»',
          p.q,
        );
      if (!reconciling && p.against)
        add(
          'conflict-mark',
          `${where}.against`,
          '`against` is only for a point that reconciles two texts («كيف يُجمع بين…؟», al-Shinqiti, a lesson marked `conflict`)',
          p.q,
        );
      // compares-mark (D92): the verses a wording point compares its verse with, each quoted in the point itself
      if (p.compares) {
        if (prefix !== 'e') add('compares-mark', `${where}.compares`, '`compares` is for a wording point (the eloquence section)', p.q);
        const quoted = new Set([p.q, ...allSentences(p).map((s) => s.text)].flatMap((t) => [...t.matchAll(/⟦(\d+):(\d+)/g)].map((m) => `${m[1]}:${m[2]}`)));
        for (const k of p.compares)
          if (k === c.key || !quoted.has(k))
            add(
              'compares-mark',
              `${where}.compares`,
              k === c.key ? 'a point compares its verse with other verses, never with itself' : `${k} is not quoted in the point`,
              p.q,
            );
      }
      if (cites.some((ct) => ct.seg.startsWith('daf-iham:')) && !reconciles(p.q))
        add('conflict-heading', `${where}.q`, 'an al-Shinqiti point whose heading does not ask «كيف يُجمع بين…؟»', p.q);
      if (p.lists?.includes('conflict') && (prefix !== 'l' || !CONFLICT_LESSON.test(q)))
        add(
          'conflict-mark',
          `${where}.lists`,
          prefix === 'l'
            ? 'a conflict mark on a lesson whose heading compares nothing («ينافي», «تعارض», «تخالف», «كيف… وقد قال…؟»)'
            : "the conflict mark is for lessons: points are found by their heading and al-Shinqiti's cite",
          p.q,
        );
      // eloquence-too-long (D86): the answer, or each view of a disagreement, in at most three short sentences
      if (prefix === 'e')
        for (const [w, n] of [[where, p.sentences.length] as const, ...views.map((vw, k) => [`${where}.views[${k}]`, vw.sentences.length] as const)])
          if (n > 3) add('eloquence-too-long', w, `an eloquence answer of ${n} sentences (at most 3): keep the answer and its reason`, p.q);
    });

  // detail-in-summary (writer.md: the summary names the views of a disagreement on the core meaning only; a detail, «a word,
  // a name, a number», stays in its point): «وقيل» in a sentence that says the Quran left the thing unspecified (2:73 «ولم
  // يحدّد الله هذا الجزء… وقيل: فخذها»), and any report of an unnamed identification's views or of a marked report. «وقيل»
  // on the core meaning is the summary's own form («و⟦2:3:3⟧ قيل: …، وقيل: …»), so «وقيل» alone is not enough: it is in 100
  // summary sentences, the core meaning in nearly all.
  const same = (a: Cite, b: Cite) => a.seg === b.seg && a.quote === b.quote;
  const shares = (x: Sentence, cites: Cite[]) => x.cites.some((ct) => cites.some((hc) => same(ct, hc)));
  const names = (x: Sentence, label: string) => {
    const l = ownText(label).trim();
    return l.length > 1 && re(`‹${escapeRe(l)}›`).test(ownText(x.text));
  };
  const hidden: { cites: Cite[]; label?: string }[] = [];
  for (const [, , list] of sectionsOf(c))
    for (const p of list) {
      for (const vw of p.views ?? []) if (p.unnamed || vw.isr) hidden.push({ cites: vw.sentences.flatMap((x) => x.cites), label: vw.label });
      for (const x of allSentences(p)) if (x.isr) hidden.push({ cites: x.cites });
    }
  c.summary?.forEach((x, i) => {
    const own = fold(plain(x.text)).replace(/«[^»]*»/g, ' ');
    const detail = re('‹(?:وقيل|قيل) ?:|‹وقيل›').test(own) && UNSPECIFIED.test(own);
    if (detail)
      add(
        'detail-in-summary',
        `summary[${i}]`,
        'the summary says the Quran left it unspecified, then lists the reported views («وقيل»): keep the verdict, and leave the views to their point',
        x.text,
      );
    const hit = hidden.find((h) => shares(x, h.cites) || (h.label && names(x, h.label)));
    if (hit && !detail)
      add(
        'detail-in-summary',
        `summary[${i}]`,
        `the summary reports ${hit.label ? `the view «${hit.label}» of` : 'a sentence of'} an unnamed identification or a report from the books of the Jews and Christians: say only what the Quran states`,
        x.text,
      );
  });

  // isr-wording (F12): one form for the verdict on a report from the books of the Jews and Christians
  for (const r of readingOrder(c)) {
    if (r.as !== 'sentence') continue;
    const own = ownText(r.text);
    if (isrVerdict(own) && (!ISR_AGREED.test(own) || /اي كتب اليهود|لا يعرف صدق/.test(own)))
      add(
        'isr-wording',
        r.where,
        "the verdict in its agreed form: «…، فلا يُصدَّق ولا يُكذَّب.», or the source's own verdict quoted; not «أي كتب اليهود» or «لا يُعرف صدقها» (Ibn Kathir says «لا نصدق ولا نكذب»)",
        r.text,
      );
  }

  // who-line (K4; spec §4.1)
  const FRAME: Record<string, RegExp> = {
    addressee: re('^ ?الكلام هنا موجه الي›'),
    speaker: re('^ ?القايل›'),
    meant: re('^ ?المقصود ب'),
    asked: re('^ ?سال›'),
  };
  const seen = new Set<string>();
  const summaryText = (c.summary ?? []).map((x) => ` ${normaliseLoose(plain(x.text))} `);
  c.who?.forEach((w, i) => {
    const where = `who[${i}]`;
    const at = pointAt(c, w.point);
    const derived = w.kind === 'unnamed' || w.kind === 'story' || Boolean(at?.views.length);
    const id = `${w.kind}|${w.words?.join('-') ?? ''}`;
    if (seen.has(id)) add('who-line', where, `a second ${w.kind} line on the same words: one line per kind and words`, w.line?.text ?? w.point);
    seen.add(id);
    if (i >= 3) add('who-line', where, 'more than three who/what lines', w.line?.text ?? w.point);
    if (!at) return add('who-line', `${where}.point`, `no point ${w.point} in this verse`, w.point);
    if (w.kind === 'unnamed' && !at.p?.unnamed) add('who-line', where, 'an unnamed line on a point without `unnamed`', w.point);
    // the list of questions opens an asked line's point from its words (D92): they lie on a question the verse puts
    if (w.kind === 'asked' && !w.words) add('who-line', `${where}.words`, 'an asked line gives the words of the question it is about', w.point);
    else if (w.kind === 'asked' && quranWords && !verseQuestions(quranWords).some(([a, b]) => w.words![0] <= b && w.words![1] >= a))
      add('who-line', `${where}.words`, 'an asked line on words that put no question to the Prophet ﷺ («يسألونك», «سألك»; lists.ts verseQuestions)', w.point);
    if (w.words && ctx.verseWords && w.words[1] > ctx.verseWords.length)
      add('who-line', `${where}.words`, `words ${w.words.join('-')} out of the verse (1–${ctx.verseWords.length})`, w.point);
    if (derived && w.line)
      add(
        'who-line',
        `${where}.line`,
        'this line is derived (a disagreement, an unnamed identification, a story): give only its point and words, no `line`',
        w.line.text,
      );
    if (!derived && !w.line) add('who-line', where, 'a line restating a point with no views needs its `line`', w.point);
    if (!w.line || derived) return;
    const line = w.line;
    const theirs = [...at.sentences, ...at.views.flatMap((vw) => vw.sentences)].flatMap((x) => x.cites);
    if (!line.cites.length || line.cites.some((ct) => !theirs.some((t) => t.seg === ct.seg && t.quote === ct.quote)))
      add('who-line', `${where}.line`, `a line restates its point: cite only what ${w.point} already cites (same segment, same quote)`, line.text);
    const n = wordCount(line.text);
    if (n > 14) add('who-line', `${where}.line`, `a line of ${n} words (at most 14)`, line.text);
    const frame = FRAME[w.kind];
    if (frame && !frame.test(fold(plain(line.text))))
      add(
        'who-line',
        `${where}.line`,
        `a ${w.kind} line opens with its fixed frame (spec §4.1: «الكلام هنا موجَّه إلى…», «القائل هنا:…», «المقصود بـ…», «سأل…»)`,
        line.text,
      );
    const mine = normaliseLoose(plain(line.text));
    if (summaryText.some((x) => x.includes(` ${mine} `)))
      add('who-line', `${where}.line`, 'the line repeats a summary sentence word for word: the reader has just read it', line.text, true);
  });

  // prayer-span (spec §3.4)
  c.prayers?.forEach((pr, i) => {
    const where = `prayers[${i}]`;
    const verse = ctx.verseWords;
    if (pr.point && !pointAt(c, pr.point)) add('prayer-span', `${where}.point`, `no point ${pr.point} in this verse`, pr.point);
    if (!verse) return;
    if (pr.words[1] > verse.length)
      return add('prayer-span', `${where}.words`, `words ${pr.words.join('-')} out of the verse (1–${verse.length})`, pr.words.join('-'));
    // its source: a quote anywhere at this verse that calls it a prayer (its own point, the summary or a lesson)
    const quotes = [...(c.summary ?? []), ...sectionsOf(c).flatMap(([, , list]) => list.flatMap(allSentences))]
      .flatMap((x) => x.cites)
      .map((ct) => fold(ct.quote));
    if (!quotes.some((q) => PRAYER_NAMED.test(q)))
      add(
        'prayer-span',
        `${where}.words`,
        "a prayer that no quote at this verse calls one («دعاء», «سأل», «طلب»): the list «دعاء» is the scholars' word, never the opening word's",
        verse.slice(pr.words[0] - 1, pr.words[1]).join(' '),
      );
  });
}
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * An author named by his book («صاحب المحرر», «صاحب «السراج»», «صاحب التفسير»), for vague-name (D75): «صاحب» before the
 * first word of any library book's title (books.ts; a particle that opens a title, «من أسرار…», «على طريق…», is passed
 * over), folded. The books are the data, not a list of the phrases met so far.
 */
let vagueAuthorIx: { rx: RegExp; byWord: Map<string, { title: string; author: string; by?: string }> } | undefined;
function vagueAuthor() {
  if (!vagueAuthorIx) {
    const byWord = new Map<string, { title: string; author: string; by?: string }>();
    for (const b of new Set(bookById.values())) {
      const word = fold(b.title)
        .split(' ')
        .find((w) => w && !['من', 'علي', 'في'].includes(w));
      if (word && !byWord.has(word)) byWord.set(word, b);
    }
    vagueAuthorIx = { rx: re(`‹صاحب\\s*«?(${[...byWord.keys()].map(escapeRe).join('|')})›`, 'g'), byWord };
  }
  return vagueAuthorIx;
}

/** All rule issues for one verse's (or introduction's) content. */
export async function checkRules(c: RulesContent, ctx: RulesContext): Promise<Issue[]> {
  const out: Issue[] = [];
  const add = (rule: RuleId, where: string, message: string, text: string, warn = false) =>
    out.push({ rule, level: levelOf(rule, warn), where, message, text: clip(text, 160) });
  const { sentences, inline, views } = collect(c);
  // D75: name people. «صاحب المحرر» tells a plain reader nothing; al-Muharrar's author is خالد المزيني.
  {
    const all = fold(JSON.stringify(c, (k, v) => (k === 'cites' || k === 'meta' ? undefined : v)));
    for (const m of all.matchAll(vagueAuthor().rx)) {
      const book = vagueAuthor().byWord.get(m[1]!)!;
      add(
        'vague-name',
        'content',
        `name the author: «${book.by ?? book.author}» (in holders and preferredBy, a name his person card knows), not «صاحب ${book.title}»`,
        all.slice(Math.max(0, m.index! - 30), m.index! + 30),
      );
    }
  }
  /** cites whose surroundings show an excluded author: they support no holder */
  const tainted = new Set<Cite>();

  /** Does a sentence name a scholar who could grade a hadith: one of the five tafsir authors, a pronoun back to a
   *  grader, or a scholar's or author's card it marks (D92: the marks, never a list of names)? */
  const kinds = new Map((ctx.people ?? []).map((x) => [x.id, x.kind]));
  const graderNamed = (text: string) => {
    const f = fold(plain(text));
    if (fiveAuthors.test(f) || GRADER_BACK.test(f)) return true;
    return (ctx.names?.get(text) ?? []).some((x) => /^(?:scholar|author)$/.test(kinds.get(x.id) ?? ''));
  };
  for (const { where, s, list, at } of sentences) {
    const text = plain(s.text);
    const fm = foldMapped(text);
    const f = fm.text;

    // 0. Role scope: a narrow book is cited only in its own section; al-Samarra'i is cited for his own words.
    for (const [j, cite] of s.cites.entries()) {
      const fam = familyOf(bookOf(cite.seg));
      const scoped = SCOPED[fam];
      if (scoped && !scoped.sections.includes(sectionOf(where)))
        add('role-scope', `${where}.cites[${j}]`, `${scoped.why}: move the point there, or cite another book`, cite.seg);
      if (fam === 'samarrai') {
        const quoted = await quotedAround(cite, ctx);
        if (quoted)
          add(
            'quoted-source',
            `${where}.cites[${j}]`,
            "these are words al-Samarra'i quotes from another book or a hadith, not his own: cite his own words (D30, D56)",
            quoted,
          );
      }
    }

    // 0b. A quote cut from its frame: a refuted party's words shown alone as the scholar's.
    for (const [j, cite] of s.cites.entries()) {
      const hit = await dropsAttribution(cite, ctx, !!s.refutes);
      if (hit)
        add(
          'quote-drops-attribution',
          `${where}.cites[${j}]`,
          'the quote is cut from the frame that gives it to another party («يقولون:», «زعمت…», «فإن قيل:») or from the refutation right after it: shown alone on tap it reads as the scholar’s own view; start the quote at the frame, or end it after the refutation',
          hit,
        );
    }

    // 1. Class A: any book may quote an excluded author (Ibn Kathir, al-Muharrar, al-Samarra'i, al-Shinqiti,
    // Ibn 'Uthaymin); a cite next to «حكى القرطبي» is his.
    for (const [j, cite] of s.cites.entries()) {
      if (cite.full) continue;
      const hit = await excludedAround(cite, text, ctx.names?.get(s.text) ?? [], ctx);
      if (hit) {
        tainted.add(cite);
        add(
          'excluded-author',
          `${where}.cites[${j}]`,
          `an excluded author is speaking or reporting here (D30, D56): leave the view out, or cite the book's own words`,
          hit,
        );
      }
    }
    const named = excludedName(text);
    if (named) add('excluded-named', where, `names an excluded author «${named}» (D56): his views are not shown under his name`, text);

    // 3. Class B: a Prophetic text is quoted only with a collection or a grading (D46, D56), in its own sentence,
    // in the sentences it continues, or in the next when that one is only the grade: a grade elsewhere in the
    // point belongs to another hadith.
    // the quote whose subject is in the sentence before: sourced in either («فقال:» already reads back; «وقال:» too here)
    const sourced = PROPHET_QUOTE.some((p) => p.test(f))
      ? hadithSourced(list, at, graderNamed)
      : prophetGoesOn(list, at, f)
        ? [hadithSourced(list, at, graderNamed), hadithSourced(list, at - 1, graderNamed)].reduce((x, y) => (SOURCED_RANK[y] > SOURCED_RANK[x] ? y : x))
        : 'yes';
    if (sourced === 'no')
      add(
        'hadith-unsourced',
        where,
        'quotes the Prophet ﷺ with no collection or grading in the sentence, or in a next sentence that is only the grade (رواه/أخرجه/في الصحيح/البخاري/مسلم/صحيح…)',
        text,
      );
    else if (sourced === 'own')
      add(
        'hadith-own-grade',
        where,
        'quotes the Prophet ﷺ graded only in Tibyan’s own voice («ثبت/صحّ عن النبي ﷺ», «في الحديث الصحيح»): name the collection, or the scholar who grades it («ذكر ابن عثيمين أنه ثبت…»)',
        text,
      );

    // 4. Class F: «وفي قراءة أخرى» is only for the ten readings.
    if (OTHER_READING.test(f)) {
      const bad = [text, ...s.cites.map((x) => x.quote)].map((x) => normaliseLoose(x)).find((x) => NON_CANONICAL.test(x));
      if (bad)
        add('reading-frame', where, '«وفي قراءة أخرى» frames a codex or irregular reading (ابن مسعود/حرف أبي/مصحف/شاذ): that frame is only for the ten', text);
    }

    // 5. U0: «قال X:» promises X's words; a paraphrase after it misleads the reader checking the quote.
    for (const m of f.matchAll(SPEAKER_SAYS)) {
      const speaker = m[2]!.trim();
      if (NOT_A_NAMED_SPEAKER.test(speaker) || speaker.split(' ').length > 7) continue;
      if (quranSpeaker(speaker, ctx.names?.get(s.text) ?? [], kinds)) continue;
      const rest = f.slice(m.index! + m[0].length);
      // the speaker's words are the Quran's own («فقال الملك: ⟦2:258:21-23⟧»): a story character speaking in the verse
      if (/^\s*⟦\d/.test(text.slice(fm.map[m.index! + m[0].length] ?? text.length))) continue;
      const v = quotesVerbatim(rest, s.cites);
      // shown in the writer's own spelling, so it can be found in the JSON
      const sp = m.index! + m[0].indexOf(m[2]!);
      const said = original(text, fm.map, m.index! + m[0].indexOf(m[1]!), sp + speaker.length);
      const shown = original(text, fm.map, m.index! + m[0].indexOf(m[1]!), m.index! + m[0].length + 60, 160);
      if (v === 'adapted')
        add(
          'paraphrase-as-quote',
          where,
          `«${said}:» is followed by the cite's words changed, reordered or preceded by the writer's own: quote them exactly, or use «ذكر/يرى ${original(text, fm.map, sp, sp + speaker.length)} أن…» for paraphrase`,
          shown,
        );
      else if (v === 'paraphrase')
        add(
          'paraphrase-as-quote',
          where,
          `«${said}:» is not followed by 3+ words of a cite: use «ذكر/يرى ${original(text, fm.map, sp, sp + speaker.length)} أن…» for paraphrase`,
          shown,
        );
    }
  }

  // 6, 7. In all the app's text: sentences, headings, labels.
  const allText: [string, string][] = [...sentences.map((x): [string, string] => [x.where, x.s.text]), ...inline];
  const scopes = new Map(sentences.map((x) => [x.where, x.scope]));
  for (const [where, raw] of allText) {
    const pr = plain(raw);
    const fm = foldMapped(pr);
    const f = fm.text;
    // 6. U0, D37: Allah's speech as direct speech is the Quran itself, inserted from the data. A hadith
    // qudsi (the Prophet ﷺ quoting Allah, or framed as a hadith in the sentence or its point) is left to D46.
    const qudsi = (sc: string, at: number) => QUDSI.test(sc) || HADITH_SOURCE.test(sc) || OWN_GRADE.test(sc) || sc.slice(0, at).includes('ﷺ');
    for (const m of f.matchAll(ALLAH_SAYS)) {
      const after = f.slice(m.index! + m[0].length);
      const scope = scopes.get(where) ?? '';
      // «…» after it, in a point that quotes the Prophet ﷺ: the hadith goes on (1:intro «قال الله: «حمدني عبدي»»)
      const quoted = m[0].trimEnd().endsWith('«') && scope.includes('ﷺ');
      if (QURAN_TOKEN_AT.test(after) || qudsi(f, m.index!) || qudsi(scope, scope.length) || quoted) continue;
      const from = m.index! + m[0].search(/\S/);
      add(
        'allah-speech',
        where,
        "Allah's words as direct speech must be a Quran token ⟦s:a:w-w⟧, never reworded text",
        original(pr, fm.map, from, m.index! + m[0].length + 50),
      );
    }
    // 7. Creed: Allah's power is over everything.
    const nm = NARROWED.exec(normaliseLoose(raw));
    if (nm) add('narrowed-power', where, "narrows Allah's power to what He wills: say «على كل شيء قدير»", raw);
  }
  for (const [where, text] of inline) {
    const named = excludedName(text);
    if (named) add('excluded-named', where, `names an excluded author «${named}» (D56)`, text);
  }

  // 2. Class G: holders are named people with support in the view's own cites.
  for (const [where, vw] of views) {
    const seen = new Map<string, string>();
    const cites = vw.sentences.flatMap((x) => x.cites).filter((x) => !tainted.has(x));
    // a cite quotes the statement; the chain naming its authority comes just before it in the segment
    const quotes = await Promise.all(cites.map(async (x) => ` ${(await withChain(x, ctx)) ?? normaliseLoose(x.quote)} `));
    const weak = await Promise.all(cites.map((x) => weakChain(x, ctx)));
    const books = new Set(cites.map((x) => bookOf(x.seg)));
    const weakChecks: { hw: string; h: string; who: Who; forms: string[]; naming: number[] }[] = [];
    vw.holders.forEach((h, k) => {
      const hw = `${where}.holders[${k}]`;
      const ex = excludedName(h);
      if (ex) add('holder-group', hw, `an excluded author «${ex}» is not a holder (D30, D56)`, h);
      const opens = ctx.people ? holderCards(h, ctx.people) : [];
      // a holder is a named person (his card) or a group the glossary defines: anything else is an unnamed group
      // («بعض أهل البصرة», «نحويو الكوفيين») or a name with no card (D92: the cards and the glossary, not a word list)
      if (ctx.people && !ex && !opens.length && !groupHolder(h, ctx.glossary))
        add(
          'holder-group',
          hw,
          'opens no person card and is no group the glossary defines (`holders`): an unnamed group is not a holder (name it in the sentence and leave holders to named people); a named man needs a card in content/people.json',
          h,
        );
      if (opens.length && opens.every((x) => QURAN_FIGURE.has(x.kind)))
        add(
          'holder-quran-figure',
          hw,
          `holder «${h}» opens the card of ${opens[0]!.name}, a Quran figure: spell out the scholar («إبراهيم النخعي», «داود الظاهري», «إسحاق بن راهويه»)`,
          h,
        );
      const who = whoIs(h, ctx.people);
      const dup = seen.get(who.key);
      if (dup !== undefined) add('holder-duplicate', hw, `the same person as «${dup}»: list him once`, h);
      else seen.set(who.key, h);
      // the author of a cited book holds the view in his own words
      const author = authorOf(who.card, books, ctx.people);
      if (!author && !quotes.some((q) => holderSigns(h, who).some((sign) => carries(q, sign))))
        add(
          'holder-unsupported',
          hw,
          'no cite of this view names this holder, nor the chain before it or a «وكذا قال…» list after it; or every cite that does sits next to an excluded author',
          h,
        );
      else if (!author) {
        const forms = chainForms([h], who);
        const naming = quotes.flatMap((q, i) => (namesIn(q, forms) ? [i] : []));
        if (naming.length) weakChecks.push({ hw, h, who, forms, naming });
      }
    });
    const lines = weakChecks.length ? await Promise.all(cites.map((x) => lineOf(x, ctx))) : [];
    for (const { hw, h, who, forms, naming } of weakChecks) {
      // a sound cite whose report or paragraph names him (his name too far back for the chain window)
      if (cites.some((_, i) => weak[i] === null && namesIn(lines[i]!, forms))) continue;
      const kinds = naming.map((i) => weak[i] ?? null);
      const all = await Promise.all(naming.map((i, n) => weakFor(kinds[n]!, who, forms, cites[i]!, ctx)));
      if (all.every(Boolean))
        add(
          'holder-weak-chain',
          hw,
          `every cite naming this holder is an al-Tabari report through ${[...new Set(kinds)].map((w) => WEAK_LABEL[w!]).join(' / ')}: he is not a holder unless another book names him (keep the view, with the report in indirect speech)${ctx.fullText ? '' : '. Not settled: the full Ibn Kathir text, where another route may name him, is not here (run with the sources)'}`,
          h,
          !ctx.fullText,
        );
    }
  }

  // 2b. Names in the app's sentences («قال X», «رُوي عن X», «وهو قول X», «فسّره X»), read from the writer's marks
  // (D92): a man named for words whose every route in the sentence's cites is a weak chain for him. A warning: a
  // sentence may name him for a report it then rejects.
  if (ctx.people) {
    const cited = sentences.filter((x) => x.s.cites.length);
    const cards = new Map(ctx.people.map((x) => [x.id, x]));
    for (const { where, s } of cited) {
      const named = new Map<string, string>();
      for (const m of ctx.names?.get(s.text) ?? []) if (cards.has(m.id) && !named.has(m.id)) named.set(m.id, m.form);
      if (!named.size) continue;
      const cites = s.cites.filter((x) => !tainted.has(x));
      const books = new Set(cites.map((x) => bookOf(x.seg)));
      const quotes = await Promise.all(cites.map(async (x) => ` ${(await withChain(x, ctx)) ?? normaliseLoose(x.quote)} `));
      const weak = await Promise.all(cites.map((x) => weakChain(x, ctx)));
      let lines: string[] | undefined;
      for (const [id, form] of named) {
        const card = cards.get(id)!;
        if (QURAN_FIGURE.has(card.kind)) continue;
        // the author of a cited book, named for his own words
        if (authorOf(card, books, ctx.people)) continue;
        const who: Who = { key: `@${card.id}`, card, names: [card.name, card.full, ...card.aliases].map(loose) };
        const forms = chainForms([form], who);
        const naming = quotes.flatMap((q, i) => (namesIn(q, forms) ? [i] : []));
        if (!naming.length || naming.some((i) => weak[i] === null)) continue;
        lines ??= await Promise.all(cites.map((x) => lineOf(x, ctx)));
        if (cites.some((_, i) => weak[i] === null && namesIn(lines![i]!, forms))) continue;
        const all = await Promise.all(naming.map((i) => weakFor(weak[i]!, who, forms, cites[i]!, ctx)));
        if (all.every(Boolean))
          add(
            'named-weak-chain',
            where,
            `«${form}» is named for words whose every route in this sentence's cites is a report through ${[...new Set(naming.map((i) => weak[i]!))].map((w) => WEAK_LABEL[w]).join(' / ')}: say it without his name («ورُوي أن…»), or cite a book that names him`,
            s.text,
          );
      }
    }
  }

  // D79 (red-team): the reader-facing limits. Reason points cite al-Muharrar; reports name their collection; lengths;
  // Tibyan speaks in the third person.
  for (const [name, list] of [
    ['points', c.points],
    ['lessons', c.lessons ?? []],
    ['eloquence', c.eloquence ?? []],
  ] as const)
    list.forEach((p, i) => {
      const cites = [...p.sentences, ...(p.views ?? []).flatMap((vw) => vw.sentences)].flatMap((x) => x.cites);
      if (p.kind === 'reason' && !cites.some((x) => x.seg.startsWith('muharrar-asbab:')))
        add(
          'reason-source',
          `${name}[${i}]`,
          'a reason point cites no muharrar-asbab segment: al-Muharrar judges which report is the reason for revelation, so cite it (or give the point another kind)',
          p.q,
        );
    });
  for (const { where, s } of sentences) {
    const hit = uncollectedReport(s.text);
    if (hit)
      add(
        'hadith-uncollected',
        where,
        `a hadith reported («${hit}») with no collection named in the sentence: name it («رواه البخاري», «رواه مسلم», «رواه أحمد»…)`,
        s.text,
      );
  }
  for (const issue of lengthIssues(c)) add('too-long', issue.where, issue.message, issue.text);
  // headings too: a point's or lesson's question, an eloquence title, a view's label (a verse's words in it are a
  // ⟦token⟧ or «…», which the checks leave out)
  // creed wording: an attribute explained away, in Tibyan's own words and the word meanings
  for (const [where, text] of [
    ...sentences.filter((x) => !x.s.refutes).map((x) => [x.where, x.s.text] as const),
    ...inline,
    ...(c.hardWords ?? []).map((h, i) => [`hardWords[${i}].gloss`, `${h.text}: ${h.gloss}`] as const),
  ]) {
    const tawil = attributeTawil(text, c.key);
    if (tawil)
      add(
        'attribute-tawil',
        where,
        `an attribute of Allah explained away («${tawil}»): affirm it as He described Himself (D64, the Salaf's creed); if this reports another's view to refute it, say it is wrong and mark the sentence \`refutes\``,
        text,
      );
  }
  for (const [where, text] of [...sentences.map((x) => [x.where, x.s.text] as const), ...inline]) {
    // plain wording (plain.md): a bare book name, the book's compressed reasoning, a label naming only a category
    const book = shortBookName(text);
    if (book) add('short-book-name', where, `a book by a bare short name («${book}»): «التفسير الميسر», «اليسير في اختصار تفسير ابن كثير»`, text);
    const logic = bookLogic(text);
    if (logic) add('book-logic', where, `the book's compressed reasoning («${logic}»): say plainly what is true and what is not (plain.md §5)`, text);
    if (/\.(?:q|label)$/.test(where) && vagueLabel(text, where.endsWith('.label')))
      add('vague-label', where, 'the label or heading only names a category: say the actual answer («بينهما فرق: الحمد بالكلام وحده…»)', text);
    const second = secondPerson(text);
    if (second)
      add('second-person', where, `second person in Tibyan's own voice («${second}»): say it in the third person, or quote it, or gloss it with «أي:»`, text);
    const first = firstPersonPlural(text);
    if (first)
      add(
        'first-person',
        where,
        `first person plural in Tibyan's own voice («${first}»): say it in the third person («المسلم», «الناس»), or quote it, or gloss it with «أي:»`,
        text,
      );
  }
  // count-said-twice: a disagreement's tag already gives the count («للعلماء فيها قولان»)
  for (const [section, units] of [
    ['points', c.points],
    ['lessons', c.lessons ?? []],
    ['eloquence', c.eloquence ?? []],
  ] as const)
    for (const [i, p] of units.entries()) {
      if (!p.views?.length || p.unnamed) continue;
      for (const [k, sen] of p.sentences.entries()) {
        const count = viewCount(sen.text);
        if (count)
          add(
            'count-said-twice',
            `${section}[${i}].sentences[${k}]`,
            `the count is said twice: the tag under the heading already gives it («للعلماء فيها قولان»). Drop «${count}» and keep who prefers which (writer.md)`,
            sen.text,
          );
      }
    }
  // refutes-unmarked: a sentence that reports a view to say it is wrong carries the mark the quote check reads
  for (const { where, s, view } of sentences) {
    if (s.refutes || view) continue;
    const hit = reportedToRefute(s.text);
    if (hit)
      add(
        'refutes-unmarked',
        where,
        `this sentence reports a view to say it is wrong («${hit}»): mark it \`refutes\` (writer.md), so the quote check reads it as one`,
        s.text,
      );
  }
  // device-named: a style label is the scholars' name for the wording, so a quote of the point says it; «مناسبة ختام
  // الآية» is about the verse's last words, so the point quotes them
  const verseEnd = ctx.verseWords?.length;
  const [vs, va] = (c.key ?? '0:0').split(':').map(Number);
  c.eloquence?.forEach((p, i) => {
    const quotes = quotesOf(allSentences(p));
    for (const id of unnamedDevices(p.device ?? [], quotes))
      add(
        'device-named',
        `eloquence[${i}].device`,
        `the label \`${id}\` says the scholars name this wording so, and no quote of the point uses its name (devices.ts NAMED): drop the label`,
        p.q,
      );
    if (!p.device?.includes('khatm') || !verseEnd) return;
    // the heading asks about the ending in so many words («لماذا خُتمت الآية بذكر قدرة الله؟»), or the point quotes it
    const ends =
      re('‹[وف]?(?:ختم|ختمت|ختمها|ختما|يختم|تختم|ختام|خاتمه)›').test(fold(plain(p.q))) ||
      [p.q, ...allSentences(p).map((x) => x.text)].some((x) =>
        [...x.matchAll(/⟦(\d+):(\d+):(\d+)(?:-(\d+))?⟧/g)].some((m) => Number(m[1]) === vs && Number(m[2]) === va && Number(m[4] ?? m[3]) === verseEnd),
      );
    if (!ends)
      add('device-named', `eloquence[${i}].device`, "the label `khatm` is for a point on the verse's last words, and the point quotes none of them", p.q);
  });
  // heading-judgment: a heading or view label that states a ruling or verdict says it from its own quotes
  for (const [name, , list] of sectionsOf(c))
    list.forEach((p, i) => {
      const missing = unbackedJudgments(p.q, quotesOf(allSentences(p)));
      if (missing.length)
        add(
          'heading-judgment',
          `${name}[${i}].q`,
          `the heading states ${missing.join(', ')} and no quote of its point says so: say it in the scholar's word, or ask it as a question`,
          p.q,
        );
      p.views?.forEach((vw, k) => {
        const gone = unbackedJudgments(vw.label, quotesOf(vw.sentences));
        if (gone.length)
          add(
            'heading-judgment',
            `${name}[${i}].views[${k}].label`,
            `the label states ${gone.join(', ')} and no quote of its view says so: say the view in its scholar's word`,
            vw.label,
          );
      });
    });
  layerRules(c, ctx, add);
  return out;
}

/** Honorifics either side may add or drop: they are not the quoted words. */
const HONORIFICS_LOOSE =
  / (?:صلي الله عليه وسلم|صلي الله عليه واله وسلم|رضي الله عنهما|رضي الله عنهم|رضي الله عنها|رضي الله عنه|عليه السلام|عليهم السلام|رحمه الله|عز وجل|جل ثناوه|جل وعلا|سبحانه وتعالي|تبارك وتعالي|تعالي|سبحانه)(?= )/g;
const quoteWords = (s: string) => ` ${normaliseLoose(s)} `.replace(HONORIFICS_LOOSE, '').split(' ').filter(Boolean);
/** A gloss marker before the quoted words; the book has its own («أي:», «يعني»), so it is not a change of words. */
const GLOSS = new Set(['معناه', 'معني', 'اي', 'يعني']);
/**
 * After «قال X:», the words must be X's: the first 3 (or all, if the clause is shorter) found together in
 * one of the sentence's cites. Allowed, as quoting conventions: a gloss marker opening the words («أي:»,
 * «معناه»), a lemma label of one or two words and a colon («قال السعدي: الحكيم: مَن له…», 2:32), the
 * source's own sentence-initial «و/ف» dropped, honorifics. A Quran token stands for words the cite has in
 * ﴿…﴾, so it splits the run (and a lone «و» glued to it is not a word). The clause ends at «؛», «.» or the
 * next «وقال» (the next speaker).
 * Returns 'quote' when they are X's words; 'adapted' when they are not but a 3-word run of a cite comes
 * later in the clause (its words changed, reordered or preceded by the writer's own); 'paraphrase' when
 * no 3-word run of a cite is there.
 */
export function quotesVerbatim(rest: string, cites: Cite[]): 'quote' | 'adapted' | 'paraphrase' {
  const next = rest.search(/[\s،][وف]قال(?:ت)? /);
  const clause = next > 0 ? rest.slice(0, next) : rest;
  const label = clause.replace(/^\s*(?:[^\s:،؛.«»⟦]+\s+)?[^\s:،؛.«»⟦]+\s*:(?=\s*\S)/, '');
  if (label !== clause && quotesVerbatim(label, cites) === 'quote') return 'quote';
  const qs = cites.map((x) => ` ${quoteWords(x.quote).join(' ')} `);
  const chunks: string[][] = [];
  for (const c of clause.split(/⟦[^⟧]*⟧/)) {
    const end = c.search(/[؛.]/);
    chunks.push(quoteWords(end >= 0 ? c.slice(0, end) : c).filter((w) => !/^[وفبلك]$/.test(w)));
    if (end >= 0) break;
  }
  // «أي:» opens the gloss after a Quran token too («⟦2:112:3⟧ أي: أخلص»)
  for (const c of chunks) while (c.length > 1 && GLOSS.has(c[0]!)) c.shift();
  const found = (ws: string[], start: boolean) => {
    const run = ws.join(' ');
    return qs.some((q) => q.includes(` ${run} `) || (start && (q.includes(` و${run} `) || q.includes(` ف${run} `))));
  };
  let tested = 0;
  let ok = true;
  for (const c of chunks) {
    const ws = c.slice(0, 3 - tested);
    if (ws.length && !found(ws, tested === 0)) {
      ok = false;
      break;
    }
    tested += ws.length;
    if (tested >= 3) break;
  }
  if (ok) return 'quote';
  for (const c of chunks) for (let i = 0; i + 3 <= c.length; i++) if (found(c.slice(i, i + 3), true)) return 'adapted';
  return 'paraphrase';
}
