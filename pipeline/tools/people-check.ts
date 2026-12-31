// Person cards (D75): every person the content names has a card in content/people.json, and no two cards share an alias.
// Lists each name in the content with no card, and each alias two cards share. Prints nothing when all is well.
//
// Names come from `holders` and `preferredBy`, and from the app's text (`text`, `q`, `label`) in content/verses and
// content/surahs. In text, a card's alias is found longest first, with a clitic before it (و ف ب ك ل, «لل» for «ال»),
// «أبو/أبي/أبا» as one word and «بن/ابن» as one. A name no card covers is found by its shape:
//   - «ابن/أبو/أبي/أبا/بنت X», «X بن Y», and a word before «رضي الله عنه/عنها/عنهما» or «عليه/عليها السلام»;
//     a nisba after the name goes with it («قيس بن صرمة الأنصاري»);
//   - one word after a reporting verb («قال X», «فسّره X»), after «عن» in a chain, or joined by «و» to a name just
//     found. Ordinary words land there too («قال بعضهم»), so such a word counts only when at least a third of its
//     uses in all the text are in these places, and NOT_NAMES is not. Never a word with a preposition on it
//     («فسّرها بالتأجيل»), nor a word with «ال» after «عن» or a reporting noun unless it is a nisba («سأل ابن عباس عن
//     الرؤيا», «حديث الإفك»; «عن الزهري» counts). «ابن أربعين»: an age.
// A card's alias that the text carries on («حمزة» in «حمزة بن عمرو الأسلمي», «عبد الله» in «عبد الله بن جعفر») is that
// card only when the card knows the longer name (in its name, full name or aliases); else it is a name with no card.
// A bare alias of one name word («الحكم», «علي», «عبد الله», «هاجر», «مالك») is often an ordinary word («الحكم»: the
// ruling, «تب عليّ», «مَن عبدَ الله», «هاجرَ إليها», «مالك يوم الدين») or another man's name. In the text it is that card
// only where a name stands:
//   - after a reporting word («قال», «رواه», «قول»…; also «رواه عنهم X»), «عن» or «الإمام»;
//   - in a list of names: joined by «و» to a name just before it (a comma, an honorific or «في رواية» between is
//     fine), or followed by «و» and a name;
//   - before an honorific («علي رضي الله عنه») or a verb of saying («أن الزجاج قال»);
//   - where a name or a word may stand: after a bare verb whose object may come first («إذا ذكر الحكم», «ذهب مجاهد»),
//     a verb with its object on it («ووصفه قتادة»), a noun before its owner («مذهب مالك»), «عند» («عند الحاكم»: the
//     judge), and an alias with «ال» after «عن» or a reporting noun («نهى عن الحكم بغير ما أنزل الله»). Here only when
//     the alias is mostly a name: at least a third of its bare uses in all the text stand in the places above.
// Elsewhere it is read as words. Holders always count. Names that are names wherever they stand are exempt: the
// Quran's own figures (kind "quran": «إبراهيم», «بني إسرائيل»), a nisba («الطبري», «السدي») and a lone kunya word
// («أبيّ», which matchAt already allows only where no name follows).
//
// Usage: node pipeline/tools/people-check.ts [--raw out.json] [--people file.json]
//   --raw: also write every name found, as written, with its count, verses and card.
//   --people: check these cards instead of content/people.json.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { Person } from '../../src/lib/content/schema.ts';
import { contentDir } from '../lib/paths.ts';
import { withoutNameMarks } from '../../src/lib/content/tokens.ts';

/** A person card, as content/people.json holds it (the app's schema). */
export type Card = Person;
type Field = 'holders' | 'preferredBy' | 'text';
type Found = { form: string; where: string; field: Field; card?: string };

/**
 * Harakat, Quranic marks and tatweel off, and the alef of an accusative «ًا» before an honorific; hamza on a word's first alef folded (after a clitic and «ال» too), not
 * inside a word: «اليأس» is not «إلياس». ى, ة, ؤ, ئ kept («على» is not «علي»).
 */
const fold = (s: string) =>
  s
    .replace(/(?:[\u064b\u0651]+\u0627|\u0627\u064b)(?= (?:رضي|عليه|عليها|عليهما|رحمه) )/g, '') // accusative before an honorific: «أن بلالًا رضي الله عنه» is «بلال»
    .replace(/[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]/g, '')
    .replace(/(^|[^\u0621-\u064a])((?:[وفبكل]|وب|ول|فب|فل|وك)?(?:ال|لل)?)[\u0622\u0623\u0625\u0671]/g, '$1$2ا')
    .replace(/ﷺ|صلى الله عليه وسلم/g, ' ');
/** Words, and «|» where a clause breaks (punctuation, a Quran token): no name runs across it. */
const words = (s: string) =>
  fold(s.replace(/⟦\d[^⟧]*⟧/g, ' | '))
    .replace(/[.:،؛؟!«»"()[\]{}\u2013\u2014-]+/g, ' | ')
    .replace(/[^\u0621-\u064a| ]+/g, ' ')
    .split(' ')
    .filter(Boolean);
/** A title before a name: «الإمام أحمد» is «أحمد». */
const TITLE = /^(?:الامام|شيخ الاسلام) /;
const HONORIFIC = / (?:رضي الله عنهما|رضي الله عنهم|رضي الله عنها|رضي الله عنه|عليهما السلام|عليها السلام|عليه السلام|رحمه الله)$/;
/**
 * One spelling for the forms a name word takes: «أبي/أبا» before a name → «ابو», «ابن» after the first word → «بن».
 * «أبيّ» alone is a name (أبيّ بن كعب).
 */
const canon = (w: string, k: number, all: string[]) => ((w === 'ابي' || w === 'ابا') && k < all.length - 1 ? 'ابو' : k > 0 && w === 'ابن' ? 'بن' : w);
/** A name's identity: folded, honorific off, kunya and «بن» in one spelling. */
export const nameKey = (s: string) =>
  words(fold(s).trim().replace(HONORIFIC, '').replace(TITLE, ''))
    .filter((w) => w !== '|')
    .map(canon)
    .join(' ');

/** A token spelling `w`, with a clitic before it. */
function bare(t: string, w: string): boolean {
  if (t === w) return true;
  for (const c of ['و', 'ف', 'ب', 'ك', 'ل', 'وب', 'ول', 'فب', 'فل', 'وك']) if (t === c + w) return true;
  return w.startsWith('ال') && /^[وف]?لل/.test(t) && t.replace(/^[وف]?لل/, 'ال') === w;
}
const KUNYA_FORMS = ['ابو', 'ابي', 'ابا'];
const firstIs = (t: string, w: string) => (w === 'ابو' ? KUNYA_FORMS.some((x) => bare(t, x)) : bare(t, w));
const restIs = (t: string, w: string) => (w === 'ابو' ? KUNYA_FORMS.includes(t) : w === 'بن' ? t === 'بن' || t === 'ابن' : t === w);

/** What the name shapes catch that is not a person: groups, «ابن آدم» (any human), ordinary words (name keys). */
const NOT_NAMES = new Set<string>(
  [
    // «ابن/أبو» that names no one
    'ابن ادم',
    'ابن اخيه',
    'ابن اخي',
    'ابن الله',
    'ابن الكريم',
    'ابن الشجاع',
    'ابن العالم',
    'ابن السبيل',
    'ابن الماء',
    'ابو البشر',
    'ابو الناس',
    'ابو الجن',
    'ابو الانس',
    'ابو العرب',
    'ابو الاسرائيليين',
    'ابو ابراهيم',
    'ابو يعقوب',
    // groups and words for people in general
    'اخرون',
    'الاخرون',
    'اخرين',
    'جمهور',
    'الاسباط',
    'الاسرائيليين',
    'المؤمنين',
    'اناس',
    'الطائفة',
    'الكوفيين',
    'الخوارج',
    'المعطلة',
    'الاعاجم',
    'السحرة',
    'الناصحين',
    'الراوي',
    'العربي',
    'امير',
    'شيخ',
    'للحجاج',
    'الامام',
    // ordinary words after a reporting word or «و»
    'اكتفاء',
    'تقدم', // «أوحى الله إلى إبراهيم وتقدّم إليه بوحيه» (2:125)
    'قريبا',
    'باجماع',
    'ليلا',
    'مرفوع',
    'غريب',
    'جديد',
    'ضعيفة',
    'قديم',
    'نصح',
    'لبطل',
    'بالنصارى',
    'اخوة',
    'زادت',
    'بالمشركين',
    'فيحتمل',
    'جهان',
    'خشنة',
    'اللذة',
    'بالحمامة',
    'خارجا',
    'افضال',
    'اسكان',
    'الحية',
    'سوس',
    'تائبا',
    'فلق',
    'فسد',
    'ظلا',
    'تذكرة',
    'ذوو',
    'الطيور',
    'الجريح',
    'فليرج',
    'السراب',
    'تأويلا',
    'بالتأخير',
    'اشاروا',
    'ناسخا',
    'بالخصوص',
    'موصوفا',
    'الزور',
    'بوجهين',
    'حفظ',
    'توطئة',
    'مشهورا',
    'باقيا',
    'صاحبا',
    'تقلب',
    'برحمة',
    'ارواح',
    'ويقبح',
    'لذهب',
    'المستعيذ',
    'رواة',
    'جماعات',
    'كبار',
    'تمهيدا',
    'ضعيف',
    'العنبر',
    'الباغي',
    'يرويه',
    'باقي',
    'مشهورة',
    'تنشيط',
    'فاطعم',
    'بالا',
    'بوجوب',
    'حسابا',
    'ابن ابنته',
    'ابن ابنه',
    'ابن اخته',
    'ابن اختها',
    'ابن له',
    'الصحابي',
    'التابعي',
    'لاختص',
    'لاتفاق',
    'الشطرنج',
    'الجمهور',
    'الائمة الاربعة',
    'راويه',
    'امرئ',
    'لامرأة',
    'الاحمر',
    'ابن العم',
    'الخلفاء الراشدون',
    'ابو البنت',
    'بنت موكلي',
    'بنت فلان',
    'شاذ',
    'التشريع',
    'للام',
    'برفع',
    'يطرد',
    'ويحس',
    'ابا عنوانه',
    'مؤمني',
    'ليحث',
    'كبراء',
    'رضاض',
    'ابن اسحاق بن ابراهيم',
    'لمن',
    'الجهمية',
    'بالبائع',
    'وردا',
    'للملك',
    'باقوال',
    'حلاوة',
    'شاكا',
    'جميل',
    'المنام',
    'تواضعا',
    'بالاصابة',
    'بانك',
    'بخشية',
    'فيجترئوا',
    'ويلمس',
    'عمد',
    'المذهب',
    'عاجلا',
    'الاعرابي',
    'منقول',
    'مروي',
    // «قال بنحو قوله»
    'بنحو',
    'بمثل',
    'بمعنى',
    'مقطعة',
    'لتذهب',
    // «الرؤيا»: the dream; «لو كان لابن آدم واديان» (two valleys)
    'الرؤيا',
    'اديان',
    // «بنت قريش الكعبة» (built); «أبو بني إسرائيل» (Jacob); «أبًا» as a word: «جعل الجد أبًا يحجب الإخوة»
    'بنت قريش',
    'ابو بني',
    'ابا يحجب',
    'ابا ليعقوب',
    'ابا حقيقة',
    // alone, mostly a word: «عبادة» (worship), «سهل» (easy); the men are «عبادة بن الصامت», «سهل بن سعد»
    'عبادة',
    'سهل',
    // what others claimed, not a name
    'عيسى ابن الله',
    'عزير ابن الله',
    'المسيح ابن الله',
    // schools of law
    'الحنابلة',
    'الشافعية',
    'الحنفية',
    'المالكية',
    'الظاهرية',
  ].map((w) => nameKey(w)),
);
/** A holder's qualifier, not part of the name («مالك في رواية»). */
const QUALIFIER = / في (?:رواية|الرواية الأخرى|قول)(?: .*)?$/;
/** The key a holder (or a preferredBy name) links to a card by: its name, qualifier off. */
export const holderNameKey = (h: string) => nameKey(h.replace(QUALIFIER, ''));
/** Card ids by name key: every card's name and aliases. Two cards can share an alias (reported as shared). */
export function cardsByKey(cards: Card[]): Map<string, string[]> {
  const byKey = new Map<string, string[]>();
  for (const c of cards) for (const a of new Set([c.name, ...c.aliases].map(nameKey))) if (a) byKey.set(a, [...(byKey.get(a) ?? []), c.id]);
  return byKey;
}
/**
 * Words whose next word is the speaker (folded, without «و/ف»): «قال», «يرى», a verb that carries its object
 * («فسّره», «رجّحه»: what comes next is who did it), and «قول/رأي/رواية/حديث/تفسير». A bare transitive verb
 * («ذكر», «فسّر») is not here: its object often comes first.
 */
const REPORTING = new Set(
  (
    'قال قالت قالوا قاله قالها قالته قالاه يرى زاد احتج استدل استشهد اجاب انكر ' +
    'ذكره ذكرها ذكرهما رواه رواها فسره فسرها فسرهم فسرهما رجحه رجحها اختاره اختارها حكاه حكاها نقله نقلها عده عدها عدهم ' +
    'جعله جعلها حمله حملها اورده اوردها اخرجه صححه ضعفه استحسنه تعقبه رده قواه ' +
    'قول كقول بقول لقول رأي رواية برواية حديث بحديث لحديث تفسير بتفسير لتفسير'
  )
    .split(' ')
    .map(fold),
);
/** Words after which «عن X» names a source («رُوي عن مجاهد»). */
const CHAIN_BEFORE = new Set('روي يروى نحوه مثله كذا جاء صح ثبت رواية حديث'.split(' ').map(fold));
const deClitic = (t: string) => t.replace(/^[وف]/, '');
/** A reporting word, with or without «و/ف» before it («فسّره» keeps its own «ف»). */
const reporting = (t: string) => REPORTING.has(t) || REPORTING.has(deClitic(t));
/** Besides a reporting word, words after which a bare alias is a name: «عن علي», «الإمام أحمد». */
const NAME_BEFORE = new Set(['عن', 'الامام']);
/**
 * Words after which a bare alias may be a name or an ordinary word: a bare verb whose object may come first («إذا ذكر
 * الحكم», «ذهب مجاهد إلى»), a noun before its owner («مذهب مالك», «صحيح مسلم»), «عند» («عند مالك», «عند الحاكم»:
 * the judge). A name there only if the alias is mostly a name.
 */
const MAYBE_BEFORE = new Set(
  'ذكر روى فسر رجح اختار نقل حكى سأل سئل كان ذهب رأى قرأ جعل وصف علل مثل شبه خالف وافق نفى قيد حلف عد تلا رتب صدق صحيح مسند مذهب اصحاب خبر قصة قراءة عند'
    .split(' ')
    .map(fold),
);
/** The reporting words that are nouns («قول الحسن», «حديث الرؤيا»): what follows may be a thing, not its owner. */
const REPORTING_NOUN = new Set('قول كقول بقول لقول رأي رواية برواية حديث بحديث لحديث تفسير بتفسير لتفسير'.split(' ').map(fold));
/** A verb of saying after a name («أن الزجاج قال», «أن قتادة أراد»). */
const SAYS_AFTER = new Set('قال قالت يقول تقول اراد يريد يرى'.split(' ').map(fold));
/** A preposition with a pronoun, between a verb and its subject («فسّر بها مجاهد», «مثّل له عكرمة»). */
const PREP_PRONOUN = new Set('له لها لهم به بها بهم منه منها عنه عنها عنهم عليه عليها فيه فيها'.split(' '));
const LIST_GAP = new Set(['|', 'رضي', 'الله', 'عنه', 'عنها', 'عنهما', 'عنهم', 'عليه', 'عليها', 'عليهما', 'السلام', 'رحمه', 'في', 'رواية']);
const PRONOUN_END = /(?:ه|ها|هم|هما|هن|كم|نا)$/;
const KUNYA = new Set(['ابن', 'ابو', 'ابي', 'ابا', 'بنت']);
const NUMBER = new Set('عشر عشرة عشرين ثلاث ثلاثين اربع اربعين خمس خمسين ست ستين سبع سبعين ثمان ثمانين تسع تسعين مائة مئة سنة سنتين'.split(' '));
const HON_START = new Set(['رضي', 'عليه', 'عليها', 'عليهما']);
const SURAH = new Set(['سورة', 'سورتي', 'سورتا', 'بسورة', 'لسورة', 'كسورة']);
/** Words after which a lone kunya word is the name itself («كان أبيّ يقول»). */
const LONE_AFTER = new Set(['يقول', 'قال', 'يرى']);
/** A nisba after a name («الأنصاري», «الأسلمي»; «الأنصارية» only after a woman's name); folded. */
const NOT_NISBA = new Set(['الذي', 'التي', 'النبي', 'الثاني', 'الباقي', 'الاتي', 'الماضي', 'الاثنتي', 'الصحابي', 'التابعي', 'الشرعي', 'الجزائي', 'الالهي']);
const isNisba = (w: string | undefined, woman = false) =>
  !!w && (woman ? /^ال[\u0621-\u064a]{2,}ية$/ : /^ال[\u0621-\u064a]{2,}ي$/).test(w) && !NOT_NISBA.has(w);
const nisba = (w: string | undefined, name: string[]) => isNisba(w) || (name.includes('بنت') && isNisba(w, true));
/** How many words one name word takes at `i`: two for «عبد الله», «أبي حاتم», one otherwise. */
const word = (t: string[], i: number) => (t[i + 1] !== undefined && /^(?:[وفبلك]?عبد|ابي|ابو|ابا)$/.test(t[i]!) ? 2 : 1);

const num = (a: string, b: string) => parseInt(a) - parseInt(b);
const count = (m: Map<string, number>, k: string) => m.set(k, (m.get(k) ?? 0) + 1);
/** the JSON files of a folder, in number order */
const json = (names: string[]) => names.filter((x) => x.endsWith('.json')).toSorted(num);

async function contentFiles(): Promise<{ file: string; where: string }[]> {
  const surahs = (await readdir(path.join(contentDir, 'verses'))).toSorted(num);
  const verses = await Promise.all(
    surahs.map(async (s) =>
      json(await readdir(path.join(contentDir, 'verses', s))).map((f) => ({
        file: path.join(contentDir, 'verses', s, f),
        where: `${s}:${f.replace('.json', '')}`,
      })),
    ),
  );
  const intros = json(await readdir(path.join(contentDir, 'surahs'))).map((f) => ({
    file: path.join(contentDir, 'surahs', f),
    where: `${f.replace('.json', '')}:intro`,
  }));
  return [...verses.flat(), ...intros];
}

/** One content file: where it is («2:255», «1:intro») and its parsed JSON. */
export type Doc = { where: string; data: unknown };

export async function checkPeople(cards: Card[]) {
  const files = await contentFiles();
  const docs = await Promise.all(files.map(async (f) => ({ where: f.where, data: withoutNameMarks(JSON.parse(await readFile(f.file, 'utf8')) as unknown) })));
  const glossary = await readFile(path.join(contentDir, 'glossary.json'), 'utf8').then(
    (x) => JSON.parse(x) as { holders?: string[] }[],
    () => [],
  );
  return findPeople(cards, docs, new Set(glossary.flatMap((t) => t.holders ?? [])));
}

/** `groups`: the holder forms a glossary entry opens («الأئمة الأربعة»: content/glossary.json `holders`, D92), which
 *  name a group, not one person, so they need no person's card. */
export function findPeople(cards: Card[], docs: Doc[], groups: ReadonlySet<string> = new Set()) {
  const kindOf = new Map(cards.map((c) => [c.id, c.kind]));
  const byKey = cardsByKey(cards);
  const shared = new Map([...byKey].filter(([, ids]) => ids.length > 1));
  /** every name a card knows, to tell «حمزة» the reader from «حمزة بن عمرو» */
  const knows = new Map(cards.map((c) => [c.id, [c.name, c.full, ...c.aliases].map((n) => ` ${nameKey(n)} `)]));
  const cardKnows = (id: string, key: string) => knows.get(id)!.some((n) => n.includes(` ${key} `));
  /** aliases by first word, longest first */
  const index = new Map<string, { w: string[]; id: string }[]>();
  for (const [k, ids] of byKey) {
    const w = k.split(' ');
    index.set(w[0]!, [...(index.get(w[0]!) ?? []), { w, id: ids[0]! }]);
  }
  for (const [k, l] of index)
    index.set(
      k,
      l.toSorted((a, b) => b.w.length - a.w.length),
    );
  const firsts = [...index.keys()];
  /** the longest alias at `i`; a lone kunya word («أبيّ») only where no name goes on after it */
  const matchAt = (t: string[], i: number) => {
    let best: { len: number; id: string; w: string[] } | null = null;
    for (const f of firsts)
      if (firstIs(t[i]!, f))
        for (const a of index.get(f)!)
          if (a.w.length > (best?.len ?? 0) && a.w.every((w, k) => k === 0 || (t[i + k] !== undefined && restIs(t[i + k]!, w)))) {
            const lone = a.w.length === 1 && KUNYA.has(a.w[0]!);
            if (!lone || t[i + 1] === undefined || t[i + 1] === '|' || HON_START.has(t[i + 1]!) || LONE_AFTER.has(t[i + 1]!))
              best = { len: a.w.length, id: a.id, w: a.w };
          }
    return best;
  };

  const found: Found[] = [];
  /** one-word names by shape, waiting for the word counts */
  const loose: { form: string; where: string }[] = [];
  const uses = new Map<string, number>();
  const named = new Map<string, number>();
  /** bare aliases that may be names, waiting for the alias's counts: its bare uses, and those where a name stands */
  const maybeAliases: (Found & { alias: string })[] = [];
  const aliasUses = new Map<string, number>();
  const aliasNamed = new Map<string, number>();

  const scanText = (text: string, where: string) => {
    const t = words(text);
    for (const w of t) uses.set(w, (uses.get(w) ?? 0) + 1);
    let lastEnd = -1;
    /** a name ended just before `i`, with only a comma or an honorific between */
    const afterName = (i: number) => lastEnd >= 0 && lastEnd <= i && t.slice(lastEnd, i).every((x) => LIST_GAP.has(x));
    /**
     * Where a bare alias of one name word stands (see the head of this file): «name», «maybe» (a name only if the alias
     * is mostly a name), «word» (read it as words), or «always» (a name wherever it stands).
     */
    const place = (i: number, len: number, m: { id: string; w: string[] }) => {
      const bareAlias = len === 1 || (len === 2 && /^(?:[وفبكل]|وب|ول|فب|فل|وك)?عبد$/.test(t[i]!));
      if (!bareAlias || kindOf.get(m.id) === 'quran' || (m.w.length === 1 && (isNisba(m.w[0]) || KUNYA.has(m.w[0]!)))) return 'always';
      const prev = t[i - 1] ?? '';
      const prev2 = t[i - 2] ?? '';
      const next = t[i + len] ?? '';
      const honorific = (HON_START.has(next) || next === 'رحمه') && /^(?:الله|السلام)$/.test(t[i + len + 1] ?? '');
      const listBefore = /^و./.test(t[i]!) && afterName(i);
      const listAfter = /^و./.test(next) && (!!matchAt(t, i + len) || KUNYA.has(next.slice(1)));
      const maybe = (w: string) => MAYBE_BEFORE.has(w) || MAYBE_BEFORE.has(deClitic(w));
      if (honorific || listBefore || listAfter || SAYS_AFTER.has(next)) return 'name';
      // «عن الحكم», «تفسير الحسن»: after «عن» or a noun, an alias with «ال» may be a thing («نهى عن الحكم بغير…»)
      if (m.w[0]!.startsWith('ال') && (deClitic(prev) === 'عن' || REPORTING_NOUN.has(prev) || REPORTING_NOUN.has(deClitic(prev)))) return 'maybe';
      if (reporting(prev) || NAME_BEFORE.has(deClitic(prev)) || (PREP_PRONOUN.has(prev) && reporting(prev2))) return 'name';
      // a verb with its object on it («ووصفه قتادة», «قرأها مجاهد»), or a verb, a preposition, then the subject
      const verbObject = !PREP_PRONOUN.has(prev) && maybe(prev.replace(/(?:ه|ها|هم|هما)$/, '')) && PRONOUN_END.test(prev);
      return maybe(prev) || verbObject || (PREP_PRONOUN.has(prev) && maybe(prev2)) ? 'maybe' : 'word';
    };
    const take = (written: string, i: number, len: number) => {
      if (written.includes('|')) return false;
      const form = written.replace(/^[وفبلك](?=(?:ابن|ابو|ابي|ابا|بنت) )/, '').replace(/^(?:[وفبكل]|وب|ول)?(?:ال|لل)(?=[^ ]+ )/, 'ال');
      if (NOT_NAMES.has(nameKey(form))) return false;
      // «ابن أربعين سنة»: an age, not a name
      if (/^(?:ابن|بنت) /.test(form) && NUMBER.has(form.split(' ')[1]!)) return false;
      found.push({ form, where, field: 'text' });
      lastEnd = i + len;
      return true;
    };
    for (let i = 0; i < t.length;) {
      // a surah's name is not a person: «سورة يونس», «سورة «آل عمران»», «سورتي يونس وهود»
      const before = deClitic(t[i - 1] ?? '');
      if (SURAH.has(before)) {
        let j = t[i] === '|' ? i + 1 : i;
        j += t[j] === 'ال' ? 2 : 1;
        if (before.startsWith('سورت') && /^و./.test(t[j] ?? '')) j += 1;
        i = j;
        continue;
      }
      const m = matchAt(t, i);
      if (m) {
        // the name goes on («بن عمرو», «الأسلمي»): still this card only if the card knows the longer name
        let len = m.len;
        let key = m.w.join(' ');
        for (;;) {
          const next = t[i + len];
          const more = next === 'بن' || next === 'ابن' ? 1 + word(t, i + len + 1) : nisba(next, t.slice(i, i + len)) ? 1 : 0;
          if (!more || t.slice(i + len, i + len + more).includes('|')) break;
          const longer = `${key} ${t
            .slice(i + len, i + len + more)
            .map((x) => (x === 'ابن' ? 'بن' : canon(x, 1, [x, ''])))
            .join(' ')}`;
          // a title the card is known by, then its name: «شيخ الإسلام ابن تيمية»
          if (!cardKnows(m.id, longer) && !cardKnows(m.id, nameKey(t.slice(i, i + len + more).join(' ')))) {
            let end = i + len + more;
            while (t[end] === 'بن' || nisba(t[end], t.slice(i, end))) end += t[end] === 'بن' ? 1 + word(t, end + 1) : 1;
            // as written, without the clitic the alias was found under («وجابر بن زيد» is «جابر بن زيد»)
            const head = m.w[0] === 'ابو' || m.w[0] === 'ابن' ? t[i]!.replace(/^(?:[وفبكل]|وب|ول|فب|فل|وك)(?=اب)/, '') : m.w[0]!;
            if (take([head, ...t.slice(i + 1, end)].join(' '), i, end - i)) {
              i = end;
              key = '';
            }
            break;
          }
          key = longer;
          len += more;
        }
        if (!key) continue;
        const at = place(i, len, m);
        const alias = m.w.join(' ');
        if (at !== 'always') count(aliasUses, alias);
        if (at === 'name') count(aliasNamed, alias);
        if (at !== 'word') {
          const f: Found = { form: t.slice(i, i + len).join(' '), where, field: 'text', card: m.id };
          if (at === 'maybe') maybeAliases.push({ ...f, alias });
          else found.push(f);
          lastEnd = i += len;
          continue;
        }
        // an ordinary word here («هذا الحكم»), not this card: read on as words
      }
      const tok = t[i]!;
      // a name with «ابن/أبو» or «بن», or before an honorific: a name by its shape alone
      const w = word(t, i);
      let len = 0;
      // «وابن», «فأبو»: a clitic, then the kunya word («شابًّا» is not one)
      if (KUNYA.has(tok) || (/^[وفبكل]/.test(tok) && KUNYA.has(tok.slice(1)))) len = 1 + word(t, i + 1);
      else if (t[i + w] === 'بن') {
        len = w + 1 + word(t, i + w + 1);
        if (t[i + len] === 'بن') len += 1 + word(t, i + len + 1);
      } else {
        // «X رضي الله عنه», «X الرومي رضي الله عنه»
        const n = nisba(t[i + w], t.slice(i, i + w)) ? w + 1 : w;
        if (HON_START.has(t[i + n] ?? '') && /^(?:الله|السلام)$/.test(t[i + n + 1] ?? '') && !/^(?:عنهم|عليهم)$/.test(t[i + n + 2] ?? '')) len = n;
      }
      if (len && nisba(t[i + len], t.slice(i, i + len))) len++;
      if (len && i + len <= t.length && take(t.slice(i, i + len).join(' '), i, len)) {
        i += len;
        continue;
      }
      // one word where a name stands: counted later, if the word is mostly used so
      const prev = t[i - 1] ?? '';
      const afterVerb = REPORTING.has(deClitic(prev)) || (prev === 'عن' && (CHAIN_BEFORE.has(deClitic(t[i - 2] ?? '')) || lastEnd === i - 1));
      const inList = lastEnd === i && /^و[^|]/.test(tok);
      if (w === 2 && (afterVerb || inList)) {
        // «عبد الله», «عبد الرزاق»: a name by its shape
        if (
          take(
            t
              .slice(i, i + 2)
              .join(' ')
              .replace(/^[وفبلك](?=عبد )/, ''),
            i,
            2,
          )
        ) {
          i += 2;
          continue;
        }
      } else if (afterVerb || inList) {
        const one = inList ? tok.slice(1) : tok;
        // a word with a preposition on it («وفسّرها بالتأجيل») is not the speaker; after «عن» or a noun («سأل ابن عباس عن
        // الرؤيا», «حديث الإفك») a word with «ال» is a thing, unless it is a nisba («عن الزهري»)
        const governed =
          /^(?:بال|كال|لل)/.test(one) ||
          (one.startsWith('ال') && !isNisba(one) && (prev === 'عن' || REPORTING_NOUN.has(prev) || REPORTING_NOUN.has(deClitic(prev))));
        // a word with a pronoun on it («وزوجه», «ذكره») is not a name; «سيبويه», «ابن ماجه» are
        if (!governed && (!PRONOUN_END.test(one) || /(?:ويه|ماجه)$/.test(one))) {
          named.set(one, (named.get(one) ?? 0) + 1);
          loose.push({ form: one, where });
        }
      }
      i++;
    }
  };

  for (const { where, data } of docs) {
    const walk = (o: unknown): void => {
      if (Array.isArray(o)) return o.forEach(walk);
      if (!o || typeof o !== 'object') return;
      for (const [k, v] of Object.entries(o)) {
        if ((k === 'holders' || k === 'preferredBy') && Array.isArray(v))
          for (const h of v as string[]) {
            const name = holderNameKey(h);
            if (!groups.has(h)) found.push({ form: h, where, field: k, card: byKey.get(name)?.[0] });
          }
        else if ((k === 'text' || k === 'q' || k === 'label') && typeof v === 'string') scanText(v, where);
        else walk(v);
      }
    };
    walk(data);
  }
  const used = (w: string) => ['', 'و', 'ف', 'ب', 'ل', 'ك'].reduce((n, c) => n + (uses.get(c + w) ?? 0), 0);
  for (const l of loose) if (!NOT_NAMES.has(nameKey(l.form)) && named.get(l.form)! * 3 >= used(l.form)) found.push({ ...l, field: 'text' });
  for (const { alias, ...f } of maybeAliases) if ((aliasNamed.get(alias) ?? 0) * 3 >= aliasUses.get(alias)!) found.push(f);

  const missing = new Map<string, Set<string>>();
  for (const f of found) if (!f.card) missing.set(f.form, (missing.get(f.form) ?? new Set()).add(f.where));
  return { missing, shared, found };
}

if (import.meta.main) {
  const args = process.argv.slice(2);
  const opt = (name: string) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
  const cards = JSON.parse(await readFile(opt('--people') ?? path.join(contentDir, 'people.json'), 'utf8')) as Card[];
  const { missing, shared, found } = await checkPeople(cards);
  for (const [form, where] of [...missing].toSorted((a, b) => b[1].size - a[1].size)) console.log(`no card: «${form}» (${[...where].join(' ')})`);
  for (const [alias, ids] of shared) console.log(`shared alias: «${alias}» (${ids.join(', ')})`);
  const rawOut = opt('--raw');
  if (rawOut) {
    const raw = new Map<string, { form: string; field: Field; count: number; verses: string[]; card?: string }>();
    for (const f of found) {
      const r = raw.get(`${f.field} ${f.form}`) ?? { form: f.form, field: f.field, count: 0, verses: [], card: f.card };
      r.count++;
      if (!r.verses.includes(f.where)) r.verses.push(f.where);
      raw.set(`${f.field} ${f.form}`, r);
    }
    await writeFile(
      rawOut,
      JSON.stringify(
        [...raw.values()].toSorted((a, b) => b.count - a.count),
        null,
        1,
      ) + '\n',
    );
  }
  if (missing.size || shared.size) process.exitCode = 1;
}
