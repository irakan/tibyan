// The «فهرس» lists of the knowledge layer (knowledge-layer spec §2.3, D85): verses gathered by what they hold, so a
// reader can find every prayer, every call, every verse that seems to conflict with another. Nothing is written by
// hand here. Each list comes from one of three places, and from finished («ready») content only:
//   - the Quran text itself, by how its words are written: the calls (the mushaf's «يَٰ»), the questions put to the
//     Prophet ﷺ (a verb of asking with «ك»), Allah's names at verse ends. The Quran is closed, so each rule is run
//     over all of it in the unit tests and what it finds there was read: nothing waits for a later surah to break it;
//   - what the explanation already has: reason points, readings, ruling lessons, the points that reconcile two texts,
//     al-Samarra'i's similar-wording points;
//   - marks authored on cited points from controlled lists (schema.ts `lists`, `topic`, `prayers`; stories.json,
//     places.json): the app's classification, as device labels are (D64), never a free-text tag.
// Built when the app is built (vite.content.ts), next to the browse index (fihris.ts), and served as small files
// (listFiles): the lists' names and counts, one list, and for each verse the lists it is in, with its place there.
import { books } from './books.ts';
import { placed, writeOut, type Words } from './fihris.ts';
import { READING_TAG, REASON_TAG, REASON_TAG_LEGACY, REASON_UNPROVEN_GROUP } from './labels.ts';
import type { Community, Person, Place, Point, Story, SurahIntro, VerseContent } from './schema.ts';
import { RULING_TOPICS, topicLabels } from './topics.ts';
import { unmarked } from './tokens.ts';
import { normaliseLoose } from '../text/normalise.ts';

/** One row of a list: a verse (or a surah's introduction, `${s}:0`, as the app keys it) and where in it to open. */
export type Row = {
  key: string;
  /** the point the row opens at: 'p3', 'l2', 'e0' (fihris ids) */
  point?: string;
  /** the Quran words of that verse the row is about */
  words?: [number, number];
  /** what the row shows besides the verse reference: the point's heading or the row's Quran words, with the Quran
   *  words written in from the data between ⟪ and ⟫ (as fihris.ts writes headings), so the page loads no surah */
  label?: string;
  /** a similar-wording pair: the other verse */
  pair?: string;
  /** what the verse is set against, in the list of verses that seem to conflict (CONFLICT_NOTES) */
  note?: string;
};
/** A group of a list; a group that is one card's (a story, a person, a group of people, a place) names it, `card`,
 *  so the page can open the card; a story's says its verses, first and last (`range`), and its intro, written out
 *  as headings are (`about`, Quran words between ⟪ ⟫). */
export type ListGroup = { title?: string; rows: Row[]; card?: string; range?: [string, string]; about?: string };
export const LIST_IDS = [
  'reason',
  'reading',
  'rulings',
  'virtue',
  'prayer',
  'parable',
  'call',
  'asked',
  'abrogation',
  'names',
  'conflict',
  'similar',
  'story',
  'person',
  'community',
  'place',
] as const;
export type ListId = (typeof LIST_IDS)[number];
/** `name`: how «فهرس» lists it; `title` (and `sub`): its heading once opened. */
export type List = { id: ListId; name: string; title: string; sub?: string; groups: ListGroup[] };

/** The lists' reader-facing names (spec §3, §4; read-once tested there). The reason list's comes from labels.ts. */
const NAMES: Record<Exclude<ListId, 'reason'>, { name: string; title?: string; sub?: string }> = {
  reading: { name: READING_TAG },
  rulings: { name: 'أحكام' },
  virtue: { name: 'حديث في فضلها' },
  prayer: { name: 'دعاء' },
  // the vowel mark keeps «مثَل» from reading as مِثْل, "like"
  parable: { name: 'مثَل ضربه الله' },
  call: { name: 'نداء' },
  asked: { name: 'سؤال للنبي ﷺ وجوابه' },
  abrogation: { name: 'هل بقي حكمها أم رُفع؟' },
  names: { name: 'اسم من أسماء الله في ختامها' },
  conflict: { name: 'ما قد يبدو مخالفًا لغيرها', title: 'آيات قد يبدو أنها تخالف غيرها', sub: 'وكيف جمع العلماء بينها، فلا اختلاف في القرآن' },
  similar: { name: 'لفظ قريب من آية أخرى' },
  story: { name: 'القصص' },
  person: { name: 'أشخاص سمّاهم القرآن' },
  // the groups the Quran speaks to or about (communities.json): «community» in code only, never to the reader; not
  // «الجماعات», which today reads as movements and parties
  community: { name: 'فئات يذكرها القرآن' },
  place: { name: 'أماكن سمّاها القرآن' },
};

/** The conflict list's row notes: what the verse is set against (spec §3.11). */
export const CONFLICT_NOTES = { verse: 'مع آية أخرى', within: 'داخل الآية نفسها', hadith: 'مع حديث' } as const;
/** The call list's last group, and how many calls of one addressee make a group of their own. */
export const OTHER_CALLS = 'نداءات أخرى';
const OWN_GROUP = 3;

/** A Quran word as content/quran/surah-{s}.json holds it. */
export type QWord = { p: number; dk: string; end?: boolean };
/** The Quran data the lists read: a verse's words, and a token's words written out (fihris.ts `Words`). */
export type QuranData = { verse: (key: string) => readonly QWord[]; words: Words };
export type ListsInput = {
  verses: VerseContent[];
  intros?: SurahIntro[];
  stories?: Story[];
  places?: Place[];
  communities?: Community[];
  /** the person cards; those of people the Quran names (kinds «quran» and «story») make the list of people */
  people?: Person[];
};

// --- the Quran text ---------------------------------------------------------------------------------------------

/**
 * A Digital Khatt word folded for matching: vowel and Quranic marks off, the small alif written as «ا» (so «يَٰقَوۡمِ»
 * is «ياقوم», never the verb «يقوم»), hamza seats folded to «ا», ة ؤ ئ to ه و ي. The hamza «ء» stays, and so does
 * «ى»: «عَلَى» (on) is never the name «ٱلۡعَلِيُّ».
 */
export function qfold(dk: string): string {
  return dk
    .replace(/[\u06de\u0640]/g, '')
    .replace(/\u0670/g, 'ا')
    .replace(/[\u0671\u0622\u0623\u0625]/g, 'ا')
    .replace(/[\u064b-\u065f\u06d6-\u06ed\u08d3-\u08ff]/g, '')
    .replace(/ة/g, 'ه')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .trim();
}
/** Does a word end in a kasra or kasratan (its case is genitive): «ٱللَّهِ» in «نَصۡرَ ٱللَّهِ». */
const genitive = (dk: string) => /[\u0650\u064d\u08f2]$/.test(dk.replace(/[^\u064b-\u0652\u08f0-\u08f2]/g, ''));
/** A pause mark on a word (the mushaf's ۖ ۗ ۚ ۛ ۜ and the compulsory ۘ, ۙ): the end of a clause. */
const PAUSE = /[\u06d6-\u06dc]/;
/**
 * The call's «يا» as the mushaf writes it, at the head of the word (after «و» or «ف»): «ي», fatha, small alif
 * («يَٰقَوۡمِ», «وَيَٰٓـَٔادَمُ», «يَٰٓأَيُّهَا»). It is how every one of the Quran's 340 calls with «يا» is written but
 * «يَبۡنَؤُمَّ» (20:94); the unit tests run it over the whole Quran.
 */
const VOC = /^[وف]?\u064a\u064e\u0670/;
/** A call, from how the word is written: «يا» (VOC, or 20:94's «يبنؤم»), «أيها» standing alone, its «يا» left out
 *  («أَيُّهَ ٱلۡمُؤۡمِنُونَ», «أَيَّتُهَا ٱلۡعِيرُ»), or «اللهم», whose «م» stands for «يا». */
const isCall = (dk: string, f: string) => VOC.test(dk.replace(/[\u06e1\u0640]/g, '')) || /^(?:يبنوم|ايها|ايه|ايتها|[وف]?اللهم)$/.test(f);
/**
 * A called word joined to the word after it, so the call is both (a construct): its last vowel a fatha on a letter
 * without shadda («يَٰٓأَهۡلَ ٱلۡكِتَٰبِ», «يَٰمَعۡشَرَ ٱلۡجِنِّ»), or its last letter «ي» without shadda («يَٰبَنِيٓ
 * إِسۡرَٰٓءِيلَ», «يَٰٓأُوْلِي ٱلۡأَلۡبَٰبِ», «يَٰصَٰحِبَيِ ٱلسِّجۡنِ»), or «ذا» («يَٰذَا ٱلۡقَرۡنَيۡنِ»). Not «يَٰبَنِيَّ» (my sons,
 * 2:132), whose «ي» has a shadda, nor «يَٰمُوسَىٰ», whose last letter is «ى».
 */
const joined = (dk: string, f: string) => {
  const bare = dk.replace(/[\u0653\u06d6-\u06ed\u0640]/g, '');
  return /[^\u0651]\u064e$/.test(bare) || /\u064a[\u064e\u0650]?$/.test(bare) || /^[وف]?ياذا$/.test(f);
};
/** A verse's word as the patterns read it: its position, folded (qfold), whether a pause mark ends it, whether it
 *  is genitive, whether it is a call (isCall) and whether a called word is joined to the next (joined). */
export type W = { p: number; dk: string; f: string; pause: boolean; gen: boolean; call: boolean; joins: boolean };
export const foldWords = (ws: readonly QWord[]): W[] =>
  ws
    .filter((w) => !w.end)
    .map((w) => {
      const f = qfold(w.dk);
      return { p: w.p, dk: w.dk, f, pause: PAUSE.test(w.dk), gen: genitive(w.dk), call: isCall(w.dk, f), joins: joined(w.dk, f) };
    });
const verseWords = (quran: QuranData, key: string): W[] => foldWords(quran.verse(key));
const token = (key: string, [from, to]: [number, number]) => `⟦${key}:${from === to ? from : `${from}-${to}`}⟧`;
const words = (quran: QuranData, key: string, span: [number, number]) => writeOut(token(key, span), quran.words);

/** What a «يا» calls when it calls no one: a wish («يا ليتني») or a cry of woe, regret or joy («يا ويلنا»,
 *  «يا حسرتنا», «يا أسفى», «يا بشرى»). Not calls in the list's sense; all the Quran has (the unit tests). */
const NO_ONE = /^(?:ليت|ويل|حسر|اسف|بشر)/;
/**
 * The calls in a verse (spec §3.9), from how the words are written (isCall), each with its span and the words that
 * name whom it calls, folded (`to`), which group the list: «يا أيها» with the word after it, and after «الذين»,
 * «الذي» or «التي» the word after that too («يا أيها الذين آمنوا»); a called word joined to the next (joined) with it («يا بني إسرائيل»);
 * else the called word alone («يا قوم», «يا موسى»). Outside it: a call whose «يا» is left out before a name or
 * «ربّ» («يُوسُفُ أَعۡرِضۡ», «رَبَّنَا»; the latter are prayers, in their own list).
 */
export function verseCalls(ws: readonly W[]): { to: string; span: [number, number] }[] {
  const out: { to: string; span: [number, number] }[] = [];
  for (let i = 0; i < ws.length; i++) {
    const w = ws[i]!;
    if (!w.call) continue;
    const stem = w.f.replace(/^[وف](?=يا|الل)/, '').replace(/^يا(?=..)/, '');
    if (NO_ONE.test(stem)) continue;
    const ayyuha = /^(?:ايها|ايه|ايتها)$/.test(stem);
    // «أيها» alone calls only a noun with «ال» («أَيُّهَ ٱلثَّقَلَانِ»); before any other word it asks «which» (18:19)
    if (ayyuha && w.f === stem && !/^ال/.test(ws[i + 1]?.f ?? '')) continue;
    let end = i;
    if (ayyuha && ws[i + 1]) end = /^(?:الذين|الذي|التي)$/.test(ws[i + 1]!.f) && ws[i + 2] ? i + 2 : i + 1;
    else if (w.joins && ws[i + 1]) end = i + 1;
    const to = [stem.replace(/^اي(?:ه|ها|تها)$/, 'ايها'), ...ws.slice(i + 1, end + 1).map((x) => x.f)].map((x) => x.replace(/ىا$/, 'ى'));
    out.push({ to: to.join(' '), span: [w.p, ws[end]!.p] });
    i = end;
  }
  return out;
}

/** A word with its vowels and marks off but its hamza kept (a hamza written as its seat and «ٔ» composed: «سَأَلَكَ»):
 *  «يَسۡـَٔلُكَ» (asks you) is never «يَسۡلُكُ» (treads, 72:27). */
const withHamza = (dk: string) => dk.normalize('NFC').replace(/[\u064b-\u0653\u0655-\u065f\u0670\u06d6-\u06ed\u0640]/g, '');
/** A verb of asking (سأل، استفتى، استنبأ) whose object is «ك», the Prophet ﷺ: «يسألونك», «يسألك», «سألك», «يستفتونك»,
 *  «يستنبئونك»; never «سألتك» (I asked you, 18:76). The unit tests run it over the whole Quran. */
const ASKS_YOU = /^[وف]?(?:ي(?:س[\u0654أ]ل|ستفت|ستنب[\u0654ئ])(?:ون)?ك|س[\u0654أ]لك)$/;
/**
 * The questions put to the Prophet ﷺ (spec §4.3), from the verb that asks him (ASKS_YOU). The span runs to the
 * clause's pause mark, or to the word before the answer («قل», «فإني»), at most nine words.
 */
export function verseQuestions(ws: readonly QWord[]): [number, number][] {
  const all = ws.filter((w) => !w.end);
  const folded = foldWords(all);
  const out: [number, number][] = [];
  for (let i = 0; i < all.length; i++) {
    if (!ASKS_YOU.test(withHamza(all[i]!.dk))) continue;
    const start = i > 0 && /^[وف]?اذا$/.test(folded[i - 1]!.f) ? i - 1 : i;
    let end = i;
    for (let j = i; j < folded.length && j <= i + 8; j++) {
      if (j > i && (folded[j]!.f === 'قل' || /^فان/.test(folded[j]!.f))) break;
      end = j;
      if (folded[j]!.pause) break;
    }
    out.push([folded[start]!.p, folded[end]!.p]);
    i = end;
  }
  return out;
}

/**
 * Allah's names a verse may end with (spec §3.5), folded: every one the Quran ends a verse with after a word that
 * names Him (ANCHOR). A closed list, the Quran being closed; the unit tests run nameEnding over the whole Quran, and
 * every ending it finds there was read. Left out, because the Quran ends verses with them about others after the same
 * words: «الكريم» («إِنَّهُۥ لَقَوۡلُ رَسُولࣲ كَرِيمࣲ», 69:40), «الأعلى» (Pharaoh's «أَنَا۠ رَبُّكُمُ ٱلۡأَعۡلَىٰ», 79:24; Musa,
 * 20:68), «الملك» (written as «ٱلۡمَلَكُ», the angels, 89:22).
 */
const DIVINE_NAMES = new Set(
  [
    'عليم حكيم غفور رحيم سميع بصير عزيز قدير واسع خبير حليم تواب حميد شاكر رءوف علي عظيم لطيف غني حي قيوم قريب محيط وهاب',
    'قوي كبير متعال مجيد ودود فتاح غفار قهار واحد رقيب وكيل حفيظ مقيت حسيب شهيد شكور عفو مجيب رزاق متين خلاق رحمان',
    'اكرم قدوس سلام مومن مهيمن جبار متكبر خالق باري مصور اول اخر ظاهر باطن بر علام',
  ]
    .join(' ')
    .split(' '),
);
/** A word's forms as a name: as it is, without «و», «ف» or the «ل» of emphasis before it («لَغَفُورٞ»), without
 *  «ال», without the alif of an accusative («عَلِيمًا»). */
const nameForms2 = (f: string) =>
  [f, f.replace(/^[وفل](?=..)/, '')].flatMap((x) => [x, x.replace(/^ال(?=..)/, '')]).flatMap((x) => [x, x.replace(/(?<=..)ا$/, '')]);
const isName = (f: string) => nameForms2(f).some((x) => DIVINE_NAMES.has(x));
/** The name as an ending's key: without the «ل» of emphasis («لغفور» is «غفور»; «لطيف» stays). */
const keyWord = (f: string) => (/^ل[^ل]/.test(f) && !DIVINE_NAMES.has(f) && !DIVINE_NAMES.has(f.replace(/ا$/, '')) && isName(f.slice(1)) ? f.slice(1) : f);
const ANCHOR = /^[وف]?(?:الله|بالله|لله|انه|انك|هو|ربك|ربنا|ربي|ربكم|ربه|ربهم)$/;
/** Words between the anchor and the ending that belong to neither: «أنت» («إنك أنت»), «كان» («إن الله كان»),
 *  «لهو» («وإن الله لهو»). */
const BETWEEN = /^(?:انت|كان|لهو)$/;
/** How an ending that does not start with a name may start: a preposition («على كل شيء قدير», «بما تعملون بصير»,
 *  «للأوابين غفورًا»); never the «ل» of emphasis before a noun («إِنَّهُۥ لَقَوۡلُ رَسُولࣲ كَرِيمࣲ», 69:40). */
const LEADS = /^(?:علىا?|عما|لما|عن|لل\S+|ب\S+)$/;
/** Is the anchor genitive: its own last vowel, or for «رب» with a pronoun the vowel on its «ب» («مِّن رَّبِّكُمۡ»);
 *  «رَبِّي» is not, its kasra is the «ي»'s. */
const anchorGen = (w: W) => (/^[وف]?رب(?:ك|كم|ه|هم|نا)$/.test(w.f) ? /^[وف]?\u0631[\u064b-\u0652]*\u0628\u0651?\u0650/.test(w.dk) : /^[وف]?ربي$/.test(w.f) ? false : w.gen);
/** Verses whose ending reads as names of Allah's but is said of someone else, by the scholars' reading: 44:49
 *  («ذُقۡ إِنَّكَ أَنتَ ٱلۡعَزِيزُ ٱلۡكَرِيمُ», said to the sinner in Hell, in mockery), 100:7 («وَإِنَّهُۥ عَلَىٰ ذَٰلِكَ
 *  لَشَهِيدࣱ», of man by one reading, of Allah by another). */
const NOT_HIS = new Set(['44:49', '100:7']);
/**
 * A verse that ends with one of Allah's names: one of its last four words is a name, and an anchor (الله، إنه، إنك،
 * هو، ربك، ربنا…) is in its last six. The ending is the words after the last anchor that a name follows, past
 * BETWEEN («إنك أنت السميع العليم» ends «السميع العليم»), which groups the verses by ending. So that a creature
 * described after the same words is never taken for Him («إِنَّهُۥ كَانَ عَبۡدࣰا شَكُورࣰا», Nuh, 17:3), the ending:
 *   - starts with the name, or with a preposition (LEADS) and then the name is a predicate: without «ال», not
 *     genitive («عَلَىٰ كُلِّ شَيۡءࣲ قَدِيرࣱ»; not «عَلَىٰ كُلِّ قَلۡبِ مُتَكَبِّرࣲ جَبَّارࣲ», 40:35; not «بِٱلۡأُفُقِ ٱلۡأَعۡلَىٰ», Jibril, 53:7);
 *   - after «هو» alone starts with a name with «ال» («وَهُوَ ٱلۡعَلِيمُ»; not «وَهُوَ شَهِيدࣱ», the listener, 50:37);
 *   - joins no other noun or clause with «و» or «ف» («لَهُم مَّغۡفِرَةࣱ وَأَجۡرࣱ كَبِيرࣱ», 67:12);
 *   - does not start with «ذو», which describes something else, «ذُو ٱلۡفَضۡلِ ٱلۡعَظِيمِ» (the bounty is great, 2:105);
 *   - after a genitive anchor is genitive too: «إِنَّ نَصۡرَ ٱللَّهِ قَرِيبٞ» (His help is near, 2:214) is not an ending
 *     with a name, «بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ» is.
 */
export function nameEnding(ws: readonly W[], key?: string): { span: [number, number]; key: string } | null {
  if (key && NOT_HIS.has(key)) return null;
  const last6 = ws.slice(-6);
  if (!ws.slice(-4).some((w) => isName(w.f))) return null;
  const anchors = last6.flatMap((w, i) => (ANCHOR.test(w.f) ? [i] : []));
  for (const a of anchors.toReversed()) {
    let from = a + 1;
    while (from < last6.length && (BETWEEN.test(last6[from]!.f) || ANCHOR.test(last6[from]!.f))) from++;
    const ending = last6.slice(from);
    const at = ending.findIndex((w) => isName(w.f));
    if (at < 0) continue;
    const name = ending[at]!;
    const first = ending[0]!;
    if (/^[وفل]?(?:ذو|ذي|ذا)$/.test(first.f)) return null;
    if (at > 0 && (!LEADS.test(first.f) || /^[وفل]?ال/.test(name.f) || name.gen)) return null;
    if (at === 0 && /^[وف]?هو$/.test(last6[from - 1]!.f) && !/^[وفل]?ال/.test(name.f)) return null;
    if (ending.some((w, i) => i > 0 && /^[وف]/.test(w.f) && !isName(w.f))) return null;
    if (anchorGen(last6[a]!) && !name.gen) return null;
    return { span: [first.p, ending.at(-1)!.p], key: ending.map((w) => keyWord(w.f)).join(' ') };
  }
  return null;
}

/** A name as the lists compare it with the Quran's words: the hamza and its seat dropped before folding, as the two
 *  spell it apart («إسرائيل», «إِسۡرَٰٓءِيلَ»; «الملائكة», «لِلۡمَلَـٰٓئِكَةِ»); then ى as ي and ة as ه. */
const unhamza = (s: string) => s.replace(/[يىو][\u064b-\u0653\u0670]*\u0654|[ءئؤ\u0654]/g, '');
const skel = (s: string) => s.replace(/ى/g, 'ي').replace(/ة/g, 'ه');
/** An alias, as everyday Arabic spells it, folded for comparing with the Quran's words. */
export const nameFold = (alias: string) => skel(normaliseLoose(unhamza(alias)).replace(/[أإآ]/g, 'ا'));
/** A Digital Khatt word folded the same way: the small yeh of «إِبۡرَٰهِـۧمَ» is a yeh; «ى» with a small alif is the
 *  «ى» of everyday spelling at the end («مُوسَىٰ»), an «ا» inside («مِيكَىٰلَ», ميكال). */
const dkName = (dk: string) =>
  skel(
    qfold(unhamza(dk).replace(/\u06e7/g, 'ي'))
      .replace(/ىا$/, 'ى')
      .replace(/ىا/g, 'ا'),
  );
/** The forms in which a Quran word may hold a name: as it is; after a clitic (و ف ب ل ك); «لل» for «ل» + «ال»
 *  («لِلۡمَلَـٰٓئِكَةِ»); after a call's «يا» («يَٰٓـَٔادَمُ», «يَٰمُوسَىٰ»). */
const nameForms = (f: string) => [f, f.replace(/^[وفبلك](?=..)/, ''), f.replace(/^[وف]?لل(?=..)/, 'ال'), f.replace(/^[وف]?يا(?=..)/, '').replace(/^ا+/, 'ا')];

/** «بني», «بنو», «يا بني» before a name: the name is then a people's («بني إسرائيل»), not the person's (يعقوب) */
const SONS = /^[وف]?(?:يا)?بن[يو]$/;

/**
 * Where a verse's own words name someone or something by one of its aliases (spec §2.3 «person», «community»,
 * «place»): the word span of the first match, or null. Each word of a several-word alias in turn («بني إسرائيل»); a
 * clitic, «لل» or a call's «يا» only before the first. A name right after «بني» is the people's, so it counts only
 * for an alias that holds «بني» itself.
 */
export function namedIn(ws: readonly QWord[], aliases: readonly string[]): [number, number] | null {
  const words = ws.filter((w) => !w.end).map((w) => ({ p: w.p, f: dkName(w.dk) }));
  for (const alias of aliases) {
    const parts = nameFold(alias).split(' ');
    for (let i = 0; i + parts.length <= words.length; i++)
      if (
        nameForms(words[i]!.f).includes(parts[0]!) &&
        parts.every((x, k) => k === 0 || words[i + k]!.f === x) &&
        !(i > 0 && SONS.test(words[i - 1]!.f))
      )
        return [words[i]!.p, words[i + parts.length - 1]!.p];
  }
  return null;
}

// --- the explanation --------------------------------------------------------------------------------------------

const order = (key: string) => {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return s * 1000 + a;
};
/** Quran tokens in a text: the verse and word span of each. */
const tokens = (text: string) =>
  [...text.matchAll(/⟦(\d+):(\d+)(?::(\d+)(?:-(\d+))?)?⟧/g)].map((m) => ({
    key: `${m[1]}:${m[2]}`,
    span: m[3] ? ([Number(m[3]), Number(m[4] ?? m[3])] as [number, number]) : null,
  }));
/** A heading's own words, Quran tokens out, loose (normalise.ts): for the heading patterns below. */
const ownLoose = (q: string) => ` ${normaliseLoose(unmarked(q).replace(/⟦[^⟧]*⟧/g, ' ⟦⟧ '))} `;
const allSentences = (p: Point) => [...p.sentences, ...(p.views ?? []).flatMap((vw) => vw.sentences)];
const segBook = (seg: string) => seg.split(':')[0]!;

/** The books, and parts of books, quoted for reconciling texts that seem to conflict (books.ts role «conflicts»). */
const CONFLICT_BOOKS = new Set(
  books.flatMap((b) => [...(b.roles.includes('conflicts') ? [b.id] : []), ...(b.sections ?? []).filter((x) => x.roles.includes('conflicts')).map((x) => x.id)]),
);
/** «كيف يُجمع بين…»: a heading that reconciles two texts (loose: «يجمع بين», «يجمع بينهما», «يجمع بينها»). */
const RECONCILES = / يجمع (?:بين|بينهما|بينها)(?= |$)/;
/** A hadith named as such: «حديث», «أحاديث», or the Prophet's own word or deed («نهي النبي ﷺ», «قول رسول الله ﷺ»);
 *  never «ﷺ» alone, which follows his name in any sentence about him. */
const NAMES_HADITH = / [وبل]?(?:ال)?(?:حديث|احاديث)(?= )| [وبل]?(?:نهي|نهيه|قول|قوله|امر|امره|فعل|فعله) (?:النبي|رسول الله)(?= )/;
/** Another verse named in words: «آية أخرى», «آيات الميراث», «في سورة النساء». */
const NAMES_VERSE = / (?:[وب]?ايه اخري|[وب]?ايات|[وفب]?سوره) /;
/**
 * What a reconciling point sets its verse against, from what it quotes or names (A6's review): another verse when its
 * heading quotes one (a token of another verse); a hadith when the heading names one (NAMES_HADITH); another verse
 * when the heading names one in words; the verse itself when the heading quotes only this verse. A heading that
 * quotes and names nothing (a lesson's statement) is read through its answer the same way. When nothing says, no
 * note: a wrong «داخل الآية نفسها» is worse than none.
 */
export function conflictNote(key: string, p: Pick<Point, 'q' | 'sentences' | 'views'>): (typeof CONFLICT_NOTES)[keyof typeof CONFLICT_NOTES] | undefined {
  const own = ownLoose(p.q);
  const quoted = tokens(p.q);
  if (quoted.some((t) => t.key !== key)) return CONFLICT_NOTES.verse;
  if (NAMES_HADITH.test(own)) return CONFLICT_NOTES.hadith;
  if (NAMES_VERSE.test(own)) return CONFLICT_NOTES.verse;
  if (quoted.length) return CONFLICT_NOTES.within;
  const answer = [...p.sentences, ...(p.views ?? []).flatMap((vw) => vw.sentences)];
  if (answer.some((x) => tokens(x.text).some((t) => t.key !== key))) return CONFLICT_NOTES.verse;
  if (answer.some((x) => NAMES_HADITH.test(ownLoose(x.text)))) return CONFLICT_NOTES.hadith;
  return undefined;
}

/** «لماذا خُتمت الآية بـ…؟», «لماذا ختم الدعاء بـ…؟», «ما معنى … في ختام الآية؟»: a heading on why the verse ends so. */
const WHY_ENDING = / [وف]?(?:ختمت|ختم|ختما|ختام) (?:هذه )?(?:الايه|الدعاء|النهي|ذكر|دعاءهما|ب\S*|⟦⟧)| في ختام الايه /;
export const asksEnding = (p: Point) => (p.device ?? []).includes('khatm') || WHY_ENDING.test(ownLoose(p.q));
/** A point about the call (spec §3.9): an eloquence point whose heading quotes the call, at most one word more. */
const aboutSpan = (p: Point, key: string, [from, to]: [number, number]) =>
  tokens(p.q).some((t) => t.key === key && t.span && t.span[0] <= from && t.span[1] >= to && t.span[1] - t.span[0] <= to - from + 1);
/** A point on what was asked («عمّ سأل الصحابة في ⟦…⟧؟»): it asks about the question and quotes it. */
const ASKS_QUESTION = / (?:[وف]?عم |[وف]?عن ماذا |من الذين )?(?:سال|سالوا|يسالون|سوالهم|السوال)(?= )/;
const quotesSpan = (p: Point, key: string, [from, to]: [number, number]) => tokens(p.q).some((t) => t.key === key && t.span && t.span[0] <= to && t.span[1] >= from);

/** Sorts rows into mushaf order, keeping the order of rows within one verse. */
const byVerse = (rows: Row[]) => rows.toSorted((x, y) => order(x.key) - order(y.key));

/**
 * The lists of these verses (finished ones only), in LIST_IDS order; a list with no rows is left out.
 * `quran` gives the Quran words; stories and places come from their files (stories.json, places.json) once written.
 */
export function buildLists(input: ListsInput, quran: QuranData): List[] {
  const verses = input.verses.filter((c) => c.status === 'ready').toSorted((x, y) => order(x.key) - order(y.key));
  const intros = (input.intros ?? []).filter((x) => x.status === 'ready').toSorted((x, y) => x.surah - y.surah);
  const heading = (p: Point) => writeOut(p.q, quran.words);
  const pointRow = (key: string, x: { id: string; p: Point }): Row => ({ key, point: x.id, label: heading(x.p) });
  const marked = (mark: NonNullable<Point['lists']>[number]) => verses.flatMap((c) => placed(c).filter((x) => x.p.lists?.includes(mark)).map((x) => pointRow(c.key, x)));
  /** the finished verses whose own words name one of these aliases, each with the words */
  const namedRows = (aliases: readonly string[]): Row[] =>
    verses.flatMap((c) => {
      const span = namedIn(quran.verse(c.key), aliases);
      return span ? [{ key: c.key, words: span, label: words(quran, c.key, span) }] : [];
    });
  const lists: List[] = [];
  const add = (id: Exclude<ListId, 'reason'>, groups: ListGroup[]) => {
    const kept = groups.filter((g) => g.rows.length);
    if (kept.length) lists.push({ id, name: NAMES[id].name, title: NAMES[id].title ?? NAMES[id].name, ...(NAMES[id].sub ? { sub: NAMES[id].sub } : {}), groups: kept });
  };

  // reason: al-Muharrar's verdict decides the label (K1); a point with no verdict yet keeps the old wording
  {
    const rows = verses.flatMap((c) => placed(c).flatMap((x) => (x.p.kind === 'reason' ? [{ row: pointRow(c.key, x), verdict: x.p.reason?.verdict }] : [])));
    const legacy = rows.filter((r) => !r.verdict);
    const groups: ListGroup[] = [
      { title: REASON_TAG, rows: rows.filter((r) => r.verdict === 'established').map((r) => r.row) },
      { title: REASON_TAG_LEGACY, rows: legacy.map((r) => r.row) },
      { title: REASON_UNPROVEN_GROUP, rows: rows.filter((r) => r.verdict === 'not-established').map((r) => r.row) },
    ].filter((g) => g.rows.length);
    const name = legacy.length ? REASON_TAG_LEGACY : REASON_TAG;
    if (groups.length) lists.push({ id: 'reason', name, title: name, groups });
  }

  add('reading', [{ rows: verses.flatMap((c) => placed(c).filter((x) => x.p.kind === 'reading').map((x) => pointRow(c.key, x))) }]);

  // rulings: the ruling lessons, by topic in topics.ts order; those not yet given one, last
  {
    const rows = verses.flatMap((c) => placed(c).flatMap((x) => (x.p.kind === 'ruling' && x.id.startsWith('l') ? [{ row: pointRow(c.key, x), topic: x.p.topic }] : [])));
    add('rulings', [
      ...RULING_TOPICS.map((t) => ({ title: topicLabels[t], rows: rows.filter((r) => r.topic === t).map((r) => r.row) })),
      { rows: rows.filter((r) => !r.topic).map((r) => r.row) },
    ]);
  }

  // virtue: the surah introductions' «ما ورد في فضلها؟» first, then the marked points
  add('virtue', [
    {
      rows: [
        ...intros.flatMap((x) =>
          x.points.flatMap((p, i) => (p.lists?.includes('virtue') || / [وف]?فضلها /.test(ownLoose(p.q)) ? [pointRow(`${x.surah}:0`, { id: `p${i}`, p })] : [])),
        ),
        ...marked('virtue'),
      ],
    },
  ]);

  add('prayer', [{ rows: verses.flatMap((c) => (c.prayers ?? []).map((x) => ({ key: c.key, words: x.words, label: words(quran, c.key, x.words), ...(x.point ? { point: x.point } : {}) }))) }]);
  add('parable', [{ rows: marked('parable') }]);

  // calls: grouped by whom they call (verseCalls `to`), each group titled with the Quran's words from its first verse;
  // one called fewer than OWN_GROUP times goes to the last group, «نداءات أخرى», the commonest groups first
  {
    const rows = new Map<string, Row[]>();
    for (const c of verses)
      for (const call of verseCalls(verseWords(quran, c.key))) {
        const about = placed(c).find((x) => x.id.startsWith('e') && aboutSpan(x.p, c.key, call.span));
        rows.set(call.to, [...(rows.get(call.to) ?? []), { key: c.key, words: call.span, label: words(quran, c.key, call.span), ...(about ? { point: about.id } : {}) }]);
      }
    const own = [...rows.values()].filter((x) => x.length >= OWN_GROUP).toSorted((x, y) => y.length - x.length || order(x[0]!.key) - order(y[0]!.key));
    const other = byVerse([...rows.values()].filter((x) => x.length < OWN_GROUP).flat());
    add('call', [...own.map((list) => ({ title: list[0]!.label, rows: list })), ...(other.length ? [{ title: OTHER_CALLS, rows: other }] : [])]);
  }

  // asked: each question its own row (2:219 asks two)
  add('asked', [
    {
      rows: verses.flatMap((c) =>
        verseQuestions(quran.verse(c.key)).map((span) => {
          const about = placed(c).find((x) => x.id.startsWith('p') && ASKS_QUESTION.test(ownLoose(x.p.q)) && quotesSpan(x.p, c.key, span));
          return { key: c.key, words: span, label: words(quran, c.key, span), ...(about ? { point: about.id } : {}) };
        }),
      ),
    },
  ]);

  add('abrogation', [{ rows: marked('abrogation') }]);

  // names: grouped by ending, the commonest first; a row opens the "why it ends so" point where there is one
  {
    const groups = new Map<string, Row[]>();
    for (const c of verses) {
      const end = nameEnding(verseWords(quran, c.key), c.key);
      if (!end) continue;
      const why = placed(c).find((x) => asksEnding(x.p));
      groups.set(end.key, [...(groups.get(end.key) ?? []), { key: c.key, words: end.span, ...(why ? { point: why.id } : {}) }]);
    }
    add(
      'names',
      [...groups.values()]
        .toSorted((x, y) => y.length - x.length || order(x[0]!.key) - order(y[0]!.key))
        .map((rows) => ({ title: words(quran, rows[0]!.key, rows[0]!.words!), rows })),
    );
  }

  // conflict: points-section points citing a «conflicts» book or headed «كيف يُجمع بين…»; lessons marked so
  add('conflict', [
    {
      rows: verses.flatMap((c) =>
        placed(c).flatMap((x) => {
          const point = x.id.startsWith('p') && (allSentences(x.p).some((s) => s.cites.some((ct) => CONFLICT_BOOKS.has(segBook(ct.seg)))) || RECONCILES.test(ownLoose(x.p.q)));
          const lesson = x.id.startsWith('l') && x.p.lists?.includes('conflict');
          if (!point && !lesson) return [];
          const note = conflictNote(c.key, x.p);
          return [{ ...pointRow(c.key, x), ...(note ? { note } : {}) }];
        }),
      ),
    },
  ]);

  add('similar', [{ rows: similarPairs(verses).map((x) => ({ key: x.key, point: x.point, pair: x.pair, label: heading(x.p) })) }]);

  // stories: a group per story, a row per finished verse of its range, opening the point marked as the story's
  add(
    'story',
    (input.stories ?? [])
      .toSorted((x, y) => order(x.from) - order(y.from))
      .map((st) => ({
        title: st.title,
        card: st.id,
        range: [st.from, st.to] as [string, string],
        about: st.intro.map((x) => writeOut(x.text, quran.words)).join(' '),
        rows: verses
          .filter((c) => c.key.split(':')[0] === st.from.split(':')[0] && order(c.key) >= order(st.from) && order(c.key) <= order(st.to))
          .map((c) => {
            const at = placed(c).find((x) => x.p.lists?.includes('story'));
            return { key: c.key, ...(at ? { point: at.id, label: heading(at.p) } : {}) };
          }),
      })),
  );

  // people: a group per person the Quran names (person cards of kinds «quran» and «story»), a row per finished verse
  // whose own words name them, in mushaf order; people with no such verse are left out
  add(
    'person',
    (input.people ?? [])
      .filter((x) => x.kind === 'quran' || x.kind === 'story')
      .map((x) => ({ x, rows: namedRows(x.aliases) }))
      .filter((g) => g.rows.length)
      .toSorted((a, b) => order(a.rows[0]!.key) - order(b.rows[0]!.key))
      .map(({ x, rows }) => ({ title: x.honorific ? `${x.name} ${x.honorific}` : x.name, card: x.id, rows })),
  );

  // groups of people (spec §4.4): the verses whose own words name the group, then those whose who line names it (that
  // row links the line's point), then those of a passage the card says is about them (`passages`, each over a quote);
  // a verse whose explanation merely mentions the group is not counted
  add(
    'community',
    (input.communities ?? []).map((cm) => {
      const rows = new Map(namedRows(cm.aliases).map((r) => [r.key, r]));
      const names = cm.aliases.map((a) => normaliseLoose(a));
      const inPassage = (key: string) => (cm.passages ?? []).some((p) => order(p.from) <= order(key) && order(key) <= order(p.to));
      for (const c of verses) {
        const line = (c.who ?? []).find((w) => w.line && names.some((a) => normaliseLoose(w.line!.text).includes(a)));
        if (line && !rows.has(c.key)) rows.set(c.key, { key: c.key, point: line.point });
        else if (!rows.has(c.key) && inPassage(c.key)) rows.set(c.key, { key: c.key });
      }
      return { title: cm.name, card: cm.id, rows: byVerse([...rows.values()]) };
    }),
  );

  // places: a group per place, a row per verse where the Quran names it (finished verses only)
  {
    const ready = new Set(verses.map((c) => c.key));
    add(
      'place',
      (input.places ?? []).map((pl) => ({
        title: pl.name,
        card: pl.id,
        rows: byVerse(pl.named.filter((n) => ready.has(n.key)).map((n) => ({ key: n.key, words: n.words, label: words(quran, n.key, n.words) }))),
      })),
    );
  }
  return lists;
}

/**
 * al-Samarra'i's similar-wording points (spec §4.7): eloquence points citing a samarrai-* segment whose heading or
 * sentences quote another verse. One entry per verse pair a point compares, at the verse whose point it is.
 */
export function similarPairs(verses: VerseContent[]): { key: string; point: string; pair: string; p: Point }[] {
  const out: { key: string; point: string; pair: string; p: Point }[] = [];
  for (const c of verses.filter((x) => x.status === 'ready').toSorted((x, y) => order(x.key) - order(y.key)))
    for (const x of placed(c)) {
      if (!x.id.startsWith('e') || !allSentences(x.p).some((s) => s.cites.some((ct) => ct.seg.startsWith('samarrai-')))) continue;
      const others = new Set([x.p.q, ...allSentences(x.p).map((s) => s.text)].flatMap((t) => tokens(t).map((k) => k.key)).filter((k) => k !== c.key));
      for (const pair of [...others].toSorted((a, b) => order(a) - order(b))) out.push({ key: c.key, point: x.id, pair, p: x.p });
    }
  return out;
}

/**
 * The reverse items (spec §4.7, C9): for each finished verse another verse's similar-wording point compares it with,
 * that point, unless the verse already has its own point on the pair. Keyed by the compared verse.
 */
export function similarBack(verses: VerseContent[]): Map<string, { from: string; point: string }[]> {
  const pairs = similarPairs(verses);
  const ready = new Set(verses.filter((c) => c.status === 'ready').map((c) => c.key));
  const own = new Set(pairs.map((x) => `${x.key}>${x.pair}`));
  const out = new Map<string, { from: string; point: string }[]>();
  for (const x of pairs)
    if (ready.has(x.pair) && !own.has(`${x.pair}>${x.key}`)) out.set(x.pair, [...(out.get(x.pair) ?? []), { from: x.key, point: x.point }]);
  return out;
}

/** A verse's place in one group of a list: «٣ من ١٥», and the verses before and after it there. */
export type ListPlace = { id: ListId; group: number; i: number; n: number; prev?: string; next?: string };
/** The same, as the verse page reads it: with the list's name and the group's title, and a card's group its card
 *  (and a story's its verses), so the page names them without loading the list. */
export type VersePlace = ListPlace & Pick<ListGroup, 'title' | 'card' | 'range'> & { name: string };
/** What the verse page shows of the lists (fihris/verse-lists/…): the lists the verse is in; and the similar-wording
 *  points of other verses that compare it with them, where it has no point of its own on the pair (spec §4.7, C9). */
export type VerseLists = { lists: VersePlace[]; back?: { from: string; point: string }[] };
/** A list's entry in fihris/lists.json: its name, its rows and its distinct verses. */
export type ListCount = { id: ListId; name: string; rows: number; verses: number };

/**
 * The lists as the files the app fetches, by path under /content/ (the small-file pattern of fihris.ts):
 * - fihris/lists.json: each list's id, name and counts;
 * - fihris/list/{id}.json: one list;
 * - fihris/verse-lists/{surah}-{verse}.json: for each finished verse, its VerseLists: the lists it is in, each with
 *   its place in the group (`i` from 1, of `n` verses) and the verse before and after it, so the verse page shows
 *   «٣ من ١٥» and its neighbours without loading the list (a verse in a similar-wording pair is in that list at both
 *   ends); then the reverse similar-wording items (similarBack). Kept apart from fihris/verse/, which the index's
 *   page reads as a list of headings.
 */
export function listFiles(lists: List[], verses: VerseContent[]): Map<string, ListCount[] | List | VerseLists> {
  const files = new Map<string, ListCount[] | List | VerseLists>();
  const ready = new Set(verses.filter((c) => c.status === 'ready').map((c) => c.key));
  const places = new Map<string, VersePlace[]>([...ready].map((k) => [k, []]));
  const counts: ListCount[] = [];
  for (const list of lists) {
    files.set(`fihris/list/${list.id}.json`, list);
    const all = new Set<string>();
    list.groups.forEach((g, gi) => {
      const keys = [...new Set(g.rows.flatMap((r) => [r.key, ...(r.pair ? [r.pair] : [])]).filter((k) => ready.has(k)))].toSorted((x, y) => order(x) - order(y));
      keys.forEach((k, i) => {
        all.add(k);
        places.get(k)!.push({
          id: list.id,
          group: gi,
          i: i + 1,
          n: keys.length,
          ...(i > 0 ? { prev: keys[i - 1] } : {}),
          ...(i < keys.length - 1 ? { next: keys[i + 1] } : {}),
          name: list.name,
          ...(g.title ? { title: g.title } : {}),
          ...(g.card ? { card: g.card } : {}),
          ...(g.range ? { range: g.range } : {}),
        });
      });
    });
    counts.push({ id: list.id, name: list.name, rows: list.groups.reduce((n, g) => n + g.rows.length, 0), verses: all.size });
  }
  files.set('fihris/lists.json', counts);
  const back = similarBack(verses);
  for (const [k, list] of places) {
    const items = back.get(k);
    files.set(`fihris/verse-lists/${k.replace(':', '-')}.json`, { lists: list, ...(items ? { back: items } : {}) });
  }
  return files;
}
