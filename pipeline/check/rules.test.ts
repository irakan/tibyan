// The gate's content rules (rules.ts): for each, a case that must pass and one that must fail.
// Fixtures are short, real-shaped excerpts (vocalised Ibn Kathir, bare al-Tabari) from the red-team's sites.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  checkRules,
  LAYER_ERRORS,
  levelOf,
  excludedAt,
  excludedName,
  attributeTawil,
  bookLogic,
  firstPersonPlural,
  shortBookName,
  vagueLabel,
  viewCount,
  reportedToRefute,
  unbackedJudgments,
  unnamedDevices,
  quotedSpans,
  quotesVerbatim,
  secondPerson,
  uncollectedReport,
  wordCount,
  type RulesContent,
  type RulesContext,
  type RuleId,
  type Term,
  namesByText,
  bookAuthors,
} from './rules.ts';
import type { Card } from '../tools/people-check.ts';
import { qfold } from '../../src/lib/content/lists.ts';
import { withoutNameMarks } from '../../src/lib/content/tokens.ts';

type Sentence = { text: string; cites: { seg: string; quote: string }[] };
const ctx = (segs: Record<string, string>, full: Record<string, string[]> = {}): RulesContext => ({
  segText: (id) => segs[id] ?? null,
  fullText: (id) => full[id] ?? null,
});
/** The person cards and the glossary as the gate reads them: who a holder is, and which groups the glossary defines (D92). */
const PEOPLE = JSON.parse(readFileSync(new URL('../../content/people.json', import.meta.url), 'utf8')) as Card[];
const GLOSSARY = JSON.parse(readFileSync(new URL('../../content/glossary.json', import.meta.url), 'utf8')) as Term[];
/** A context with the cards and the glossary, for the rules that ask who a holder or a marked name is. */
const withCards = (segs: Record<string, string>, full: Record<string, string[]> = {}): RulesContext => ({
  ...ctx(segs, full),
  people: PEOPLE,
  glossary: GLOSSARY,
});
const sen = (text: string, seg: string, quote: string): Sentence => ({ text, cites: [{ seg, quote }] });
const one = (s: Sentence): RulesContent => ({ points: [{ q: 'ما معنى الآية؟', sentences: [s] }] });
/** As the gate runs the rules (verse.ts): the name marks read into `names`, then taken out of the content. */
const run = async (c: RulesContent, x: RulesContext = ctx({})) => checkRules(withoutNameMarks(c), { names: namesByText(c), ...x });
const hits = async (rule: RuleId, c: RulesContent, x?: RulesContext) => (await run(c, x)).filter((i) => i.rule === rule);

describe('excluded-author (class A)', () => {
  const IK = 'ibn-kathir:2:87';
  it('fails a cite that starts right after «وحكى القرطبي»', async () => {
    const seg = 'وَقَالَ السُّدِّيُّ: الْقُدُسُ: الْبَرَكَةُ. [وَحَكَى الْقُرْطُبِيُّ عَنْ مُجَاهِدٍ وَالْحَسَنِ الْبَصْرِيِّ أَنَّهُمَا قَالَا الْقُدُسُ: هُوَ اللَّهُ تَعَالَى]';
    const quote = 'عَنْ مُجَاهِدٍ وَالْحَسَنِ الْبَصْرِيِّ أَنَّهُمَا قَالَا الْقُدُسُ: هُوَ اللَّهُ تَعَالَى';
    const h = await hits('excluded-author', one(sen('وذكر ابن كثير عن مجاهد والحسن أنهما قالا: القدس هو الله.', IK, quote)), ctx({ [IK]: seg }));
    expect(h).toHaveLength(1);
    expect(h[0]!.where).toBe('points[0].sentences[0].cites[0]');
    expect(h[0]!.text).toContain('وحكي القرطبي');
  });

  it('passes a cite whose speaker is named after the excluded author’s bracket closed', async () => {
    const seg = '[وَنَقَلَهُ الْقُرْطُبِيُّ عَنْ عُبَيْدِ بْنِ عُمَيْرٍ]. وَقَالَ السُّدِّيُّ: الْقُدُسُ: الْبَرَكَةُ وَالطُّهْرُ وَالنَّمَاءُ';
    const quote = 'وَقَالَ السُّدِّيُّ: الْقُدُسُ: الْبَرَكَةُ وَالطُّهْرُ';
    expect(await hits('excluded-author', one(sen('وقال السدي: القدس البركة.', IK, quote)), ctx({ [IK]: seg }))).toHaveLength(0);
  });

  it('fails a view closed by «حكاه القرطبي» after the quote, and passes when another claim stands between', () => {
    expect(excludedAt('وَقِيلَ: الْمُرَادُ بِهَا حِجَارَةُ الْأَصْنَامِ وَالْأَنْدَادِ، حَكَاهُ الْقُرْطُبِيُّ', 'الْمُرَادُ بِهَا حِجَارَةُ الْأَصْنَامِ', 's', 'ibn-kathir')).toContain('حكاه القرطبي');
    const text = 'كَأَنَّ إِبْرَاهِيمَ وَصَّى بَنِيهِ وَابْنَ ابْنِهِ يَعْقُوبَ، وَقَدِ ادَّعَى الْقُشَيْرِيُّ، فِيمَا حَكَاهُ الْقُرْطُبِيُّ عَنْهُ أَنَّ يَعْقُوبَ وُلِدَ بَعْدَ ذَلِكَ';
    expect(excludedAt(text, 'كَأَنَّ إِبْرَاهِيمَ وَصَّى بَنِيهِ وَابْنَ ابْنِهِ', 's', 'ibn-kathir')).toBeNull();
  });

  it('looks across al-Yasir’s «…» into the full Ibn Kathir text (2:66)', async () => {
    const seg = 'وَحَكَى\n…\nأَنَّهُ جَعَلَهَا تَعَالَى عُقُوبَةً لِجَمِيعِ مَا ارْتَكَبُوهُ، قَالَ: وَهَذَا قَوْلُ الْحَسَنِ';
    const full = 'وَحَكَى فَخْرُ الدِّينِ ثَلَاثَةَ أَقْوَالٍ. الثَّانِي: مَنْ بِحَضْرَتِهَا. وَالثَّالِثُ: أَنَّهُ جَعَلَهَا تَعَالَى عُقُوبَةً لِجَمِيعِ مَا ارْتَكَبُوهُ، قَالَ: وَهَذَا قَوْلُ الْحَسَنِ';
    const c = one(sen('وذكر ابن كثير قولًا وأنه قول الحسن.', 'ibn-kathir:2:65', 'أَنَّهُ جَعَلَهَا تَعَالَى عُقُوبَةً لِجَمِيعِ مَا ارْتَكَبُوهُ، قَالَ: وَهَذَا قَوْلُ الْحَسَنِ'));
    expect(await hits('excluded-author', c, ctx({ 'ibn-kathir:2:65': seg }))).toHaveLength(0);
    const h = await hits('excluded-author', c, ctx({ 'ibn-kathir:2:65': seg }, { 'ibn-kathir:2:65': [full] }));
    expect(h).toHaveLength(1);
    expect(h[0]!.text).toContain('فخر الدين');
  });

  it('keeps the «قلت» exception only when the sentence gives the words to the book’s author', () => {
    const text = '[وَحَكَى الْقُرْطُبِيُّ أَيْ: لَوْ يُخَاطِبُنَا بِنُبُوَّتِكَ يَا مُحَمَّدُ، قُلْتُ: وَظَاهِرُ السِّيَاقِ أَعَمُّ، وَاللَّهُ أَعْلَمُ]';
    const quote = 'قُلْتُ: وَظَاهِرُ السِّيَاقِ أَعَمُّ';
    // `author`: the words the sentence marks for the book's author's card
    expect(excludedAt(text, quote, 'وقال ابن كثير: وظاهر السياق أعم.', 'ibn-kathir', ['ابن كثير'])).toBeNull();
    expect(excludedAt(text, quote, 'قال القرطبي: وظاهر السياق أعم.', 'ibn-kathir', ['ابن كثير'])).not.toBeNull();
    // an author the sentence does not mark is not known to be the book's
    expect(excludedAt(text, quote, 'وقال ابن كثير: وظاهر السياق أعم.', 'ibn-kathir')).not.toBeNull();
  });
  it('reads the book’s author from the sentence’s marks and his card: any name his card knows, not a fixed list', async () => {
    const text = '[وَحَكَى الْقُرْطُبِيُّ أَيْ: لَوْ يُخَاطِبُنَا بِنُبُوَّتِكَ يَا مُحَمَّدُ، قُلْتُ: وَظَاهِرُ السِّيَاقِ أَعَمُّ، وَاللَّهُ أَعْلَمُ]';
    const quote = 'قُلْتُ: وَظَاهِرُ السِّيَاقِ أَعَمُّ';
    const M = 'muharrar-asbab:2:118';
    const said = (s: string, seg = 'ibn-kathir:2:118') => one(sen(s, seg, quote));
    const x = withCards({ 'ibn-kathir:2:118': text, [M]: text });
    // the five tafsir authors are never marked: read by their names
    expect(await hits('excluded-author', said('وقال ابن كثير: وظاهر السياق أعم.'), x)).toHaveLength(0);
    // any other author by the words the sentence marks for his card: the old list knew al-Muharrar's author only as «المزيني»
    expect(await hits('excluded-author', said('وقال ⟦n:muzayni⟧خالد بن سليمان المزيني⟦/n⟧: وظاهر السياق أعم.', M), x)).toHaveLength(0);
    // a man who did not write the cited book does not open the exception, marked or among the five
    expect(await hits('excluded-author', said('وقال ⟦n:shinqiti⟧الشنقيطي⟦/n⟧: وظاهر السياق أعم.', M), x)).toHaveLength(1);
    expect(await hits('excluded-author', said('وقال الطبري: وظاهر السياق أعم.'), x)).toHaveLength(1);
  });

  it('does not take Sunni narrators named الرازي or الأصم for the excluded authors', () => {
    expect(excludedAt('وَقَالَ أَبُو جَعْفَرٍ الرَّازِيُّ، عَنِ الرَّبِيعِ بْنِ أَنَسٍ: الْقُدُسُ هُوَ الرَّبُّ', 'عَنِ الرَّبِيعِ بْنِ أَنَسٍ: الْقُدُسُ هُوَ الرَّبُّ', 's', 'ibn-kathir')).toBeNull();
    expect(excludedName('روى يزيد بن الأصم عن ابن عباس')).toBeNull();
    expect(excludedName('وهذا قول الأصم')).toBe('الاصم');
  });

  it("excludes the Ash'ari rhetoric and tafsir authors, but not Sunni narrators who share their names (D74)", () => {
    expect(excludedName('وقال ابن عاشور: نهى النبي ﷺ')).toBe('ابن عاشور');
    expect(excludedName('وقال أبو حيان: والذي يظهر')).toBe('ابو حيان');
    expect(excludedName('وادعى أبو حيان أنه الصواب')).toBe('ابو حيان');
    // in a source's chain the name has no reporting verb before it, so a cite after it is not his words
    expect(excludedAt('حدثنا ابن علية، عن أبي حيان قال، حدثني مزاحم بن زفر قال: كذا وكذا', 'حدثني مزاحم بن زفر قال', 's', 'tabari')).toBeNull();
    expect(excludedAt('حدثنا عبد القاهر بن السري السلمي، قال: حدثني ابن لكنانة', 'حدثني ابن لكنانة', 's', 'tabari')).toBeNull();
    expect(excludedName('ذكره الزركشي في البرهان')).toBe('الزركشي');
  });
});

describe('excluded-named (class A)', () => {
  it('fails an excluded author named in the app’s text, passes a Sunni narrator', async () => {
    const t = 'tabari:1:1';
    expect(await hits('excluded-named', one(sen('واستدل القرطبي على ذلك بحديث.', t, 'قول من الطبري هنا')))).toHaveLength(1);
    expect(await hits('excluded-named', one(sen('وقال أبو جعفر الرازي عن الربيع: كذا.', t, 'قول من الطبري هنا')))).toHaveLength(0);
  });
});

describe('holders (class G)', () => {
  const T = 'tabari:2:33';
  const seg = 'حدثنا أبو كريب، عن سفيان الثوري، عن مجاهد قال: علم آدم أسماء كل شيء حتى القصعة';
  const view = (holders: string[]) => ({
    points: [
      {
        q: 'ما الأسماء؟',
        sentences: [],
        views: [
          { label: 'كل شيء', holders, sentences: [sen('قال مجاهد: علم آدم أسماء كل شيء.', T, 'علم آدم أسماء كل شيء')] },
          { label: 'غيره', holders: [], sentences: [sen('وقيل غير ذلك.', T, 'علم آدم أسماء كل شيء')] },
        ],
      },
    ],
  });
  it('fails unnamed groups and excluded authors as holders, passes named people', async () => {
    for (const h of ['بعض أهل البصرة', 'نحويو الكوفيين', 'آخرون', 'القرطبي'])
      expect(await hits('holder-group', view([h]), withCards({ [T]: seg })), h).toHaveLength(1);
    expect(await hits('holder-group', view(['مجاهد', 'سفيان الثوري']), withCards({ [T]: seg }))).toHaveLength(0);
  });
  it('reads a holder as a person by his card and a group by the glossary’s `holders` (D92), not by a list of group words', async () => {
    // groups the old word list did not know: a school, the people of a town, a nameless «من قال»
    for (const h of ['الحنفية', 'أهل المدينة', 'من قال بالنسخ', 'فقهاء الحجاز'])
      expect(await hits('holder-group', view([h]), withCards({ [T]: seg })), h).toHaveLength(1);
    // a group the glossary defines, and a man with a qualifier after his name
    expect(await hits('holder-group', view(['الأئمة الأربعة', 'المالكية', 'مالك في رواية']), withCards({ [T]: seg }))).toHaveLength(0);
  });
  it('fails one person listed under two names, passes two people who share a first name', async () => {
    const d = await hits('holder-duplicate', view(['سفيان', 'الثوري']), withCards({ [T]: seg }));
    expect(d.map((x) => x.where)).toEqual(['points[0].views[0].holders[1]']);
    expect(await hits('holder-duplicate', view(['عطاء', 'عطاء الخراساني']), withCards({ [T]: seg }))).toHaveLength(0);
    // the old list of 38 men did not know these: one man by any two names his card knows
    expect((await hits('holder-duplicate', view(['الصديق', 'أبو بكر']), withCards({ [T]: seg }))).map((x) => x.text)).toEqual(['أبو بكر']);
    expect((await hits('holder-duplicate', view(['مالك بن أنس', 'مالك في رواية']), withCards({ [T]: seg }))).map((x) => x.text)).toEqual(['مالك في رواية']);
  });
  it('counts a name in the accusative («سألت مجاهدًا»)', async () => {
    const T2 = 'tabari:2:203';
    const s2 = '٣٩٥٠- حدثنا ابن بشار قال، حدثنا سفيان، عن ابن جريج قال: سألت مجاهدًا عن ذلك فقال: من تأخر فلا إثم عليه.';
    const c: RulesContent = {
      points: [
        { q: 'ما الإثم؟', sentences: [], views: [{ label: 'لا إثم', holders: ['مجاهد'], sentences: [sen('لا إثم عليه.', T2, 'من تأخر فلا إثم عليه')] }] },
      ],
    };
    expect(await hits('holder-unsupported', c, ctx({ [T2]: s2 }))).toHaveLength(0);
  });
  it('warns on a holder no cite or chain names, and counts the chain before the quote', async () => {
    const u = await hits('holder-unsupported', view(['مجاهد', 'قتادة']), ctx({ [T]: seg }));
    expect(u.map((x) => [x.text, x.level])).toEqual([['قتادة', 'warning']]);
  });
  it('finds an Ibn Kathir chain that al-Yasir’s «…» cut off, in the full text (2:113)', async () => {
    const K = 'ibn-kathir:2:113';
    const seg = 'قَالَ قَتَادَةُ: كَانَ أَهْلُ الْكِتَابِ عَلَى شَيْءٍ\n…\nقَالَ: بَلْ كَانُوا عَلَى شَيْءٍ مِنَ الدِّينِ';
    const full = 'قَالَ قَتَادَةُ: كَانَ أَهْلُ الْكِتَابِ عَلَى شَيْءٍ. وَعَنْهُ رِوَايَةٌ أُخْرَى قَالَ: بَلْ كَانُوا عَلَى شَيْءٍ مِنَ الدِّينِ';
    const c: RulesContent = {
      points: [
        {
          q: 'ما الشيء؟',
          sentences: [],
          views: [
            { label: 'الدين', holders: ['قتادة'], sentences: [sen('كانوا على شيء من الدين.', K, 'بَلْ كَانُوا عَلَى شَيْءٍ مِنَ الدِّينِ')] },
            { label: 'غيره', holders: [], sentences: [sen('وقيل غير ذلك.', K, 'كَانَ أَهْلُ الْكِتَابِ عَلَى شَيْءٍ')] },
          ],
        },
      ],
    };
    expect(await hits('holder-unsupported', c, ctx({ [K]: seg }))).toHaveLength(1);
    expect(await hits('holder-unsupported', c, ctx({ [K]: seg }, { [K]: [full] }))).toHaveLength(0);
  });
});

describe('holder-weak-chain (writer.md weak-chain rulings)', () => {
  const T = 'tabari:2:153';
  const seg = [
    '٢٣١٥- حدثني المثنى قال، حدثنا آدم قال، حدثنا أبو جعفر، عن الربيع، عن أبي العالية في قوله: يقول: استعينوا بالصبر والصلاة على مرضاة الله.',
    '٢٣١٦- حُدِّثت عن عمار قال، حدثنا ابن أبي جعفر، عن أبيه، عن الربيع قوله: اعلموا أنهما عَونٌ على طاعة الله.',
    '٢٣١٧- حدثني محمد بن سعد قال، حدثني أبي قال، حدثني عمي قال، حدثني أبي، عن أبيه، عن ابن عباس قوله: الصبر عون على الطاعة.',
    '٢٣١٨- حدثنا ابن حميد قال، حدثنا جرير، عن منصور، عن مجاهد قال: الصبر الصوم.',
  ].join('\n');
  const one = (holders: string[], quote: string): RulesContent => ({
    points: [{ q: 'ما الصبر؟', sentences: [], views: [{ label: 'العون', holders, sentences: [sen('الصبر عون على الطاعة.', T, quote)] }] }],
  });
  it('fails a holder named only in a «حُدِّثت عن» report, and Ibn ‘Abbas named only through al-‘Awfi', async () => {
    expect((await hits('holder-weak-chain', one(['الربيع'], 'اعلموا أنهما عون على طاعة الله'), withCards({ [T]: seg }))).map((x) => x.text)).toEqual([
      'الربيع',
    ]);
    expect((await hits('holder-weak-chain', one(['ابن عباس'], 'الصبر عون على الطاعة'), withCards({ [T]: seg }))).map((x) => x.text)).toEqual(['ابن عباس']);
  });
  it('only warns, and says why, when the full Ibn Kathir text is not here to settle it (a copy without the sources)', async () => {
    const [hit] = await hits('holder-weak-chain', one(['الربيع'], 'اعلموا أنهما عون على طاعة الله'), { segText: (id) => (id === T ? seg : null) });
    expect(hit?.level).toBe('warning');
    expect(hit?.message).toContain('Not settled');
    const [withFull] = await hits('holder-weak-chain', one(['الربيع'], 'اعلموا أنهما عون على طاعة الله'), withCards({ [T]: seg }));
    expect(withFull?.level).toBe('error');
  });
  it('passes a sound chain, and a holder another cite of the view names', async () => {
    expect(await hits('holder-weak-chain', one(['مجاهد'], 'الصبر الصوم'), withCards({ [T]: seg }))).toHaveLength(0);
    expect(await hits('holder-weak-chain', one(['أبو العالية'], 'استعينوا بالصبر والصلاة على مرضاة الله'), withCards({ [T]: seg }))).toHaveLength(0);
    const both: RulesContent = {
      points: [
        {
          q: 'ما الصبر؟',
          sentences: [],
          views: [
            {
              label: 'العون',
              holders: ['ابن عباس'],
              sentences: [sen('الصبر عون على الطاعة.', T, 'الصبر عون على الطاعة'), sen('وكذا روي عن ابن عباس.', 'ibn-kathir:2:153', 'وَكَذَا رُوِيَ عَنِ ابْنِ عَبَّاسٍ')],
            },
          ],
        },
      ],
    };
    expect(await hits('holder-weak-chain', both, withCards({ [T]: seg, 'ibn-kathir:2:153': 'وَكَذَا رُوِيَ عَنِ ابْنِ عَبَّاسٍ' }))).toHaveLength(0);
  });
  // tabari:2:58, reports 1011 and 1017, then al-Tabari's own conclusion
  const seg58 = [
    '١٠١١ - حدثنا القاسم قال، حدثنا الحسين قال، حدثني حجاج، عن ابن جريج قال، قال ابن عباس: ﴿قولوا حطة﴾ قال: يحط عنكم خطاياكم.',
    '١٠١٧ - حُدِّثت عن المنجاب قال، حدثنا بشر، عن أبي روق، عن الضحاك، عن ابن عباس قال: قولوا هذا الأمر حق كما قيل لكم.',
    '* * *',
    'قال أبو جعفر: والذي هو أقرب عندي في ذلك إلى الصواب أن يكون معناه المغفرة.',
  ].join('\n');
  it('reads the quote’s own opening («قال ابن عباس» after «قال ابن جريج،»)', async () => {
    expect(
      (await hits('holder-weak-chain', one(['ابن عباس'], 'قال ابن عباس: ﴿قولوا حطة﴾ قال: يحط عنكم خطاياكم'), withCards({ [T]: seg58 }))).map((x) => x.text),
    ).toEqual(['ابن عباس']);
  });
  it('does not read al-Tabari’s own words after a report as that report', async () => {
    expect(await hits('holder-weak-chain', one(['ابن عباس'], 'والذي هو أقرب عندي في ذلك إلى الصواب'), withCards({ [T]: seg58 }))).toHaveLength(0);
  });
  it('treats «وحُدِّثت عن» and «كما حُدِّثت عن» as a missing link', async () => {
    const s =
      '٣٢٧ - وحُدِّثت عن عمار بن الحسن قال، حدثنا ابن أبي جعفر، عن أبيه، عن الربيع: مرض، شك.\n٨٣٩ - كما حُدِّثت عن عمار قال، حدثنا ابن أبي جعفر، عن أبيه، عن قتادة: فريضتان واجبتان.';
    expect((await hits('holder-weak-chain', one(['الربيع'], 'مرض، شك'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الربيع']);
    expect((await hits('holder-weak-chain', one(['قتادة'], 'فريضتان واجبتان'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['قتادة']);
  });
  it('fails a holder reached only through an abandoned narrator (ليث بن أبي سليم), and not one through الليث بن سعد', async () => {
    const s =
      '٥٠٨٠ - حدثنا ابن وكيع قال، حدثنا أبي، عن سفيان، عن ليث، عن مجاهد قال: الوارث هو الصبي.\n٥٠٨١ - حدثني يونس قال، أخبرنا ابن وهب قال، حدثني الليث بن سعد، عن يحيى، عن مجاهد قال: على الولي النفقة.';
    expect((await hits('holder-weak-chain', one(['مجاهد'], 'الوارث هو الصبي'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['مجاهد']);
    expect(await hits('holder-weak-chain', one(['مجاهد'], 'على الولي النفقة'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('does not take «جابر بن يزيد بن رفاعة» for Jabir al-Ju‘fi, and fails «عمن حدثه» and «عمن ذكره»', async () => {
    const s =
      '٧٢٨ - حدثنا ابن حميد قال، حدثنا جرير، عن جابر بن يزيد بن رفاعة، عن محارب بن دثار قال: هي السنبلة.\n٧٣٠ - حدثنا ابن حميد قال، حدثنا سلمة، عن ابن إسحاق، عمن حدثه، عن ابن عباس قال: هي الكرمة.\n٧٣١ - حدثنا ابن حميد قال، حدثنا جرير، عن منصور، عمن ذكره، عن عكرمة قال: هي التينة.';
    expect(await hits('holder-weak-chain', one(['محارب بن دثار'], 'هي السنبلة'), withCards({ [T]: s }))).toHaveLength(0);
    expect((await hits('holder-weak-chain', one(['ابن عباس'], 'هي الكرمة'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['ابن عباس']);
    expect((await hits('holder-weak-chain', one(['عكرمة'], 'هي التينة'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['عكرمة']);
  });
  it('fails Husayn b. Qays («حنش، عن عكرمة») but not Hanash al-San‘ani', async () => {
    const s =
      '١٩١٤ - حدثني يونس قال، أخبرنا ابن وهب قال، أخبرني ابن لهيعة، عن ابن هبيرة، عن حنش، عن ابن عباس قال: هي الكلمات.\n١٩٢٠ - حدثنا ابن حميد قال، حدثنا جرير، عن حنش، عن عكرمة، عن ابن عباس قال: هي المناسك.';
    expect(await hits('holder-weak-chain', one(['ابن عباس'], 'هي الكلمات'), withCards({ [T]: s }))).toHaveLength(0);
    expect((await hits('holder-weak-chain', one(['ابن عباس'], 'هي المناسك'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['ابن عباس']);
  });
  it('fails an unnamed sheikh («حدثني شيخ من غافق», «عن بعض أشياخه») as a missing link, and passes a sheikh named', async () => {
    const s = [
      '٦٢٤٢ - حدثنا المثنى قال، حدثنا أبو صالح قال، حدثني الليث قال، حدثني شيخ من غافق: أن أبا الدرداء كان ينظر إلى الخيل مربوطة.',
      '٥٨٨٠ - حدثني يونس قال، أخبرنا ابن وهب قال، أخبرني عبد الرحمن، عن بعض أشياخه قال: تحمله الملائكة.',
      '٦٢٤٣ - حدثني يونس قال، أخبرنا ابن وهب قال، حدثني شيخنا الليث بن سعد، عن يحيى قال: هي الخيل.',
    ].join('\n');
    expect(
      (await hits('holder-weak-chain', one(['أبو الدرداء'], 'أن أبا الدرداء كان ينظر إلى الخيل مربوطة'), withCards({ [T]: s }))).map((x) => x.text),
    ).toEqual(['أبو الدرداء']);
    expect((await hits('holder-weak-chain', one(['عبد الرحمن'], 'تحمله الملائكة'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['عبد الرحمن']);
    expect(await hits('holder-weak-chain', one(['يحيى'], 'هي الخيل'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('does not read «سألت الحسن عن رجل…» (a question) as an unnamed link', async () => {
    const s =
      '٤٤٩٨ - حدثنا ابن بشار قال، حدثنا ابن أبي عدي، عن ابن عون قال: سألت الحسن عن رجل ترضع امرأته صبيًّا، فحلف أن لا يقربها حتى تفطمه، فقال: ما أرى هذا بإيلاء. وقال ابن سيرين: ما أعلم الإيلاء إلا في الغضب.';
    expect(await hits('holder-weak-chain', one(['ابن سيرين'], 'ما أعلم الإيلاء إلا في الغضب'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails Ibn ‘Abbas named only in Ibn Kathir’s own «وقال العوفي عن ابن عباس»', async () => {
    const K = 'ibn-kathir:2:87';
    const ik = 'وَقَالَ الْعَوْفِيُّ عَنِ ابْنِ عَبَّاسٍ: الْقُدُسُ: الطُّهْرُ. وَقَالَ مُجَاهِدٌ: الْقُدُسُ: اللَّهُ تَعَالَى.';
    const v = (holders: string[], quote: string): RulesContent => ({
      points: [{ q: 'ما القدس؟', sentences: [], views: [{ label: 'الطهر', holders, sentences: [sen('القدس الطهر.', K, quote)] }] }],
    });
    expect((await hits('holder-weak-chain', v(['ابن عباس'], 'الْقُدُسُ: الطُّهْرُ'), withCards({ [K]: ik }))).map((x) => x.text)).toEqual(['ابن عباس']);
    expect(await hits('holder-weak-chain', v(['مجاهد'], 'الْقُدُسُ: اللَّهُ تَعَالَى'), withCards({ [K]: ik }))).toHaveLength(0);
  });
  it('treats «حدثنا عن» (no named teacher) as a missing link', async () => {
    const s = '٥٥٧٥ - حدثنا عن الحسين بن الفرج قال، سمعت أبا معاذ قال، أخبرنا عبيد قال، سمعت الضحاك يقول: نسختها آية الميراث.';
    expect((await hits('holder-weak-chain', one(['الضحاك'], 'نسختها آية الميراث'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الضحاك']);
  });
  it('fails a holder reached only through عمرو بن عبيد (abandoned), and not one through «عمرو بن عبيد الله»', async () => {
    const s =
      '٦٤٨٨ - حدثني المثنى قال، حدثنا إسحاق قال، حدثنا ابن أبي جعفر، عن أبيه، عن عمرو بن عبيد، عن الحسن قال: هي محكمة لم تنسخ.\n٦٤٩٠ - حدثنا ابن حميد قال، حدثنا جرير، عن عمرو بن عبيد الله، عن الحسن قال: هي منسوخة نسختها التي بعدها.';
    expect((await hits('holder-weak-chain', one(['الحسن'], 'هي محكمة لم تنسخ'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الحسن']);
    expect(await hits('holder-weak-chain', one(['الحسن'], 'هي منسوخة نسختها التي بعدها'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails a holder reached only through جويبر (abandoned)', async () => {
    const s = '٥٨٦٧ - حدثنا ابن حميد قال، حدثنا جرير، عن جويبر، عن الضحاك قال: كرسيه الذي يوضع تحت العرش.';
    expect((await hits('holder-weak-chain', one(['الضحاك'], 'كرسيه الذي يوضع تحت العرش'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الضحاك']);
  });
  it('reads the chain from the report’s number however far back it is (a long report, the name again near the quote)', async () => {
    const story = 'ثم ذكر القصة بطولها، وما كان من أمر القوم في ذلك، وما قالوه وما قيل لهم. '.repeat(30); // over 1500 characters
    const s = `٤٧٤٥ - حدثني يونس قال، أخبرنا ابن وهب قال، قال ابن زيد: لا يكتمن الحيض ولا الولد.\n٤٧٤٦ - حدثني يحيى بن أبي طالب قال، حدثنا يزيد قال، أخبرنا جويبر، عن الضحاك في قوله: ${story} قال الضحاك: الحيض والولد هو الذي ائتمن عليه النساء.`;
    expect(s.indexOf('الحيض والولد هو') - s.indexOf('جويبر')).toBeGreaterThan(1500);
    expect((await hits('holder-weak-chain', one(['الضحاك'], 'الحيض والولد هو الذي ائتمن عليه النساء'), withCards({ [T]: s }))).map((x) => x.text)).toEqual([
      'الضحاك',
    ]);
    expect(await hits('holder-weak-chain', one(['ابن زيد'], 'لا يكتمن الحيض ولا الولد'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails a holder reached only through ابن لهيعة (weak), but not from Ibn Wahb (see the Hanash test)', async () => {
    const s = '٤٣٦٧ - حدثني المثنى قال، حدثنا أسد بن موسى قال، حدثنا ابن لهيعة، عن أبي الأسود، عن عروة، عن عائشة قالت: لا تحلفوا بالله وإن بررتم.';
    expect((await hits('holder-weak-chain', one(['عائشة'], 'لا تحلفوا بالله وإن بررتم'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['عائشة']);
  });
  it('fails Layth after «سمعت», a bare Jabir before a successor (al-Ju\u2018fi), Isma\u2018il b. Muslim from al-Hasan, Tarif b. Shihab, Hafs b. \u2018Umar al-\u2018Adani, and Ja\u2018far from his father from \u2018Ali; passes Jabir b. Zayd', async () => {
    const s = [
      '٢٥٢٥ - حدثنا ابن حميد قال، حدثنا جرير قال، سمعت ليثًا يذكر عن مجاهد قال: هو المسكين الذي يطوف.',
      '٢٤٩٠ - حدثنا ابن بشار قال، حدثنا عبد الرحمن قال، حدثنا سفيان، عن جابر، عن عكرمة قال: غير باغ في الميتة.',
      '٢٨٥٣ - حدثنا ابن حميد قال، حدثنا جرير، عن إسماعيل بن مسلم، عن الحسن قال: يصوم إذا أطاق.',
      '٢٨٥٦ - حدثنا أبو كريب قال، حدثنا وكيع، عن طريف بن شهاب، عن ابن سيرين قال: يفطر.',
      '٤٣٦ - حدثني سعد بن عبد الله بن عبد الحكم، قال: حدثنا حفص بن عمر، قال: حدثنا الحكم بن أبان، عن عكرمة، قال: كان ابن عباس إذا سمع الرعد قال: سبحان الذي سبحت له.',
      '٣٢٦٣ - حدثنا ابن حميد قال، حدثنا حاتم، عن جعفر بن محمد، عن أبيه، عن علي قال: ما استيسر شاة.',
      '٣٤٠١ - حدثنا ابن بشار قال، حدثنا عبد الوهاب، عن جعفر بن محمد، عن أبيه، أن عليًّا قال: يصوم يومًا قبل التروية.',
      '٣٩٤٠ - حدثنا ابن بشار قال، حدثنا عبد الرحمن، عن سفيان، عن علي بن زيد، عن يوسف بن مهران، عن ابن عمر قال: رجع مغفورا له.',
      '٣٩٤٥ - حدثنا ابن وكيع قال، حدثنا أبي، عن إسحاق بن يحيى بن طلحة، عن مجاهد قال: ليس عليه إثم.',
      '٢٤٩٢ - حدثنا ابن بشار قال، حدثنا يحيى، عن عمرو بن دينار، عن جابر بن زيد قال: لا يأكلها إلا مضطر.',
    ].join('\n');
    for (const [h, q] of [
      ['مجاهد', 'هو المسكين الذي يطوف'],
      ['عكرمة', 'غير باغ في الميتة'],
      ['الحسن البصري', 'يصوم إذا أطاق'],
      ['ابن سيرين', 'يفطر'],
      ['ابن عباس', 'سبحان الذي سبحت له'],
      ['علي بن أبي طالب', 'ما استيسر شاة'],
      ['علي بن أبي طالب', 'يصوم يوما قبل التروية'],
      ['ابن عمر', 'رجع مغفورا له'],
      ['مجاهد', 'ليس عليه اثم'],
    ] as const)
      expect((await hits('holder-weak-chain', one([h], q), withCards({ [T]: s }))).map((x) => x.text)).toEqual([h]);
    expect(await hits('holder-weak-chain', one(['جابر بن زيد'], 'لا يأكلها إلا مضطر'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails a holder reached only through يزيد بن أبي زياد (weak), and not one through يزيد بن زياد بن أبي الجعد', async () => {
    const s =
      '٤١١٠ - حدثنا محمد بن المثنى قال، حدثنا محمد بن نافع قال، حدثنا شعبة، عن يزيد بن أبي زياد، عن أبي الأحوص، عن عبد الله أنه قال: إياكم وهذه الكعاب فإنها من الميسر.\n٤٥٧٨ - حدثنا أبو كريب قال، حدثنا أبو نعيم، عن يزيد بن زياد بن أبي الجعد، عن الحكم، عن مقسم، عن ابن عباس قال، عزيمة الطلاق انقضاء الأربعة.';
    expect((await hits('holder-weak-chain', one(['ابن مسعود'], 'إياكم وهذه الكعاب فإنها من الميسر'), withCards({ [T]: s }))).map((x) => x.text)).toEqual([
      'ابن مسعود',
    ]);
    expect(await hits('holder-weak-chain', one(['ابن عباس'], 'عزيمة الطلاق انقضاء الأربعة'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails al-Hasan reached only through «معمر، عن الحسن», and not through «معمر، عن قتادة، عن الحسن», nor Qatada in «معمر، عن الحسن وقتادة»', async () => {
    const s = [
      '٢٤٨٨- حدثنا الحسن بن يحيى قال، أخبرنا عبد الرزاق قال، أخبرنا معمر، عن الحسن في قوله: غير باغ فيها ولا معتد فيها بأكلها.',
      '٢٤٩٠- حدثنا الحسن بن يحيى قال، أخبرنا عبد الرزاق قال، أخبرنا معمر، عن قتادة، عن الحسن قال: غير باغ في أكله ولا عاد.',
      '٢٤٩٢- حدثنا الحسن بن يحيى قال، أخبرنا عبد الرزاق قال، أخبرنا معمر، عن الحسن وقتادة قالا: لا يأكلها وهو غني عنها.',
    ].join('\n');
    expect((await hits('holder-weak-chain', one(['الحسن البصري'], 'غير باغ فيها ولا معتد فيها بأكلها'), withCards({ [T]: s }))).map((x) => x.text)).toEqual([
      'الحسن البصري',
    ]);
    expect(await hits('holder-weak-chain', one(['الحسن البصري'], 'غير باغ في أكله ولا عاد'), withCards({ [T]: s }))).toHaveLength(0);
    expect(await hits('holder-weak-chain', one(['قتادة'], 'لا يأكلها وهو غني عنها'), withCards({ [T]: s }))).toHaveLength(0);
  });
  it('fails a holder reached only through الحارث الأعور («عن الحارث، عن علي») or الفرات بن السائب or عبد الوهاب بن مجاهد, and not الحارث بن سويد', async () => {
    const s = [
      '٣١٢٠ - حدثنا ابن حميد قال، حدثنا جرير، عن أبي إسحاق، عن الحارث، عن علي قال: الصلاة الوسطى صلاة العصر.',
      '٣١٢١ - حدثنا ابن وكيع قال، حدثنا أبي، عن سفيان، عن أبي إسحاق، عن الحارث الأعور قال: هي العصر.',
      '٣١٢٢ - حدثنا ابن المثنى قال، حدثنا محمد بن جعفر، عن شعبة، عن إبراهيم التيمي، عن الحارث بن سويد، عن علي قال: هي صلاة الفجر.',
      '٣١٢٣ - حدثني محمد بن عبيد قال، حدثنا الفرات بن السائب، عن ميمون بن مهران قال: هي الظهر.',
      '٣١٢٤ - حدثنا ابن بشار قال، حدثنا يحيى، عن الحارث بن أبي ذباب، عن علي بن زيد قال: هي المغرب.',
      '٣١٢٥ - حدثنا ابن حميد قال، حدثنا جرير، عن عبد الوهاب بن مجاهد، عن عطاء قال: هي العشاء.',
    ].join('\n');
    expect((await hits('holder-weak-chain', one(['علي بن أبي طالب'], 'الصلاة الوسطى صلاة العصر'), withCards({ [T]: s }))).map((x) => x.text)).toEqual([
      'علي بن أبي طالب',
    ]);
    expect((await hits('holder-weak-chain', one(['الحارث'], 'هي العصر'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الحارث']);
    expect(await hits('holder-weak-chain', one(['علي بن أبي طالب'], 'هي صلاة الفجر'), withCards({ [T]: s }))).toHaveLength(0);
    expect((await hits('holder-weak-chain', one(['ميمون بن مهران'], 'هي الظهر'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['ميمون بن مهران']);
    expect(await hits('holder-weak-chain', one(['علي بن زيد'], 'هي المغرب'), withCards({ [T]: s }))).toHaveLength(0);
    expect((await hits('holder-weak-chain', one(['عطاء'], 'هي العشاء'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['عطاء']);
  });
  it('fails a holder reached only through أبو بكر الهذلي, in each form al-Tabari writes him, and not Abu Bakr b. ‘Ayyash', async () => {
    // tabari:2:30 report 597 and tabari:2:31 report 673
    const s = [
      '٥٩٧- حدثنا القاسم بن الحسن، قال: حدثنا الحسين، قال: حدثني حجاج، عن جرير بن حازم، ومبارك، عن الحسن، وأبي بكر -يعني الهذلي- عن الحسن، وقتادة، قالوا: قال لهم: إني فاعل.',
      '٦٧٣ - وحدثنا القاسم، قال: حدثنا الحسين، قال: حدثنا حجاج، عن جرير بن حازم - ومبارك عن الحسن - وأبي بكر عن الحسن وقتادة - قالا أني لم أخلق خلقًا إلا كنتم أعلمَ منه.',
      '٧٠١ - حدثنا ابن حميد قال، حدثنا سلمة، عن أبي بكر الهذلي، عن الحسن قال: هي الأرض.',
      '٧٠٢ - حدثنا أبو كريب قال، حدثنا أبو بكر بن عياش، عن عاصم، عن زر قال: هي السماء.',
    ].join('\n');
    expect((await hits('holder-weak-chain', one(['قتادة'], 'قال لهم: إني فاعل'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['قتادة']);
    expect((await hits('holder-weak-chain', one(['قتادة'], 'أني لم أخلق خلقًا إلا كنتم أعلم منه'), withCards({ [T]: s }))).map((x) => x.text)).toEqual([
      'قتادة',
    ]);
    // al-Hasan has Jarir's and Mubarak's route in the same report
    expect(await hits('holder-weak-chain', one(['الحسن البصري'], 'قال لهم: إني فاعل'), withCards({ [T]: s }))).toHaveLength(0);
    expect(await hits('holder-weak-chain', one(['الحسن البصري'], 'أني لم أخلق خلقًا إلا كنتم أعلم منه'), withCards({ [T]: s }))).toHaveLength(0);
    expect((await hits('holder-weak-chain', one(['الحسن البصري'], 'هي الأرض'), withCards({ [T]: s }))).map((x) => x.text)).toEqual(['الحسن البصري']);
    expect(await hits('holder-weak-chain', one(['زر بن حبيش'], 'هي السماء'), withCards({ [T]: s }))).toHaveLength(0);
  });
});

describe('named-weak-chain (a man named in a sentence)', () => {
  const card = (id: string, name: string, aliases: string[], kind: Card['kind'] = 'successor'): Card => ({
    id,
    name,
    full: name,
    aliases,
    kind,
    card: '',
    source: '',
  });
  const people = [
    card('ibn-abbas', 'ابن عباس', ['ابن عباس', 'عبد الله بن عباس'], 'companion'),
    card('mujahid', 'مجاهد', ['مجاهد', 'مجاهد بن جبر']),
    card('dahhak', 'الضحاك', ['الضحاك', 'الضحاك بن مزاحم']),
    card('ibn-kathir', 'ابن كثير', ['ابن كثير'], 'scholar'),
  ];
  const T = 'tabari:2:153';
  const K = 'ibn-kathir:2:153';
  const seg = [
    '٢٣١٧- حدثني محمد بن سعد قال، حدثني أبي قال، حدثني عمي قال، حدثني أبي، عن أبيه، عن ابن عباس قوله: الصبر عون على الطاعة.',
    '٢٣١٨- حدثنا ابن حميد قال، حدثنا جرير، عن منصور، عن مجاهد قال: الصبر الصوم.',
    '٢٣١٩- حدثنا ابن حميد قال، حدثنا جرير، عن جويبر، عن الضحاك قال: الصبر الثبات.',
  ].join('\n');
  const ik = 'وَقَالَ الْعَوْفِيُّ عَنِ ابْنِ عَبَّاسٍ: الصَّبْرُ الِاعْتِرَافُ. وَقَالَ مُجَاهِدٌ: الصَّبْرُ الصَّوْمُ.';
  const x: RulesContext = { ...ctx({ [T]: seg, [K]: ik }), people };
  const s1 = (text: string, ...cites: [string, string][]): RulesContent => ({
    points: [{ q: 'ما الصبر؟', sentences: [{ text, cites: cites.map(([s, quote]) => ({ seg: s, quote })) }] }],
  });
  /** names are read from the writer's marks (D92) */
  const abbas = 'قال ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧: الصبر عون على الطاعة.';
  it('warns when every route of the sentence’s cites to the man it names is a weak chain for him', async () => {
    for (const c of [
      s1(abbas, [T, 'الصبر عون على الطاعة']),
      s1('ورُوي عن ⟦n:dahhak⟧الضحاك⟦/n⟧ أن الصبر الثبات.', [T, 'الصبر الثبات']),
      s1('وهو قول ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧، ذكره ابن كثير.', [K, 'الصَّبْرُ الِاعْتِرَافُ']),
    ]) {
      const h = await hits('named-weak-chain', c, x);
      expect(
        h.map((i) => i.where),
        c.points![0]!.sentences[0]!.text,
      ).toEqual(['points[0].sentences[0]']);
    }
    expect((await run(s1(abbas, [T, 'الصبر عون على الطاعة']), x)).filter((i) => i.rule === 'named-weak-chain')[0]!.message).toContain('«ابن عباس»');
  });
  it('passes a sound route, a man the weak chain is not weak for, a cite that names him soundly, and no cards', async () => {
    expect(await hits('named-weak-chain', s1('قال ⟦n:mujahid⟧مجاهد⟦/n⟧: الصبر الصوم.', [T, 'الصبر الصوم']), x)).toHaveLength(0);
    expect(await hits('named-weak-chain', s1('وقال ⟦n:mujahid⟧مجاهد⟦/n⟧: الصبر الصوم.', [K, 'وَقَالَ مُجَاهِدٌ: الصَّبْرُ الصَّوْمُ']), x)).toHaveLength(0);
    const both = s1(abbas, [T, 'الصبر عون على الطاعة'], ['saadi:2:153', 'قال ابن عباس: الصبر عون']);
    expect(
      await hits('named-weak-chain', both, { ...x, segText: (id) => (id === 'saadi:2:153' ? 'قال ابن عباس: الصبر عون' : id === T ? seg : null) }),
    ).toHaveLength(0);
    // the book's own author is named for his own words
    expect(await hits('named-weak-chain', s1('وذكر ابن كثير أن الصبر الاعتراف.', [K, 'الصَّبْرُ الِاعْتِرَافُ']), x)).toHaveLength(0);
    expect(await hits('named-weak-chain', s1(abbas, [T, 'الصبر عون على الطاعة']), ctx({ [T]: seg }))).toHaveLength(0);
    // a name the writer did not mark is not read: the marks are the guarantee, not a list of words
    expect(await hits('named-weak-chain', s1('قال ابن عباس: الصبر عون على الطاعة.', [T, 'الصبر عون على الطاعة']), x)).toHaveLength(0);
  });
  it('reads a man in a chain only by a whole name of his («ابن إسحاق»), never one word of it («حدثنا إسحاق»)', async () => {
    const T2 = 'tabari:2:126';
    const s2 = [
      '٢٠٣٠ - حُدِّثت عن عمار قال، حدثنا إسحاق، عن أبي جعفر، عن الربيع قال: ومن كفر فأرزقه أيضًا.',
      '٢٠٣٤ - حدثنا ابن حميد قال، حدثنا سلمة، عن ابن إسحاق قال: لما قال إبراهيم ذلك عدل الدعوة عمن أبى الله.',
    ].join('\n');
    const people2 = [...people, card('ibn-ishaq', 'ابن إسحاق', ['ابن إسحاق', 'محمد بن إسحاق']), card('rabi', 'الربيع بن أنس', ['الربيع بن أنس', 'الربيع'])];
    const x2: RulesContext = { ...ctx({ [T2]: s2 }), people: people2 };
    const said = 'وذكر ⟦n:ibn-ishaq⟧ابن إسحاق⟦/n⟧ أن إبراهيم عدل الدعوة عمن أبى الله.';
    expect(await hits('named-weak-chain', s1(said, [T2, 'ومن كفر فأرزقه أيضًا']), x2)).toHaveLength(0);
    expect(await hits('named-weak-chain', s1(said, [T2, 'ومن كفر فأرزقه أيضًا'], [T2, 'لما قال إبراهيم ذلك عدل الدعوة']), x2)).toHaveLength(0);
    const view = (holders: string[]): RulesContent => ({
      points: [
        { q: 'لمن الرزق؟', sentences: [], views: [{ label: 'للكافر أيضًا', holders, sentences: [sen('ومن كفر يرزقه الله أيضًا.', T2, 'ومن كفر فأرزقه أيضًا')] }] },
      ],
    });
    expect(await hits('holder-weak-chain', view(['ابن إسحاق']), x2)).toHaveLength(0);
    expect((await hits('holder-weak-chain', view(['الربيع بن أنس']), x2)).map((i) => i.text)).toEqual(['الربيع بن أنس']);
  });
  it('passes when a sound cite’s report or paragraph names him, though too far back for the chain window', async () => {
    const T3 = 'tabari:2:124';
    const K3 = 'ibn-kathir:2:124';
    const s3 = '١٩٢٢- حدثت عن عمار قال، حدثنا ابن أبي جعفر، عن أبيه، عن الربيع في قوله: فذلك كله من الكلمات التي ابتلي بهن إبراهيم.';
    const long = 'وَقَوْلُهُ: ﴿وَإِذْ جَعَلْنَا الْبَيْتَ مَثَابَةً لِلنَّاسِ وَأَمْنًا﴾ '.repeat(8);
    const k3 = `…\nعَنِ الرَّبِيعِ بْنِ أَنَسٍ: ${long} قَالَ: فَذَلِكَ كُلُّهُ مِنَ الْكَلِمَاتِ التِي ابْتُلِيَ بِهِنَّ إِبْرَاهِيمُ.`;
    const people3 = [...people, card('rabi', 'الربيع بن أنس', ['الربيع بن أنس', 'الربيع'])];
    const x3: RulesContext = { ...ctx({ [T3]: s3, [K3]: k3 }), people: people3 };
    const said = 'وعدّ ⟦n:rabi⟧الربيع بن أنس⟦/n⟧ منها آيات البيت بعدها.';
    expect(await hits('named-weak-chain', s1(said, [T3, 'فذلك كله من الكلمات التي ابتلي بهن إبراهيم']), x3)).toHaveLength(1);
    expect(
      await hits('named-weak-chain', s1(said, [T3, 'فذلك كله من الكلمات التي ابتلي بهن إبراهيم'], [K3, 'فَذَلِكَ كُلُّهُ مِنَ الْكَلِمَاتِ التِي ابْتُلِيَ بِهِنَّ إِبْرَاهِيمُ']), x3),
    ).toHaveLength(0);
  });
  it('is a warning: the verse still passes', async () => {
    const r = await run(s1(abbas, [T, 'الصبر عون على الطاعة']), x);
    expect(r.filter((i) => i.rule === 'named-weak-chain').map((i) => i.level)).toEqual(['warning']);
  });
});

describe('vague-name (D75: name people)', () => {
  const said = (text: string) => one(sen(text, 'muharrar-asbab:2:115', 'كذا وكذا وكذا'));
  it('fails an author named by his book, for any book of the library: the old rule knew only «صاحب المحرر»', async () => {
    const h = await hits('vague-name', said('وذكر صاحب المحرر أن الآية نزلت في النافلة.'));
    expect(h.map((i) => i.message)).toEqual([
      'name the author: «خالد المزيني» (in holders and preferredBy, a name his person card knows), not «صاحب المحرر في أسباب نزول القرآن من خلال الكتب التسعة»',
    ]);
    for (const t of ['وذكر صاحبُ «السراج» أن الريب الشك.', 'وقال صاحب أضواء البيان كذا.', 'وذكر صاحب التفسير الميسر أن المعنى كذا.'])
      expect(await hits('vague-name', said(t)), t).toHaveLength(1);
  });
  it('passes «صاحب» before a word that opens no book’s title', async () => {
    expect(await hits('vague-name', said('ويعطى صاحب الحق حقه.'))).toHaveLength(0);
  });
});

describe('holder-quran-figure', () => {
  const card = (id: string, name: string, aliases: string[], kind: Card['kind']): Card => ({ id, name, full: name, aliases, kind, card: '', source: '' });
  const people = [
    card('ibrahim', 'إبراهيم', ['إبراهيم', 'إبراهيم الخليل'], 'quran'),
    card('nakhai', 'إبراهيم النخعي', ['إبراهيم النخعي', 'النخعي'], 'successor'),
    card('dawud', 'داود', ['داود', 'داود بن إيشى'], 'quran'),
    card('hajar', 'هاجر', ['هاجر'], 'story'),
    card('malik', 'مالك', ['مالك'], 'scholar'),
  ];
  const T = 'tabari:2:228';
  const v = (...holders: string[]): RulesContent => ({
    points: [{ q: 'ما القرء؟', sentences: [], views: [{ label: 'الحيض', holders, sentences: [sen('القرء الحيض.', T, 'الأقراء الحيض')] }] }],
  });
  const x = (segs: Record<string, string>): RulesContext => ({ ...ctx(segs), people });
  const seg = '٤٦٩٠ - حدثنا ابن بشار قال، حدثنا عبد الرحمن، عن سفيان، عن منصور، عن إبراهيم قال: الأقراء الحيض.';
  it('fails a holder whose name opens only a Quran or story figure’s card («إبراهيم», «داود»)', async () => {
    const h = await hits('holder-quran-figure', v('إبراهيم', 'داود'), x({ [T]: seg }));
    expect(h.map((i) => i.where)).toEqual(['points[0].views[0].holders[0]', 'points[0].views[0].holders[1]']);
    expect(h[0]!.message).toContain('opens the card of إبراهيم, a Quran figure');
  });
  it('passes the scholar spelled out, a qualifier after the name, and a scholar’s own card', async () => {
    expect(await hits('holder-quran-figure', v('إبراهيم النخعي', 'مالك في رواية'), x({ [T]: seg }))).toHaveLength(0);
  });
  it('is skipped when no cards are given', async () => {
    expect(await hits('holder-quran-figure', v('إبراهيم'), ctx({ [T]: seg }))).toHaveLength(0);
  });
});

describe('hadith-unsourced (class B)', () => {
  const K = 'ibn-kathir:2:61';
  it('fails a Prophetic quote with no collection or grading in the sentence or its point', async () => {
    expect(await hits('hadith-unsourced', one(sen('ولهذا قال رسول الله ﷺ: «الكبر بطر الحق، وغمط الناس».', K, 'الكبر بطر الحق وغمط الناس')))).toHaveLength(1);
    expect(await hits('hadith-unsourced', one(sen('وفي الحديث: «لا يقولن أحدكم: ما شاء الله وشاء فلان».', K, 'لا يقولن أحدكم ما شاء')))).toHaveLength(1);
  });
  it('passes when the sentence or its point names the collection', async () => {
    expect(await hits('hadith-unsourced', one(sen('وقال رسول الله ﷺ: «الكبر بطر الحق، وغمط الناس»؛ رواه مسلم.', K, 'الكبر بطر الحق وغمط الناس')))).toHaveLength(
      0,
    );
    const c: RulesContent = {
      points: [
        { q: 'ما الكبر؟', sentences: [sen('وفي الحديث: «الكبر بطر الحق».', K, 'الكبر بطر الحق وغمط'), sen('أخرجه مسلم في صحيحه.', K, 'الكبر بطر الحق وغمط')] },
      ],
    };
    expect(await hits('hadith-unsourced', c)).toHaveLength(0);
  });
  const pair = (a: string, b: string): RulesContent => ({
    points: [{ q: 'ما حكم ربا الجاهلية؟', sentences: [sen(a, K, 'نص مقتبس'), sen(b, K, 'نص مقتبس')] }],
  });
  it('fails a quote whose subject, the Prophet ﷺ, is in the sentence before, with no collection in either (2:279 before its fix)', async () => {
    const told = 'وروى ابن أبي حاتم عن رجل من الصحابة أن النبي ﷺ خطب في حجة الوداع.';
    for (const said of ['فقال: «ألا إن كل ربا كان في الجاهلية موضوع عنكم كله».', 'وقال: «ألا إن كل ربا كان في الجاهلية موضوع عنكم كله».'])
      expect(
        (await hits('hadith-unsourced', pair(told, said))).map((x) => x.where),
        said,
      ).toEqual(['points[0].sentences[1]']);
  });
  it('passes it when either sentence names the collection, and «فقال:» after a sentence that does not name him', async () => {
    const said = 'فقال: «ألا إن كل ربا كان في الجاهلية موضوع عنكم كله».';
    expect(await hits('hadith-unsourced', pair('وروى أبو داود أن النبي ﷺ خطب في حجة الوداع.', said))).toHaveLength(0);
    expect(await hits('hadith-unsourced', pair('وخطب رسول الله ﷺ في حجة الوداع.', 'وقال: «ألا إن كل ربا موضوع»، رواه ابن ماجه.'))).toHaveLength(0);
    expect(await hits('hadith-unsourced', pair('وسأل رجل ابن عمر عن القتال في الفتنة.', 'فقال: «يمنعني أن الله حرّم دم أخي».'))).toHaveLength(0);
  });
  it('does not lend a grade elsewhere in the point to another hadith', async () => {
    const c: RulesContent = {
      points: [
        {
          q: 'ما الكبر؟',
          sentences: [
            sen('وقال رسول الله ﷺ: «الكبر بطر الحق، وغمط الناس»، رواه مسلم.', K, 'الكبر بطر الحق وغمط الناس'),
            sen('وفي الحديث: «لا يدخل الجنة من كان في قلبه مثقال ذرة من كبر».', K, 'لا يدخل الجنة من كان في قلبه'),
            sen('وهذا وعيد شديد.', K, 'لا يدخل الجنة من كان في قلبه'),
          ],
        },
      ],
    };
    expect((await hits('hadith-unsourced', c)).map((x) => x.where)).toEqual(['points[0].sentences[1]']);
    // a next sentence that quotes or says more than the grade does not source it
    const d: RulesContent = {
      points: [
        {
          q: 'ما الكبر؟',
          sentences: [
            sen('وفي الحديث: «الكبر بطر الحق».', K, 'الكبر بطر الحق وغمط'),
            sen('وفي معناه حديث آخر رواه البخاري: «لا ينظر الله إلى من جر ثوبه خيلاء».', K, 'الكبر بطر'),
          ],
        },
      ],
    };
    expect((await hits('hadith-unsourced', d)).map((x) => x.where)).toEqual(['points[0].sentences[0]']);
  });
  it('sources a hadith told over several sentences once, and takes a compiler or a verdict as its source', async () => {
    const c: RulesContent = {
      points: [
        {
          q: 'ما الكبر؟',
          sentences: [
            sen('روى مسلم عن ابن مسعود رضي الله عنه أن رجلًا سأل النبي ﷺ عن الكبر.', K, 'الكبر بطر'),
            sen('فقال ﷺ: «الكبر بطر الحق، وغمط الناس».', K, 'الكبر بطر الحق وغمط الناس'),
            sen('وفي الحديث نفسه: «إن الله جميل يحب الجمال».', K, 'إن الله جميل يحب الجمال'),
          ],
        },
      ],
    };
    expect(await hits('hadith-unsourced', c)).toHaveLength(0);
    for (const s of [
      'وروى الإمام أحمد أن النبي ﷺ قال: «من أنفق نفقة فاضلة في سبيل الله فبسبعمائة».',
      'وأما ما يُروى من حديث «أنا أفصح من نطق بالضاد» فقال ابن كثير: لا أصل له.',
      'وبيّن ذلك حديث عمرو بن خارجة رضي الله عنه في كتب السنن: سمع النبي ﷺ يقول: «إن الله قد أعطى كل ذي حق حقه».',
      // words spoken to the Prophet ﷺ are not his
      'وذكر عمر رضي الله عنه أنه قال للنبي ﷺ: «لو أمرت نساءك أن يحتجبن».',
    ])
      expect(await hits('hadith-unsourced', one(sen(s, K, 'الكبر'))), s).toHaveLength(0);
  });
  it('takes «ثبت/صحّ عن النبي ﷺ», «في الحديث الصحيح» as a grade only when the sentence names the scholar who says it', async () => {
    const K = 'ibn-uthaymin:2:1';
    const own = async (c: RulesContent, x?: RulesContext) => [
      (await hits('hadith-unsourced', c, x)).length,
      (await hits('hadith-own-grade', c, x)).map((i) => i.where),
    ];
    const s = (text: string) => sen(text, K, 'من يرد الله به خيرا');
    for (const text of [
      'وثبت عن النبي ﷺ أنه قال: «من يرد الله به خيرًا يفقهه في الدين».',
      'وجاء في الحديث الصحيح: «من يرد الله به خيرًا يفقهه في الدين».',
      'وصحّ عن النبي ﷺ أنه قال: «من يرد الله به خيرًا يفقهه في الدين».',
    ])
      expect(await own(one(s(text))), text).toEqual([0, ['points[0].sentences[0]']]);
    for (const text of [
      'وذكر ابن عثيمين أنه ثبت عن النبي ﷺ أنه قال: «من يرد الله به خيرًا يفقهه في الدين».',
      'وصحّ عنده أن النبي ﷺ قال: «من يرد الله به خيرًا يفقهه في الدين».',
      'وفي الصحيحين أن النبي ﷺ قال: «من يرد الله به خيرًا يفقهه في الدين».',
    ])
      expect(await own(one(s(text))), text).toEqual([0, []]);
    // the next sentence only the grade: the scholar of the hadith's sentence grades it
    const two = (a: string): RulesContent => ({ points: [{ q: 'ما الفقه؟', sentences: [s(a), s('وإسناده صحيح.')] }] });
    expect(await own(two('وذكر ابن كثير أن النبي ﷺ قال: «من يرد الله به خيرًا يفقهه في الدين».'))).toEqual([0, []]);
    expect(await own(two('وقال النبي ﷺ: «من يرد الله به خيرًا يفقهه في الدين».'))).toEqual([0, ['points[0].sentences[0]']]);
    // a scholar's card the sentence marks names him too (D92); his name unmarked, or no card, does not
    const rajab = 'وذكر ⟦n:ibn-rajab⟧ابن رجب⟦/n⟧ أنه صحّ عن النبي ﷺ أنه قال: «من يرد الله به خيرًا يفقهه في الدين».';
    expect(await own(one(s(rajab)))).toEqual([0, ['points[0].sentences[0]']]);
    const people: Card[] = [{ id: 'ibn-rajab', name: 'ابن رجب', full: 'ابن رجب', aliases: ['ابن رجب'], kind: 'scholar', card: '', source: '' }];
    expect(await own(one(s(rajab)), { ...ctx({}), people })).toEqual([0, []]);
    expect(await own(one(s(rajab.replace(/⟦\/?n[^⟧]*⟧/g, ''))), { ...ctx({}), people })).toEqual([0, ['points[0].sentences[0]']]);
  });
  it('sees the Prophet’s ﷺ words after «ثم قال له:»', async () => {
    const s = sen('وأخذ النبي ﷺ بيد معاذ رضي الله عنه، ثم قال له: «يا معاذ، والله إني لأحبك».', K, 'يا معاذ والله إني لأحبك');
    expect(await hits('hadith-unsourced', one(s))).toHaveLength(1);
    expect(await hits('hadith-unsourced', one({ ...s, text: `${s.text.slice(0, -1)}، رواه أبو داود والنسائي.` }))).toHaveLength(0);
    // someone else speaking to him is not his words
    expect(await hits('hadith-unsourced', one(sen('جاء رجل إلى النبي ﷺ فقال له رجل من القوم: «أتعرفه؟».', K, 'أتعرفه')))).toHaveLength(0);
  });
});

describe('reading-frame (class F)', () => {
  const T = 'tabari:2:128';
  it('fails «وفي قراءة أخرى» for a reading the cite gives to Ibn Mas‘ud’s codex', async () => {
    expect(await hits('reading-frame', one(sen('وفي قراءة أخرى: «وأرهم مناسكهم».', T, 'وذلك في قراءة ابن مسعود: وأرهم مناسكهم')))).toHaveLength(1);
  });
  it('passes it for a reading of the readers', async () => {
    expect(await hits('reading-frame', one(sen('وفي قراءة أخرى: «وأرنا».', T, 'وقرأ ذلك عامة قراء الكوفة: وأرنا')))).toHaveLength(0);
  });
});

describe('paraphrase-as-quote (U0)', () => {
  const T = 'tabari:1:2';
  const quote = 'خالصًا لله جل ثناؤه دون سائر ما يُعبد من دونه';
  it('fails «قال الطبري:» followed by the writer’s words', async () => {
    const h = await hits('paraphrase-as-quote', one(sen('وقال الطبري: هو خالص لله، دون كل ما يُعبد من دونه.', T, quote)));
    expect(h).toHaveLength(1);
    expect(h[0]!.message).toContain('ذكر/يرى الطبري أن');
  });
  it('passes a speaker whose words are a Quran token («فقال الملك: ⟦…⟧»), with a gloss after it', async () => {
    const q = 'أقتل من أردت قتله';
    expect(
      await hits(
        'paraphrase-as-quote',
        one(sen('فقال الملك: ⟦2:258:21-23⟧، ومعناه في التفسير الميسر: أقتل من أردت قتله، وأستبقي من أردت.', 'muyassar:2:258', q)),
      ),
    ).toHaveLength(0);
  });
  it('reads a group or a man of the Quran’s stories from the marks: he speaks in the Quran, not in the book (D92)', async () => {
    const T2 = 'tabari:2:80';
    const q = 'لن ندخل النار إلا تحلة القسم';
    const said = (text: string) => one(sen(text, T2, q));
    // a marked group, and a Quran figure, are no scholar whose words the cite must hold
    expect(await hits('paraphrase-as-quote', said('فقالت ⟦n:community:yahud⟧اليهود⟦/n⟧: لن تمسنا النار إلا أيامًا قليلة.'), withCards({}))).toHaveLength(0);
    expect(await hits('paraphrase-as-quote', said('قال ⟦n:iblis⟧إبليس⟦/n⟧: أنا خير من آدم.'), withCards({}))).toHaveLength(0);
    // the old list did not know these, and flagged them falsely
    expect(await hits('paraphrase-as-quote', said('قال ⟦n:firawn⟧فرعون⟦/n⟧: أنا ربكم.'), withCards({}))).toHaveLength(0);
    expect(await hits('paraphrase-as-quote', said('قالت ⟦n:community:bani-israil⟧بنو إسرائيل⟦/n⟧: لن نصبر.'), withCards({}))).toHaveLength(0);
    // the longest name decides: «إبراهيم النخعي» is the scholar, though «إبراهيم» the prophet is marked too
    expect(
      await hits('paraphrase-as-quote', said('دعا ⟦n:ibrahim⟧إبراهيم⟦/n⟧ لذريته، وقال ⟦n:nakhai⟧إبراهيم النخعي⟦/n⟧: هي دعوة عامة.'), withCards({})),
    ).toHaveLength(1);
    // unmarked words the old list let through are speakers now: «الكفار», «الشيطان» have no card to say otherwise
    expect(await hits('paraphrase-as-quote', said('وقال الكفار: لن تمسنا النار.'), withCards({}))).toHaveLength(1);
  });
  it('passes the same frame with the cite’s own words, and passes «ذكر الطبري أن…»', async () => {
    expect(await hits('paraphrase-as-quote', one(sen('وقال الطبري: خالصًا لله جل ثناؤه، دون سائر ما يُعبد من دونه.', T, quote)))).toHaveLength(0);
    expect(await hits('paraphrase-as-quote', one(sen('وذكر الطبري أن الحمد خالص لله دون كل معبود.', T, quote)))).toHaveLength(0);
  });
  it('allows a gloss marker, a dropped و, honorifics and Quran tokens; tells framing from paraphrase', () => {
    const c = [{ seg: T, quote: 'والهداية هاهنا: الإرشاد والتوفيق' }];
    expect(quotesVerbatim('معناه: الهداية هاهنا الإرشاد', c)).toBe('quote');
    expect(quotesVerbatim('⟦2:112:3⟧ أي: أخلص، و⟦2:112:4⟧ أي: دينه.', [{ seg: T, quote: 'بلى من أسلم: أخلص. وجهه، قال: دينه' }])).toBe('quote');
    expect(quotesVerbatim('صلى الله عليه وسلم الهداية هاهنا الإرشاد', c)).toBe('quote');
    expect(quotesVerbatim('ذكر أن الهداية هاهنا الإرشاد', c)).toBe('adapted');
    expect(quotesVerbatim('الهداية: الهداية هاهنا الإرشاد', c)).toBe('quote');
    // the clause ends at the next speaker: his words do not make this one's adapted
    expect(quotesVerbatim('هم المسلمون، وقال غيره: الهداية هاهنا الإرشاد', c)).toBe('paraphrase');
    expect(quotesVerbatim('الهداية هنا البيان', c)).toBe('paraphrase');
  });
});

describe('allah-speech (U0, D37)', () => {
  const T = 'tabari:2:35';
  it('fails Allah’s speech given in reworded text', async () => {
    expect(await hits('allah-speech', one(sen('قال الله لآدم: اسكن أنت وزوجك الجنة، وكلا من ثمارها.', T, 'يقول الله لآدم اسكن')))).toHaveLength(1);
  });
  it('passes a Quran token, a topic («قول الله تعالى يكون…:»), and a hadith qudsi framed as a hadith', async () => {
    expect(await hits('allah-speech', one(sen('قال الله تعالى: ⟦2:35:2-8⟧.', T, 'يقول الله لآدم اسكن')))).toHaveLength(0);
    expect(await hits('allah-speech', one(sen('قول الله تعالى يكون شرعيًا ويكون قدريًا: فقوله ⟦2:35:2-8⟧ شرعي.', T, 'يقول الله لآدم اسكن')))).toHaveLength(0);
    expect(await hits('allah-speech', one(sen('وفي الحديث القدسي، قال الله: «أنا عند ظن عبدي بي».', T, 'يقول الله لآدم اسكن')))).toHaveLength(0);
  });
});

describe('narrowed-power (creed)', () => {
  const T = 'tabari:2:109';
  it('fails «على ما يشاء قدير» and «على كل ما يشاء»', async () => {
    expect(await hits('narrowed-power', one(sen('إن الله على ما يشاء قدير.', T, 'إن الله على كل شيء قدير')))).toHaveLength(1);
    expect(await hits('narrowed-power', one(sen('إن الله على كل ما يشاء بهؤلاء قدير.', T, 'إن الله على كل شيء قدير')))).toHaveLength(1);
  });
  it('passes «على كل شيء قدير»', async () => {
    expect(await hits('narrowed-power', one(sen('إن الله على كل شيء قدير.', T, 'إن الله على كل شيء قدير')))).toHaveLength(0);
  });
});

describe("role-scope (al-Samarra'i: wording points only)", () => {
  const S = 'samarrai-lamasat:1:5';
  const seg = 'قدم مفعولي (نعبد) و (نستعين) لقصد الاختصاص، والمعنى، نخصك بالعبادة ونخصك بالاستعانة';
  const cite = sen('قدّم المفعول للاختصاص.', S, 'قدم مفعولي (نعبد) و (نستعين) لقصد الاختصاص');
  const at = (section: 'points' | 'lessons' | 'eloquence'): RulesContent => ({ points: [], [section]: [{ q: 'لماذا قدّم المفعول؟', sentences: [cite] }] });
  it('fails his cite in a meaning point, a lesson, the summary or a term definition', async () => {
    for (const c of [at('points'), at('lessons'), { points: [], summary: [cite] }, { points: [], terms: [{ definition: [cite] }] }])
      expect(await hits('role-scope', c, ctx({ [S]: seg }))).toHaveLength(1);
    const h = await hits('role-scope', at('points'), ctx({ [S]: seg }));
    expect(h[0]!.where).toBe('points[0].sentences[0].cites[0]');
  });
  it('passes his cite in an eloquence point, its views included, and other books anywhere', async () => {
    expect(await hits('role-scope', at('eloquence'), ctx({ [S]: seg }))).toHaveLength(0);
    const viewed: RulesContent = {
      points: [],
      eloquence: [{ q: 'لماذا؟', sentences: [], views: [{ label: 'الاختصاص', holders: ['السامرائي'], sentences: [cite] }] }],
    };
    expect(await hits('role-scope', viewed, ctx({ [S]: seg }))).toHaveLength(0);
    expect(await hits('role-scope', one(sen('قال الطبري: كذا.', 'tabari:1:5', 'كذا وكذا وكذا')))).toHaveLength(0);
  });
  it('counts him as the author of his own words: «السامرائي» as a holder needs no other support', async () => {
    const viewed = (h: string): RulesContent => ({
      points: [],
      eloquence: [{ q: 'لماذا؟', sentences: [], views: [{ label: 'الاختصاص', holders: [h], sentences: [cite] }] }],
    });
    expect(await hits('holder-unsupported', viewed('السامرائي'), withCards({ [S]: seg }))).toHaveLength(0);
    // the author is his card (D92), and only for a book he wrote
    expect(await hits('holder-unsupported', viewed('ابن كثير'), withCards({ [S]: seg }))).toHaveLength(1);
  });
  it('knows a book’s author by his card, under any name it knows: al-Muharrar’s «خالد بن سليمان المزيني», which the old list missed', async () => {
    const M = 'muharrar-asbab:2:115';
    const m = 'والذي يظهر لي والله أعلم أن سبب نزول الآية حديث ابن عمر في صلاة النافلة على الراحلة';
    const viewed = (h: string): RulesContent => ({
      points: [{ q: 'ما سبب النزول؟', sentences: [], views: [{ label: 'النافلة', holders: [h], sentences: [sen('نزلت في النافلة على الراحلة.', M, m)] }] }],
    });
    for (const h of ['المزيني', 'خالد بن سليمان المزيني']) expect(await hits('holder-unsupported', viewed(h), withCards({ [M]: m })), h).toHaveLength(0);
    expect(await hits('holder-unsupported', viewed('ابن كثير'), withCards({ [M]: m }))).toHaveLength(1);
  });
  it('derives each book’s author cards from books.ts and the cards, not a list', () => {
    const of = (b: string) => [...bookAuthors(b, PEOPLE)].toSorted();
    expect(of('tabari')).toEqual(['tabari']);
    expect(of('ibn-kathir')).toEqual(['ibn-kathir', 'yasir-committee']);
    expect(of('ibn-uthaymin-tafsir')).toEqual(['ibn-uthaymin']);
    expect(of('samarrai-lamasat')).toEqual(['samarrai']);
    expect(of('muyassar')).toEqual(['muyassar']);
    expect(of('mukhtasar')).toEqual(['mukhtasar']);
    expect(of('muharrar-asbab')).toEqual(['muzayni']);
    expect(of('daf-iham')).toEqual(['shinqiti']);
    expect(of('siraj')).toEqual(['khudayri']);
    expect(of('no-such-book')).toEqual([]);
  });
});

describe('quote-drops-attribution (a quote cut from the frame that gives it to another party)', () => {
  // the five quotes the quote screen re-cut in d56ed12, as they were before it, with their segments
  const U = (a: number) => `ibn-uthaymin:2:${a}`;
  const segs: Record<string, string> = {
    [U(178)]:
      'في الآية ردّ على طائفتين مبتدعتين ؛ وهما الخوارج، والمعتزلة ؛ لأنهم يقولون : إن فاعل الكبيرة خارج من الإيمان ؛ لكن الخوارج يصرحون بكفره ؛ والمعتزلة يقولون : إنه في منزلة بين المنزلتين : الإيمان، والكفر فلا هو كافر ؛ ولا هو بمؤمن ؛ لكن اتفق الجميع على أنه مخلد في النار.\n١٨ ومنها : أنه يجب الاتباع بالمعروف.',
    [U(187)]:
      '٣٦ ــ ومن فوائد الآية : الرد على أهل التعطيل، وغيرهم الذين يحرفون الكلم عن مواضعه في أسماء الله، وصفاته ؛ وجه ذلك أنهم لما قالوا : المراد بـ «اليد » النعمة، أو القوة ؛ والمراد بـ «الاستواء » الاستيلاء ؛ والمراد بكذا كذا - وهو خلاف ظاهر اللفظ، ولا دليل عليه - صار القرآن غير بيان للناس.',
    [U(253)]:
      'هذا هو الحق في هذه المسألة ؛ وزعمت الأشاعرة أن كلام الله عزّ وجلّ هو المعنى النفسي - أي المعنى القائم بنفسه - ؛ وأما ما يسمعه المخاطب به فهو أصوات مخلوقة خلقها الله عزّ وجلّ لتعبر عما في نفسه ؛ وقد أبطل شيخ الإسلام هذا القول من تسعين وجهاً في كتاب يسمى ب «التسعينية ».\n١٢ - ومنها : الرد على القدرية ؛ لقوله تعالى :﴿ولو شاء الله ما اقتتل﴾ ؛ لأن القدرية يقولون : إن فعل العبد ليس بمشيئة الله ؛ وإنما العبد مستقل بعمله ؛ وهذه الآية صريحة في أن أفعال الإنسان بمشيئة الله.',
    [U(272)]:
      '٤ - ومنها : الرد على القدرية ؛ لقوله تعالى :﴿ولكن الله يهدي من يشاء﴾ ؛ لأنهم يقولون :«إن العبد مستقل بعمله، ولا تعلق لمشيئة الله سبحانه وتعالى فيه ».\n٥ - ومنها : إثبات المشيئة لله تعالى.',
    'ibn-kathir:2:30':
      'وَقَالَ ابْنُ عَبَّاسٍ: إِنِّي جَاعِلٌ فِي الْأَرْضِ خَلِيفَةً، أَيْ: قَوْمًا يَخْلُفُ بَعْضُهُمْ بَعْضًا. وَأَهْلُ السُّنَّةِ يَقُولُونَ: إِنَّ الْمَلَائِكَةَ لَمْ يَعْتَرِضُوا عَلَى اللَّهِ. فَإِنْ قِيلَ: كَيْفَ عَلِمُوا ذَلِكَ؟ قُلْنَا: عَلِمُوهُ بِمَا رَأَوْا مِنْ حَالِ الْجِنِّ قَبْلَهُمْ.',
  };
  const x = ctx(segs);
  const hit = async (text: string, seg: string, quote: string) => (await hits('quote-drops-attribution', one(sen(text, seg, quote)), x)).map((i) => i.text);
  it('fails the five quotes the quote screen re-cut, though each sentence names the party: the quote is shown alone', async () => {
    const cases: [string, string, string][] = [
      ['في الآية ردّ على الخوارج والمعتزلة، تقولان: إن من فعل كبيرة خارج من الإيمان، وإنه مخلّد في النار.', U(178), 'لكن اتفق الجميع على أنه مخلد في النار'],
      [
        'وفي هذا ردّ على من يصرف أسماء الله وصفاته عن ظاهرها بلا دليل، كمن فسّر اليد بالنعمة.',
        U(187),
        'المراد بـ «اليد » النعمة، أو القوة ؛ والمراد بـ «الاستواء » الاستيلاء',
      ],
      [
        'زعمت فرقة تُسمّى الأشاعرة أن كلام الله هو المعنى القائم في نفسه.',
        U(253),
        'وأما ما يسمعه المخاطب به فهو أصوات مخلوقة خلقها الله عزّ وجلّ لتعبر عما في نفسه',
      ],
      ['وفيه ردّ على القدرية، الذين يقولون: العبد مستقل بعمله.', U(253), 'وإنما العبد مستقل بعمله'],
      ['وفي ذلك ردّ على من يزعم أن العبد مستقل بعمله.', U(272), 'إن العبد مستقل بعمله، ولا تعلق لمشيئة الله سبحانه وتعالى فيه'],
    ];
    for (const [text, seg, quote] of cases) expect(await hit(text, seg, quote), quote).toHaveLength(1);
  });
  it('passes the same quotes re-cut to keep the frame or the refutation, and the scholar’s own reply after the frame', async () => {
    const cases: [string, string, string][] = [
      [
        'وفي الآية ردّ على المعتزلة.',
        U(178),
        'والمعتزلة يقولون : إنه في منزلة بين المنزلتين : الإيمان، والكفر فلا هو كافر ؛ ولا هو بمؤمن ؛ لكن اتفق الجميع على أنه مخلد في النار',
      ],
      ['وفيه ردّ على أهل التعطيل.', U(187), 'أنهم لما قالوا : المراد بـ «اليد » النعمة، أو القوة'],
      [
        'زعمت الأشاعرة ذلك، وأبطله شيخ الإسلام.',
        U(253),
        'وأما ما يسمعه المخاطب به فهو أصوات مخلوقة خلقها الله عزّ وجلّ لتعبر عما في نفسه ؛ وقد أبطل شيخ الإسلام هذا القول',
      ],
      ['وفيه ردّ على القدرية.', U(253), 'لأن القدرية يقولون : إن فعل العبد ليس بمشيئة الله ؛ وإنما العبد مستقل بعمله'],
      ['وأفعال الإنسان بمشيئة الله.', U(253), 'وهذه الآية صريحة في أن أفعال الإنسان بمشيئة الله'],
    ];
    for (const [text, seg, quote] of cases) expect(await hit(text, seg, quote), quote).toHaveLength(0);
  });
  it('passes a quote after «قال ابن عباس:», after Ahl al-Sunna saying it, and the answer after «فإن قيل… قلنا:»', async () => {
    const K = 'ibn-kathir:2:30';
    expect(await hit('قال ابن عباس: الخليفة قوم يخلف بعضهم بعضًا.', K, 'إِنِّي جَاعِلٌ فِي الْأَرْضِ خَلِيفَةً، أَيْ: قَوْمًا يَخْلُفُ بَعْضُهُمْ بَعْضًا')).toHaveLength(0);
    expect(await hit('والملائكة لم يعترضوا على الله.', K, 'إِنَّ الْمَلَائِكَةَ لَمْ يَعْتَرِضُوا عَلَى اللَّهِ')).toHaveLength(0);
    expect(await hit('علموه بما رأوا من حال الجن قبلهم.', K, 'عَلِمُوهُ بِمَا رَأَوْا مِنْ حَالِ الْجِنِّ قَبْلَهُمْ')).toHaveLength(0);
    // an objection's words: a question or a premise the scholar accepts, measured as harmless
    expect(await hit('كيف علموا ذلك؟', K, 'كَيْفَ عَلِمُوا ذَلِكَ')).toHaveLength(0);
    // «أهل العلم فإنهم يقولون» with «أهل» cut off by the window: still their own side
    const far = {
      'ibn-uthaymin:2:150': 'وأما أهل العلم فإنهم يقولون : إن الخشية لا تكون إلا عن علم بالله وبأسمائه وصفاته وأحكامه ؛ وإنما الخوف يكون عن علم وعن غير علم',
    };
    expect(
      await hits('quote-drops-attribution', one(sen('والخوف يكون عن علم وعن غير علم.', 'ibn-uthaymin:2:150', 'وإنما الخوف يكون عن علم وعن غير علم')), ctx(far)),
    ).toHaveLength(0);
  });
  it('fails a quote followed at once by its refutation that the sentence does not carry', async () => {
    const T = 'ibn-uthaymin:2:8';
    const s = { [T]: 'ومن الناس من قال: الإيمان قول باللسان فقط. وهو إذا نطق بالشهادتين كمل إيمانه ؛ وهذا باطل بنص القرآن.' };
    const q = 'وهو إذا نطق بالشهادتين كمل إيمانه';
    expect(await hits('quote-drops-attribution', one(sen('من نطق بالشهادتين كمل إيمانه.', T, q)), ctx(s))).toHaveLength(1);
    // the writer's mark says the sentence reports the view to refute it (D92)
    const marked = { ...sen('وأبطل ابن عثيمين قول من جعل الإيمان نطقًا فقط.', T, q), refutes: true as const };
    expect(await hits('quote-drops-attribution', one(marked), ctx(s))).toHaveLength(0);
  });
  it('reads no refuting word in the sentence: only the mark turns it off (D92)', async () => {
    const T = 'ibn-uthaymin:2:8';
    const s = { [T]: 'ومن الناس من قال: الإيمان قول باللسان فقط. وهو إذا نطق بالشهادتين كمل إيمانه ؛ وهذا باطل بنص القرآن.' };
    const q = 'وهو إذا نطق بالشهادتين كمل إيمانه';
    // the old word list let this through: «ردّ» in passing, in a sentence that gives the view as the people's answer
    const passing = 'وردّ الناس على هذا فقالوا: من نطق بالشهادتين كمل إيمانه.';
    expect(await hits('quote-drops-attribution', one(sen(passing, T, q)), ctx(s))).toHaveLength(1);
    // and flagged a refutation in words it did not know («فاسد»): the mark says it
    const fasid = { ...sen('وهو قول فاسد عند ابن عثيمين: أن من نطق بالشهادتين كمل إيمانه.', T, q), refutes: true as const };
    expect(await hits('quote-drops-attribution', one(fasid), ctx(s))).toHaveLength(0);
  });
  it('is a warning', async () => {
    const r = await run(one(sen('وفي ذلك ردّ على من يزعم ذلك.', U(272), 'إن العبد مستقل بعمله')), x);
    expect(r.filter((i) => i.rule === 'quote-drops-attribution').map((i) => i.level)).toEqual(['warning']);
  });
});

describe('attribute-tawil (D64: the Salaf creed in our own words)', () => {
  it('fails a figure of speech, استولى for استوى and an attribute given as its effect', () => {
    for (const [s, key] of [
      ['وهذا مجاز عن قربه من عباده.', undefined],
      ['وذكر الله اليد مجازًا.', undefined],
      ['وفي الآية استعارة، فشبّه الهدى بالنور.', undefined],
      ['وقوله ⟦5:64:9-11⟧ كناية عن الكرم.', undefined],
      ['ومعنى ⟦7:54:12-14⟧ في الآية: استولى عليه.', undefined],
      ['فسّر ابن كثير الاستواء بالاستيلاء.', undefined],
      ['وهو العلي علو مكانة لا علو مكان.', undefined],
      ['ويد الله: قدرته.', undefined],
      ['فاليد في قوله ⟦38:75:7-8⟧ بمعنى النعمة.', undefined],
      ['ورحمة الله: إرادة الإنعام على عباده.', undefined],
      ['وغضب الله: الانتقام ممن عصاه.', undefined],
      ['ومحبة الله للمتقين: ثوابه لهم.', undefined],
      ['والوجه في قوله ⟦55:27:1-3⟧: الذات.', undefined],
      ['وأن الله لا يستحيي، أي: لا يترك ضرب المثل.', undefined],
      ['ينزل ربنا كل ليلة إلى السماء الدنيا، أي: ينزل أمره.', undefined],
      ['ما ينتظرون إلا أن يأتيهم أمر الله يوم القيامة.', '2:210'],
      ['هل ينتظرون إلا أن يأتيهم الله ⟦2:210:7-10⟧، أي: يأتي عذابه.', undefined],
      ['وقوله ⟦20:5⟧ تمثيل لعظمته.', undefined],
    ] as const)
      expect(attributeTawil(s, key), s).not.toBeNull();
  });
  it('passes the Salaf wording, and the same words where they are not an attribute', () => {
    for (const [s, key] of [
      // 2:210 and 2:255 as written now
      ['يأتي الله يوم القيامة للفصل بين عباده إتيانًا حقيقيًا يليق بجلاله، لا تُعلم كيفيته ولا يُسأل عنها، كسائر صفاته.', '2:210'],
      ['فما أضافه الله إلى نفسه فهو إتيانه بنفسه، وما أضافه إلى أمره فهو إتيان أمره، لأن الصفات لا يُثبت منها إلا ما ورد.', '2:210'],
      ['لا تعارض بين إتيان الله وإتيان أمره', '2:210'],
      ['أي: له العلو على جميع خلقه: فهو العلي بذاته فوق عرشه، والعلي بقهره لجميع المخلوقات، والعلي بقدره لكمال صفاته.', '2:255'],
      ['الكرسي عند عامة أهل السنة والجماعة موضع قدمي الله عز وجل، ولا يعلم كيفيته إلا الله.', '2:255'],
      // المعية: Ibn Kathir's own wording
      ['وهو معكم بعلمه أينما كنتم، وهو فوق عرشه.', undefined],
      // not an attribute
      ['كانت عكاظ ومجنّة وذو المجاز أسواقًا في الجاهلية.', undefined],
      ['ومجازاة كل أحد بعمله.', undefined],
      ['فإن الله شاكر له تطوّعه فمجازيه به.', undefined],
      ['ومنه استيلاء الكفار عليها، وإقامتهم شعائر الكفر.', undefined],
      ['ولما استولى عليهم طلب الربا ذهبت عقولهم.', undefined],
      ['وقتل داود جالوت بيده، لشجاعته وقوته.', undefined],
      ['حتى يأتي أمره، فأمرهم بالعفو والصفح.', '2:109'],
      ['من غير تكييف ولا تمثيل، أي: من غير أن تُشبَّه بصفات المخلوقين.', undefined],
      ['ورجّح الطبري أنه تخييل، أي يُري الشيءَ على غير حقيقته.', undefined],
      ['ينزل الملك بالوحي على النبي ﷺ.', undefined],
      ['وليس في هذا تمثيل، أي تشبيه لكلام الله بكلام خلقه.', undefined],
      // a negation affirms the Salaf position; a refuted group
      ['وكلامه صفة حقيقية، ليس فيه تمثيل لكلام خلقه.', undefined],
      ['والاستواء على حقيقته، ليس مجازًا.', undefined],
      ['وليس في الآية استعارة، فاليد يد حقيقية تليق بالله.', undefined],
      ['وهذا ليس كناية عن القدرة، بل هو إثبات اليد لله.', undefined],
      ['ويُثبت أهل السنة لله ما أثبته لنفسه بلا تمثيل وتخييل.', undefined],
      ['يثبتون صفات الله من غير تكييف ولا تمثيل، ولا تماثل بينه وبين خلقه، بلا تشبيه.', undefined],
    ] as const)
      expect(attributeTawil(s, key), s).toBeNull();
  });
  it('reads no word as a refutation: a refuted view is flagged, and «من غير تحريف» does not turn the check off (D92)', () => {
    for (const s of ['وأوّلها الأشاعرة بالقدرة، فقالوا: يد الله: قدرته، وهذا باطل.', 'ويد الله: قدرته، من غير تحريف.', 'والصحيح أن غضب الله: العقوبة.'])
      expect(attributeTawil(s), s).not.toBeNull();
  });
  it('passes a sentence the writer marked as refuting the view (`refutes`), and only that one', async () => {
    const refuting = 'من جعل المراد بإتيان الله إتيانَ أمره فقد حرّف الكلام عن مواضعه، وصرفه عن ظاهره بلا دليل.';
    const c: RulesContent = {
      key: '2:210',
      points: [
        {
          q: 'هل يأتي الله يوم القيامة؟',
          sentences: [
            { ...sen(refuting, 'ibn-uthaymin:2:210', 'فقد حرف الكلم عن مواضعه'), refutes: true },
            sen(refuting, 'ibn-uthaymin:2:210', 'فقد حرف الكلم عن مواضعه'),
          ],
        },
      ],
    };
    const r = (await run(c)).filter((i) => i.rule === 'attribute-tawil');
    expect(r.map((i) => i.where)).toEqual(['points[0].sentences[1]']);
  });
  it('is an error through the gate, on sentences, labels and word meanings, never on a quote', async () => {
    const c: RulesContent = {
      key: '2:210',
      points: [
        {
          q: 'ما معنى ⟦2:210:5-7⟧؟',
          sentences: [sen('أي: يأتيهم أمر الله.', 'tabari:2:210', 'يأتيهم أمر الله')],
          views: [{ label: 'يد الله: نعمته', holders: [], sentences: [sen('وقال الطبري: «يأتيهم أمر الله».', 'tabari:2:210', 'يأتيهم أمر الله')] }],
        },
      ],
      hardWords: [{ text: 'يَدُ اللَّهِ', gloss: 'قدرته' }],
    };
    const r = (await run(c)).filter((i) => i.rule === 'attribute-tawil');
    expect(r.map((i) => [i.where, i.level])).toEqual([
      ['points[0].sentences[0]', 'error'],
      ['points[0].views[0].label', 'error'],
      ['hardWords[0].gloss', 'error'],
    ]);
  });
});

describe('count-said-twice: a disagreement\u2019s framing never restates the count its tag shows', () => {
  it('finds the count in Tibyan\u2019s own words', () => {
    expect(viewCount('للعلماء فيه قولان، ورجّح الطبري أن له أصلًا.')).toBe('قولان');
    expect(viewCount('اختلف المفسرون في معنى الاسمين على ثلاثة أقوال، ورجّح الطبري…')).toBe('ثلاثه اقوال');
    expect(viewCount('ذكر الطبري لذلك معنيين.')).toBe('معنيين');
    expect(viewCount('وفي ذلك أكثر من قول.')).toBe('اكثر من قول');
    expect(viewCount('اختلف المفسرون في معنى هذه الحروف على أقوال كثيرة.')).toBe('اقوال كثيره');
  });
  it('passes a count inside a quote, and sentences with no count', () => {
    expect(viewCount('وقال الطبري: «اختلف أهل التأويل في ذلك على قولين».')).toBeNull();
    expect(viewCount('ورجّح الطبري أن المراد بها الجماعة.')).toBeNull();
    expect(viewCount('وهذا قول أكثر العلماء.')).toBeNull();
  });
  const unit = (views: number, unnamed?: 'm') =>
    ({
      points: [
        {
          q: 'ما معنى ⟦1:1:1⟧؟',
          kind: 'disagreement',
          ...(unnamed ? { unnamed } : {}),
          sentences: [{ text: 'للعلماء فيه قولان، ورجّح الطبري الأول.', cites: [] }],
          views: Array.from({ length: views }, (_, i) => ({ label: `قول ${i}`, holders: [], sentences: [] })),
        },
      ],
    }) as unknown as RulesContent;
  const counted = async (c: RulesContent) => (await run(c)).filter((x) => x.rule === 'count-said-twice');
  it('warns only on a unit with views, and not on an unnamed person\u2019s point', async () => {
    expect((await counted(unit(2))).map((x) => [x.where, x.level])).toEqual([['points[0].sentences[0]', 'warning']]);
    expect(await counted(unit(0))).toEqual([]);
    expect(await counted(unit(2, 'm'))).toEqual([]);
  });
});

describe('heading-judgment: a heading that states a ruling or verdict says it from its own quotes', () => {
  it('passes a stated judgment its quotes say, in any of the words the scholars use for it', () => {
    expect(unbackedJudgments('تحريم إتيان المرأة في دبرها', ['فلا يحل له أن يأتيها في دبرها'])).toEqual([]);
    expect(unbackedJudgments('تعلّم السحر كفر', ['وتعلم السحر وتعليمه كفر'])).toEqual([]);
    expect(unbackedJudgments('الكافر يخلد في النار', ['فأولئك أصحاب النار هم فيها خالدون أبدا'])).toEqual([]);
    expect(unbackedJudgments('جواز التعاون على الخير', ['ولا بأس أن يتعاونا'])).toEqual([]);
  });
  it('fails a stated judgment no quote says, and names it', () => {
    expect(unbackedJudgments('إخفاء العلم بلا ثمن كبيرة من الكبائر', ['ومن فوائد الآية: تحريم كتمان العلم'])).toEqual(['major sin («كبيره»)']);
    expect(unbackedJudgments('لا يصح الزواج إلا برضا الطرفين', ['ومنها أنه لا بد من رضا الزوجين'])).toEqual(['invalid («لا يصح»)']);
  });
  it('reads only what a heading states: never a question, people named by what they are, or a quoted phrase', () => {
    expect(unbackedJudgments('هل يكفر الساحر؟', ['قصة'])).toEqual([]);
    expect(unbackedJudgments('حرص الكفار على ردّ المسلمين عن دينهم', ['قصة'])).toEqual([]);
    expect(unbackedJudgments('يودّون الكفر للمسلمين', ['قصة'])).toEqual([]);
    expect(unbackedJudgments('معنى «لا جناح» في ⟦2:158:9-10⟧', ['قصة'])).toEqual([]);
  });
  it('runs on headings and view labels, each against its own quotes', async () => {
    const said = (quote: string) => [{ text: 'جملة.', cites: [{ seg: 'saadi:2:1', quote }] }];
    const r = await run({
      key: '2:1',
      points: [],
      lessons: [
        { q: 'تحريم الربا', kind: 'ruling', sentences: said('فالربا محرم') },
        { q: 'وجوب الوفاء بالعهد', kind: 'ruling', sentences: said('الوفاء بالعهد من صفات المؤمنين') },
        {
          q: 'ما حكم السحر؟',
          kind: 'disagreement',
          sentences: [],
          views: [
            { label: 'كفر', holders: [], sentences: said('السحر كفر') },
            { label: 'كبيرة من الكبائر', holders: [], sentences: said('السحر محرم') },
          ],
        },
      ],
    } as never);
    expect(r.filter((i) => i.rule === 'heading-judgment').map((i) => [i.where, i.level])).toEqual([
      ['lessons[1].q', 'error'],
      ['lessons[2].views[1].label', 'error'],
    ]);
  });
});

describe('device-named: a style label shows only where a quote of its point names the style', () => {
  it('passes a label its quote names, in any of the words the books use for it', () => {
    expect(unnamedDevices(['hasr'], ['وقدم المفعول على عامله ؛ لإفادة الحصر'])).toEqual([]);
    expect(unnamedDevices(['hasr'], ['يفيد الاختصاص'])).toEqual([]);
    expect(unnamedDevices(['tawkid'], ['وهذا من باب التوكيد'])).toEqual([]);
    expect(unnamedDevices(['tarif'], ['ونكّر ﴿حياة﴾ ليفيد أنهم حريصون على أي حياة كانت'])).toEqual([]);
    expect(unnamedDevices(['udul'], ['ولكنه أتى بصيغة الماضي لتحقق وقوعه'])).toEqual([]);
  });
  it('fails a label no quote names, and leaves the two that name the question, not the scholar\u2019s term', () => {
    expect(unnamedDevices(['itnab', 'hasr'], ['فذكر العلماء بعد ذلك معنى الآية'])).toEqual(['itnab', 'hasr']);
    expect(unnamedDevices(['khatm', 'ikhtiyar'], ['قصة'])).toEqual([]);
  });
  it('runs on eloquence points, and holds «مناسبة ختام الآية» to the verse\u2019s last words', async () => {
    const said = (quote: string) => [{ text: 'جملة.', cites: [{ seg: 'ibn-uthaymin:2:40', quote }] }];
    const at = { ...ctx({}), verseWords: quranWords('2:40') };
    const n = quranWords('2:40').length;
    const r = await run(
      {
        key: '2:40',
        points: [],
        eloquence: [
          { q: 'لماذا قدّم ⟦2:40:12⟧؟', kind: 'eloquence', device: ['taqdim', 'hasr'], sentences: said('قدم المفعول للاهتمام') },
          { q: `لماذا خُتمت الآية بـ⟦2:40:${n - 1}-${n}⟧؟`, kind: 'eloquence', device: ['khatm'], sentences: said('قصة') },
          { q: 'لماذا قال ⟦2:40:1-2⟧؟', kind: 'eloquence', device: ['khatm'], sentences: said('قصة') },
          { q: 'لماذا خُتمت الآية بذكر الرهبة؟', kind: 'eloquence', device: ['khatm'], sentences: said('قصة') },
        ],
      } as never,
      at,
    );
    expect(r.filter((i) => i.rule === 'device-named').map((i) => [i.where, i.level, i.message.split(' ')[2]])).toEqual([
      ['eloquence[0].device', 'error', '`hasr`'],
      ['eloquence[2].device', 'error', '`khatm`'],
    ]);
  });
});

describe('refutes-unmarked: a sentence that reports a view to say it is wrong carries the mark', () => {
  it('finds a refuted party or its claim, and Tibyan\u2019s words saying it is wrong', () => {
    expect(reportedToRefute('وفي هذا ردّ على ⟦t:jabriyya⟧الجبرية⟦/t⟧، وهم الذين يقولون: إن الله مجبر العبد على عمله.')).toBe('الجبريه … رد علي');
    expect(reportedToRefute('لا حجة في الآية لمن زعم أن العبد مجبر على عمله.')).toBe('لمن زعم … لا حجه');
    expect(reportedToRefute('ونقل ابن كثير أن من زعم من الجهلة أن في القرآن ما لا معنى له فقد أخطأ.')).toBe('من زعم … اخطا');
    expect(reportedToRefute('وأخطؤوا حين قالوا ذلك، وزعموا أنه حق لهم على الله.')).toBe('وزعموا … واخطووا');
  });
  it('passes the verse\u2019s own story, a verdict on no party, a party with no verdict, and a quote', () => {
    expect(reportedToRefute('أي: ثم يزعمون أن ما كتبوه من عند الله، كذبًا على الله وافتراءً عليه.')).toBeNull();
    expect(reportedToRefute('من قال قولًا باطلًا ثم تبيّن له أنه باطل، وجب عليه أن يبيّن ذلك للناس.')).toBeNull();
    expect(reportedToRefute('و⟦t:ahl-al-sunna-wal-jamaa⟧أهل السنة⟦/t⟧ يثبتون للإنسان إرادة وقدرة.')).toBeNull();
    expect(reportedToRefute('وقال الطبري: «وزعمت القدرية أن ذلك باطل».')).toBeNull();
  });
  const one = (refutes: boolean, inView: boolean) => {
    const s = { text: 'وفي هذا ردّ على الجبرية الذين يقولون إن العبد مجبر.', cites: [], ...(refutes ? { refutes: true } : {}) };
    return {
      points: [
        inView
          ? { q: 'ما معنى ⟦1:1:1⟧؟', kind: 'disagreement', sentences: [], views: [{ label: 'قول', holders: [], sentences: [s] }] }
          : { q: 'ما معنى ⟦1:1:1⟧؟', kind: 'meaning', sentences: [s] },
      ],
    } as unknown as RulesContent;
  };
  const unmarked = async (c: RulesContent) => (await run(c)).filter((x) => x.rule === 'refutes-unmarked');
  it('warns on an unmarked sentence, never on a marked one or a view\u2019s own', async () => {
    expect((await unmarked(one(false, false))).map((x) => [x.where, x.level])).toEqual([['points[0].sentences[0]', 'warning']]);
    expect(await unmarked(one(true, false))).toEqual([]);
    expect(await unmarked(one(false, true))).toEqual([]);
  });
});

describe('plain wording: short-book-name, book-logic, vague-label (plain.md)', () => {
  it('fails a bare «الميسر» or «اليسير» named as a book, and passes the full names, the gambling of 2:219 and «الشيء اليسير»', () => {
    for (const s of [
      'وعند الطبري والميسر أن إبراهيم ويعقوب قالا لأبنائهما جميعًا.',
      'وفسّره أبو العالية بأمة محمد ﷺ، وجاء في «الميسر»: في هذه الأمة.',
      'وذكر الميسر أنها حياة خاصة بهم في قبورهم.',
      'وعند اليسير أن المعنى: ليظهر ما علمه الله.',
      'وفي «اليسير»: أي إن كانوا يعلمون فضل الصوم.',
    ])
      expect(shortBookName(s), s).not.toBeNull();
    for (const s of [
      'وعند الطبري و«التفسير الميسر» أن إبراهيم ويعقوب قالا لأبنائهما جميعًا.',
      'وفسّره الطبري والتفسير الميسر بالصبر.',
      'وبهذا فسّره السعدي، وهو قول للتفسير الميسر أيضًا.',
      'وأخذ بالتفسير الميسر في ذلك.',
      'فالتفسير الميسر يجعله خطابًا لليهود.',
      'وفي «اليسير في اختصار تفسير ابن كثير»: أي إن كانوا يعلمون.',
      'سأل الصحابة النبيَّ ﷺ عن حكم الخمر والميسر، وهو القمار، فأمره الله أن يجيبهم: ⟦2:219:6-14⟧.',
      'وإثم الميسر أنه يشغل عن ذكر الله وعن الصلاة.',
      'وسُئل القاسم بن محمد عن الشطرنج: أهو من الميسر؟',
      'وذكره صاحب «الميسر في غريب القرآن» في معنى الكلمة.',
      'والعمل اليسير يُضاعَف عشرة أضعاف.',
      'وهو الذي يقبل من عباده اليسير من العمل.',
      // al-Sa'di at 2:232: Allah, the One who makes it easy, not the book
      'فليمتثل أمر الله العالم بمصالح عباده، المريد لها، القادر عليها، الميسّر لها.',
      'والله هو الميسّر لهم ما يعجزون عنه.',
      'وهو الميسر لكم كل خير.',
    ])
      expect(shortBookName(s), s).toBeNull();
    expect(shortBookName('وعند الميسر لهذه الآية معنى آخر.')).not.toBeNull();
  });
  it('fails the book’s compressed reasoning (1:2 before the plain pass), and passes a side, kin or place', () => {
    // 1:2 points[1] as it was before 4ee3532
    expect(bookLogic('والصحيح عند ابن كثير أن كلًّا من الحمد والشكر أوسع من الآخر من جهة.')).toBe('من جهه');
    expect(bookLogic('للعلماء في ذلك ثلاثة أقوال: فرجّح الطبري أن الحمد والشكر بمعنى واحد، ورأى ابن كثير بعد التدقيق أن كلًّا منهما أوسع من الآخر من جهة.')).toBe(
      'بعد التدقيق',
    );
    for (const s of [
      'والعبادة أعمّ من الاستعانة، لأن الاستعانة داخلة فيها.',
      'الدين من حيث الأجل ثلاثة أنواع.',
      'وقد يكون ذلك باعتبار الفطرة.',
      'والتحقيق أن الحمد غير الشكر.',
      'وأصل الكلام صفة لازمة لله.',
      'لكن الشر من جهة أن الله أوجده خير.',
    ])
      expect(bookLogic(s), s).not.toBeNull();
    for (const s of [
      'وهما جبلان صغيران قرب الكعبة من جهة الشرق.',
      'أي أقاربه الرجال من جهة أبيه، كالأخ والعم.',
      'فينقلها من جهة إلى جهة.',
      'ويوصلهم إلى مصالحهم من حيث لا يشعرون.',
      'وقال ابن كثير: «فالحمد أعم من حيث المتعلقات».',
      'ومعنى ⟦2:222:15-17⟧ عند الطبري: من الطهر.',
    ])
      expect(bookLogic(s), s).toBeNull();
  });
  it('fails a label or heading that only names a category, and passes one that says the answer', () => {
    for (const [s, view] of [
      ['كلٌّ منهما أوسع من الآخر من جهة', true],
      ['كلٌّ منهما أوسع من الآخر في شيء', true],
      ['فيه تفصيل', false],
      ['بينهما فرق', true],
      ['لكل منهما معنى يناسبه', true],
      ['الخلاف في يوم الحج', true],
    ] as const)
      expect(vagueLabel(s, view), s).toBe(true);
    for (const [s, view] of [
      ['بينهما فرق: الحمد بالكلام وحده، والشكر بالكلام والعمل والقلب', true],
      ['ما الفرق بين الخشية والخوف؟', false],
      ['الخلاف بين الناس واقع، وليس رحمة', false],
      ['كل منهما ستر لصاحبه عن أعين الناس', true],
    ] as const)
      expect(vagueLabel(s, view), s).toBe(false);
  });
  it('warns through the gate on sentences and labels, never on a cite’s quote', async () => {
    const c: RulesContent = {
      points: [
        {
          q: 'هل الحمد هو الشكر؟',
          sentences: [sen('وعند الميسر أن الحمد غير الشكر.', 'muyassar:1:2', 'الحمد من جهة')],
          views: [{ label: 'كلٌّ منهما أوسع من الآخر من جهة', holders: [], sentences: [sen('والحمد أعم من الشكر.', 'ibn-kathir:1:2', 'من جهة')] }],
        },
      ],
    };
    const r = await run(c);
    expect(r.filter((i) => ['short-book-name', 'book-logic', 'vague-label'].includes(i.rule)).map((i) => [i.rule, i.where, i.level])).toEqual([
      ['short-book-name', 'points[0].sentences[0]', 'warning'],
      ['book-logic', 'points[0].views[0].sentences[0]', 'warning'],
      ['book-logic', 'points[0].views[0].label', 'warning'],
      ['vague-label', 'points[0].views[0].label', 'warning'],
    ]);
  });
});

describe("quoted-source (al-Samarra'i quoting other books)", () => {
  const S = 'samarrai-lamasat:1:2';
  const seg =
    'جاء في تفسير الرازي: "إن المدح قد يحصل للحي ولغير الحي، فثبت أن المدح أعم من الحمد".\nوبذا علمنا من قوله أن الله حي، له الصفات الحسنى والفعل الجميل، فحمدناه على صفاته.';
  const elo = (quote: string): RulesContent => ({ points: [], eloquence: [{ q: 'لماذا الحمد لا المدح؟', sentences: [sen('ذكر السامرائي أن…', S, quote)] }] });
  it('fails a cite of words he quotes from another book', async () => {
    const h = await hits('quoted-source', elo('إن المدح قد يحصل للحي ولغير الحي'), ctx({ [S]: seg }));
    expect(h).toHaveLength(1);
    expect(h[0]!.text).toContain('المدح أعم من الحمد');
  });
  it('passes a cite of his own words after the quotation closes', async () => {
    expect(await hits('quoted-source', elo('وبذا علمنا من قوله أن الله حي'), ctx({ [S]: seg }))).toHaveLength(0);
  });
  it('finds quoted spans, closed or left open to the paragraph end', () => {
    expect(quotedSpans('قال: «كذا» وقلت').map(([a, b]) => 'قال: «كذا» وقلت'.slice(a, b))).toEqual(['«كذا»']);
    const open = 'جاء في الكشاف: "كذا وكذا\nثم قال هو';
    expect(quotedSpans(open).map(([a, b]) => open.slice(a, b))).toEqual(['"كذا وكذا']);
    // a quote over two paragraphs ends at its closing mark, but never across a «…» cut
    const long = 'جاء في روح المعاني: «أولها كذا\nوثانيها كذا» ثم قال';
    expect(quotedSpans(long).map(([a, b]) => long.slice(a, b))).toEqual(['«أولها كذا\nوثانيها كذا»']);
    const straight = 'فقال: "إن كذا\nوالنكتة: "أن كذا على نعبد".\nوقد تقول: "كذا" ثم';
    expect(quotedSpans(straight).map(([a, b]) => straight.slice(a, b))).toEqual(['"إن كذا\nوالنكتة: "أن كذا على نعبد"', '"كذا"']);
    const unclosed = 'جاء في الكشاف: "كذا وكذا\nثم قلت أنا كلامًا طويلًا في المعنى نفسه: "أحمد الله" وغيره';
    expect(quotedSpans(unclosed).map(([a, b]) => unclosed.slice(a, b))).toEqual(['"كذا وكذا', '"أحمد الله"']);
    const cut = 'قال: «أولها كذا\n…\nوثانيها كذا» ثم';
    expect(quotedSpans(cut).map(([a, b]) => cut.slice(a, b))[0]).toBe('«أولها كذا');
  });
});

describe("excluded-author (class A) in al-Samarra'i", () => {
  const S = 'samarrai-asila:2:17';
  const seg =
    'جاء في (الكشاف): وإنما شبهت حالهم بحال المستوقد لأن النار تضيء ما حولها ثم تطفأ.\nوهذا هو التشبيه التمثيلي في رأيي، فإن المشبه هيئة منتزعة من متعدد.';
  const elo = (quote: string): RulesContent => ({ points: [], eloquence: [{ q: 'لماذا شبههم بالمستوقد؟', sentences: [sen('ذكر السامرائي أن…', S, quote)] }] });
  it('fails a cite of words his book gives to al-Kashshaf, even unquoted', async () => {
    expect(await hits('excluded-author', elo('شبهت حالهم بحال المستوقد'), ctx({ [S]: seg }))).toHaveLength(1);
  });
  it('passes a cite of his own words in the next paragraph', async () => {
    expect(await hits('excluded-author', elo('المشبه هيئة منتزعة من متعدد'), ctx({ [S]: seg }))).toHaveLength(0);
  });
});

describe("role-scope (al-Shinqiti's «دفع إيهام الاضطراب»: its own points only)", () => {
  const S = 'daf-iham:2:46';
  const seg = 'لا منافاة بينهما لأن الظن في هذه الآية بمعنى اليقين، والعرب تطلق الظن على اليقين';
  const cite = sen('وجمع الشنقيطي بينهما بأن الظن هنا يقين.', S, 'لأن الظن في هذه الآية بمعنى اليقين');
  it('passes his cite in a meaning point', async () => {
    expect(await hits('role-scope', one(cite), ctx({ [S]: seg }))).toHaveLength(0);
  });
  it('fails his cite in the summary or a connection note', async () => {
    expect(await hits('role-scope', { points: [], summary: [cite] }, ctx({ [S]: seg }))).toHaveLength(1);
    const linked = { points: [], connections: { verses: [{ key: '10:36', note: cite }] } } as unknown as RulesContent;
    expect(await hits('role-scope', linked, ctx({ [S]: seg }))).toHaveLength(1);
  });
});

describe("role-scope (Ibn 'Uthaymin's «التفسير»: never the summary or a definition)", () => {
  const S = 'ibn-uthaymin-tafsir:2:43';
  const seg = 'وسمي بذل المال زكاة لأنه يزكي النفس ويطهرها من الأخلاق الرذيلة';
  const cite = sen('سُمّي زكاة لأنه يزكّي النفس.', S, 'لأنه يزكي النفس ويطهرها من الأخلاق الرذيلة');
  it('passes his cite in an eloquence point', async () => {
    expect(await hits('role-scope', { points: [], eloquence: [{ q: 'لماذا سُمّي زكاة؟', sentences: [cite] }] }, ctx({ [S]: seg }))).toHaveLength(0);
  });
  it('fails his cite in the summary or a term definition', async () => {
    expect(await hits('role-scope', { points: [], summary: [cite] }, ctx({ [S]: seg }))).toHaveLength(1);
    expect(await hits('role-scope', { points: [], terms: [{ definition: [cite] }] } as RulesContent, ctx({ [S]: seg }))).toHaveLength(1);
  });
});

const reason = (seg: string): RulesContent => ({
  points: [{ q: 'ما سبب نزول الآية؟', kind: 'reason', sentences: [{ text: 'نزلت في الأنصار.', cites: [{ seg, quote: 'نزلت في الأنصار' }] }] }],
});
describe('reason-source', () => {
  it('fails a reason point that cites no muharrar-asbab segment', async () => {
    const h = await hits('reason-source', reason('tabari:2:189'));
    expect(h).toHaveLength(1);
    expect(h[0]!.where).toBe('points[0]');
    expect(h[0]!.level).toBe('error');
  });
  it('passes a reason point citing al-Muharrar, and any other kind without it', async () => {
    expect(await hits('reason-source', reason('muharrar-asbab:s:a'))).toHaveLength(0);
    expect(await hits('reason-source', one(sen('نزلت في الأنصار.', 'tabari:2:189', 'نزلت في الأنصار')))).toHaveLength(0);
  });
});

describe('hadith-uncollected', () => {
  it('warns on a sound report with no collection named', () => {
    expect(uncollectedReport('وفي حديث صحيح أيضًا: «إن الله ليُملي للظالم حتى إذا أخذه لم يُفلته».')).toBe('وفي حديث صحيح');
    expect(uncollectedReport('وقد عفا الله عن المسلمين في حديث النفس ما لم يتبعها كلام أو عمل، كما ثبت عن النبي ﷺ.')).toBe('ثبت عن النبي');
    expect(uncollectedReport('لكن صحّ عن النبي ﷺ أنه قال: «إذا مات الإنسان انقطع عمله إلا من ثلاثة».')).toBe('صح عن النبي');
    expect(uncollectedReport('وجاءت أخبار كثيرة عن النبي ﷺ بذلك.')).toBe('وجاءت اخبار كثيره');
  });
  it('warns on the book\u2019s bare «في الصحيح», which names no book the reader knows', () => {
    expect(uncollectedReport('وفي الصحيح عن عائشة رضي الله عنها أنها كانت تشرب وهي حائض.')).toBe('وفي الصحيح');
    expect(uncollectedReport('وقد ثبت في الصحيح أن ابن عمر كان ينام في المسجد.')).toBe('ثبت في الصحيح');
    expect(uncollectedReport('وذكر ابن كثير أنه يُستدل له بما ثبت في الصحيح من قول النبي ﷺ: «…».')).toBe('ثبت في الصحيح');
    expect(uncollectedReport('وفي الصحيح أيضًا: «إن الله ليُملي للظالم».')).toBe('وفي الصحيح');
    expect(uncollectedReport('وتُسمّى «الرقية»؛ لحديث أبي سعيد في الصحيح حين رقى بها رجلًا.')).toBe('في الصحيح');
    expect(uncollectedReport('ومعناها القراءة، كما في الصحيح عن ابن عباس.')).toBe('في الصحيح');
    expect(uncollectedReport('وهذا ثابت في الصحيح.')).toBe('في الصحيح');
  });
  it('passes «في صحيحي البخاري ومسلم», «في صحيحه» after a collection, and «الصحيح» meaning the correct view', () => {
    expect(uncollectedReport('وفي صحيحي البخاري ومسلم عن أنس أن رسول الله ﷺ قال: «تسحّروا».')).toBeNull();
    expect(uncollectedReport('وفي الصحيحين عن أبي هريرة أن النبي ﷺ قال: «…».')).toBeNull();
    expect(uncollectedReport('وهذا هو الصحيح عند ابن عثيمين.')).toBeNull();
    expect(uncollectedReport('والقول الصحيح في الصحيح من الأقوال أنه عام.')).toBeNull();
    expect(uncollectedReport('يسلّم بعد كل ركعتين، في الصحيح عند ابن كثير.')).toBeNull();
    expect(uncollectedReport('وهو في الصحيح من القولين واجب.')).toBeNull();
  });
  it('passes a named collection, a condition and a denial', () => {
    expect(uncollectedReport('وثبت عن النبي ﷺ أنه قال: «ما نقصت صدقة من مال»، رواه مسلم.')).toBeNull();
    expect(uncollectedReport('وفي حديث صحيح رواه البخاري أن النبي ﷺ شرب في السفر.')).toBeNull();
    expect(uncollectedReport('فإن صحّ عن النبي ﷺ في معناها شيء أُخذ به.')).toBeNull();
    expect(uncollectedReport('لأنه ليس فيها حديث صحيح عن النبي ﷺ متصل الإسناد.')).toBeNull();
  });
  it('is a warning', async () => {
    const h = await hits('hadith-uncollected', one({ text: 'كما ثبت عن النبي ﷺ.', cites: [] }));
    expect(h.map((i) => i.level)).toEqual(['warning']);
  });
});

const words = (n: number) => Array.from({ length: n }, () => 'كلمة').join(' ') + '.';
describe('too-long', () => {
  it('counts a Quran token as one word and term markup as none', () => {
    expect(wordCount('⟦t:subhan⟧سبحان⟦/t⟧ تسبيح ⟦2:32:1-3⟧ وتنزيه.')).toBe(4);
  });
  it('warns on a sentence over 35 words, a lesson over 60, a view over 80, a summary over 5 sentences or 110 words, with the counts', async () => {
    const c: RulesContent = {
      summary: Array.from({ length: 6 }, () => ({ text: words(20), cites: [] })),
      points: [
        {
          q: 'س؟',
          sentences: [{ text: words(36), cites: [] }],
          views: [{ label: 'ل', holders: [], sentences: [0, 1, 2].map(() => ({ text: words(30), cites: [] })) }],
        },
      ],
      lessons: [{ q: 'درس', sentences: [0, 1].map(() => ({ text: words(31), cites: [] })) }],
    };
    const m = (await hits('too-long', c)).map((i) => `${i.where}: ${i.message}`);
    expect(m).toContain('summary: the summary has 6 sentences and 120 words (at most 5 and 110): keep the core meaning, leave the rest to the points');
    expect(m).toContain('points[0].sentences[0]: a sentence of 36 words (at most 35): split it');
    expect(m).toContain('points[0].views[0]: a view of 90 words (at most 80): keep the view and its proof, drop the rest');
    expect(m).toContain('lessons[0]: a lesson of 62 words (at most 60): keep the lesson, drop the rest');
  });
  it('passes text at the limits', async () => {
    const c: RulesContent = {
      summary: Array.from({ length: 5 }, () => ({ text: words(22), cites: [] })),
      points: [{ q: 'س؟', sentences: [{ text: words(35), cites: [] }] }],
      lessons: [{ q: 'درس', sentences: [0, 1].map(() => ({ text: words(30), cites: [] })) }],
    };
    expect(await hits('too-long', c)).toHaveLength(0);
  });
});

describe('second-person and first-person', () => {
  it('warns on second person in the app’s own words', () => {
    expect(secondPerson('ليس هناك إلا حق وباطل، وهكذا تجد الأمر إذا تأملت القرآن والسنة.')).toBe('تجد');
    expect(secondPerson('المعاصي ظلم للنفوس؛ لأن النفس أمانة عندك، فيجب عليك أن ترعاها.')).toBe('فيجب عليك');
    expect(secondPerson('ولا يكادون يذكرون ما شاءه إلا إذا كان أمرًا عظيمًا، كقولك: «لو شاء أن يبني قصرًا لفعل».')).toBe('كقولك');
    expect(secondPerson('واعلموا أنكم ستلقونه في يوم القيامة.')).toBe('واعلموا');
    expect(secondPerson('فلا تجعلوا لله نظراء تعبدونهم كما تعبدونه.')).toBe('فلا تجعلوا');
    expect(secondPerson('فهو خير لكم عند الله وأعظم أجرًا.')).toBe('لكم');
    expect(secondPerson('فهو قادر على جمعكم من الأرض وإن تفرّقت أجسادكم.')).toBe('جمعكم');
  });
  it('passes quotes, Quran tokens, glosses after «:», «حكم», the question word, the mute, and past verbs', () => {
    for (const t of [
      'ومعناها: كُتبت عليكم وصية لأزواجكم.',
      'قال قتادة: فإياكم وما خالط هذه البيوع من الربا.',
      'وقال ابن كثير: «أي: في أنفسكم، فرفع الحرج عنكم في ذلك».',
      'وهذا نظير ⟦2:183:3-5⟧ في الحكم.',
      'الحكم لله وحده، والله أحكم الحاكمين.',
      'كم من فئة قليلة غلبت فئة كثيرة.',
      'فهم صمّ عن سماع الحق، بكم لا ينطقون به.',
      'ادّعوا أنهم مصلحون لا مفسدون.',
      'لا تكون العبادة عبادةً إلا بأمرين.',
      'ولم يقل: فلا تسأل، بحرف الفاء.',
    ])
      expect(secondPerson(t), t).toBeNull();
  });
  it('warns on first person plural in the app’s own words', () => {
    expect(firstPersonPlural('يجب أن يعمل في هذا العمر القصير عملًا كثيرًا ينفعنا في الآخرة.')).toBe('ينفعنا');
    expect(firstPersonPlural('إذا كان الله يعلم ونحن لا نعلم، فعلينا أن نستسلم لأحكامه.')).toBe('ونحن');
    expect(firstPersonPlural('إقامة الصلاة، وفرضها على من قبلنا')).toBe('قبلنا');
  });
  it('warns on first person plural verbs («نعمل», «نقول», «لنعلم», «فنستعين», «نتصوّر», «نشبّهها», «نحتاج», «نعارضها»)', () => {
    for (const [t, w] of [
      ['متى نقول ⟦1:1⟧؟', 'نقول'],
      ['فلا بد أن نعمل بما علمنا.', 'نعمل'],
      ['أنزل الله ذلك لنعلم أن الأمر كله له.', 'لنعلم'],
      ['فنستعين بالله على طاعته.', 'فنستعين'],
      ['من غير أن نتصوّر كيفيتها، ولا نشبّهها بصفات المخلوقين.', 'نتصور'],
      ['ولا نشبّهها بصفات المخلوقين.', 'نشبهها'],
      ['وإن النصوص تكفي، فلا نحتاج إلى غيرها.', 'نحتاج'],
      ['وألا نعارضها بالعقول.', 'نعارضها'],
      ['ولا يكلّف الله ما لا نطيق.', 'نطيق'],
      ['ولا نركن إلى الذين ظلموا.', 'نركن'],
    ] as const)
      expect(firstPersonPlural(t), t).toBe(w);
  });
  it('passes nouns opening with «ن» and past verbs of roots in «ن»', () => {
    for (const t of [
      'وهو نور من الله، ونفس المؤمن تطمئن به.',
      'أنقذ نفسه من النار، وشكر نعمته.',
      'نزلت الآية في قوم نزلن منازلهم.',
      'ذكر نعتهم في التوراة، ونسبهم إلى آبائهم.',
      'وفي الجنة نعيم مقيم، ولكل نصيب منه، ونزول الملائكة بالرحمة.',
      'وهي نصارى نجران، ونعمة الله عليهم.',
      'قال: نعمل بما علمنا.',
      'ولا تقولوا: «نحن نعلم»، فهم لا يعلمون.',
    ])
      expect(firstPersonPlural(t), t).toBeNull();
  });
  it('passes «هنا», duals, tanween, «الزنا», «اثنا» and reported speech', () => {
    for (const t of [
      'كما وُصفوا هنا.',
      'وكانا من الظالمين.',
      'لا يدخلون البيوت من أبوابها، ظنًّا أن ذلك قربة إلى الله.',
      'من أتبع نفقته منًّا أو أذى فلا أجر له.',
      'والزنا من مرض الشهوات.',
      'أبناء يعقوب الاثنا عشر.',
      'ويُعلنون للمؤمنين قولهم: آمنّا.',
      'وفي «التفسير الميسر»: «أي انظر إلينا وتعهّدنا».',
    ])
      expect(firstPersonPlural(t), t).toBeNull();
  });
  it('checks questions and view labels too, and passes a label quoting the verse', async () => {
    const c: RulesContent = {
      points: [
        {
          q: 'لماذا يخفى علينا بعض النصوص؟',
          sentences: [{ text: 'جواب.', cites: [] }],
          views: [
            { label: 'أنفع لكم وأرفق بكم', holders: [], sentences: [] },
            { label: 'ما لا نطيق', holders: [], sentences: [] },
            { label: 'معنى ⟦2:286:30-34⟧ و«ما لا طاقة لنا به»', holders: [], sentences: [] },
          ],
        },
      ],
      lessons: [{ q: 'لا نركن إلى الظالمين', sentences: [{ text: 'جواب.', cites: [] }] }],
    };
    expect((await hits('first-person', c)).map((i) => i.where)).toEqual(['points[0].q', 'points[0].views[1].label', 'lessons[0].q']);
    expect((await hits('second-person', c)).map((i) => i.where)).toEqual(['points[0].views[0].label']);
  });
});

// --- the knowledge layer (D85) ----------------------------------

describe('the knowledge layer’s switches (LAYER_ERRORS)', () => {
  it('has every layer rule switched on as an error once its content landed (A1, A2, A4, the two cleanups, D88)', () => {
    expect(
      Object.entries(LAYER_ERRORS)
        .filter(([, on]) => !on)
        .map(([r]) => r),
    ).toEqual([]);
    expect(levelOf('bare-term')).toBe('error');
    expect(levelOf('hadith-unsourced')).toBe('error');
    expect(levelOf('isr-holder')).toBe('warning');
  });
  it('makes a switched rule an error, leaves its warning sub-cases warnings, and makes all of it a warning when off', async () => {
    const c: RulesContent = {
      points: [{ q: 'أنواع النسخ', sentences: [{ text: 'ورجّح الطبري أن التخيير نُسخ في حق الصحيح المقيم.', cites: [] }] }],
    };
    expect((await hits('bare-term', c, withCards({}))).map((i) => [i.where, i.level])).toEqual([
      ['points[0].q', 'error'],
      ['points[0].sentences[0]', 'warning'],
    ]);
    const was = LAYER_ERRORS['bare-term'];
    LAYER_ERRORS['bare-term'] = false;
    try {
      expect((await hits('bare-term', c, withCards({}))).map((i) => i.level)).toEqual(['warning', 'warning']);
    } finally {
      LAYER_ERRORS['bare-term'] = was;
    }
  });
});

describe('why-attribution (D88): a reason for the wording names the scholar who gave it', () => {
  const s = (text: string) => ({ text, cites: [] });
  it('flags a one-answer eloquence point, or a «لماذا» point, whose first sentence names no one; passes a named one', async () => {
    const was = LAYER_ERRORS['why-attribution'];
    LAYER_ERRORS['why-attribution'] = true;
    try {
      const c: RulesContent = {
        eloquence: [
          { q: 'لماذا جاءت الكلمة بلا «ال»؟', sentences: [s('جاءت الكلمة بلا «ال» لتدل على أنه هدى عظيم.')] },
          { q: 'لماذا قدّم المفعول؟', sentences: [s('ذكر ابن عثيمين أن تقديمه يدل على الحصر.')] },
          { q: 'لماذا كرّر الكلمة؟', sentences: [s('يرى ⟦n:samarrai⟧السامرائي⟦/n⟧ أن التكرار للتوكيد.')] },
          { q: 'لماذا جاء الفعل ماضيًا؟', sentences: [s('وفي «التفسير الميسر» أنه لتحقق وقوعه.')] },
          { q: 'لماذا عطف بالواو؟', sentences: [s('يرى ⟦n:ibn-rajab⟧ابن رجب⟦/n⟧ أنها للجمع.')] },
          { q: 'لماذا ذكر آدم؟', sentences: [s('لأن ⟦n:adam⟧آدم⟦/n⟧ أبو البشر.')] },
          { q: 'لماذا أخّر الاسم؟', sentences: [s('لأن الأول هو الأصل؛ وهذا ما يظهر لابن عثيمين، والله أعلم.')] },
        ],
        points: [
          { q: 'لماذا ذكر الله الصبر هنا؟', sentences: [s('لأن الصبر عون على الطاعة.')] },
          { q: 'ما معنى الكلمة؟', sentences: [s('معناها: الهدى.')] },
          {
            q: 'لماذا سمّاها بهذا الاسم؟',
            sentences: [s('فيها قولان.')],
            views: [{ label: 'لكذا', holders: ['الطبري'], sentences: [s('لكذا.')] }],
          },
        ],
      };
      const people: Card[] = [
        { id: 'ibn-rajab', name: 'ابن رجب', full: 'ابن رجب', aliases: ['ابن رجب'], kind: 'scholar', card: '', source: '' },
        { id: 'adam', name: 'آدم', full: 'آدم', aliases: ['آدم'], kind: 'quran', card: '', source: '' },
        { id: 'samarrai', name: 'السامرائي', full: 'السامرائي', aliases: ['السامرائي'], kind: 'author', card: '', source: '' },
      ];
      // a marked scholar names who gave it; a marked prophet does not
      expect((await hits('why-attribution', c, { ...ctx({}), people })).map((i) => [i.where, i.level])).toEqual([
        ['points[0].sentences[0]', 'error'],
        ['eloquence[0].sentences[0]', 'error'],
        ['eloquence[5].sentences[0]', 'error'],
      ]);
    } finally {
      LAYER_ERRORS['why-attribution'] = was;
    }
  });
});

/** A point with no cites: the layer rules read its structure, not its quotes. */
const pt = (q: string, extra: Partial<RulesContent['points'][number]> = {}): RulesContent['points'][number] => ({
  q,
  sentences: [{ text: 'جملة من الشرح.', cites: [] }],
  ...extra,
});
/** `n` plain sentences. */
const sentences = (n: number) => Array.from({ length: n }, (_, i) => ({ text: `جملة ${i + 1}.`, cites: [] }));
/** A verse whose one point carries the story mark. */
const storyAt = (key: string): RulesContent => ({ key, points: [pt('ما القصة؟', { lists: ['story'] })] });
/** A sentence of the app's, cited or not. */
const said = (text: string, cites: Sentence['cites'] = []) => ({ text, cites });
/** A sentence citing one quote. */
const citing = (seg: string, quote: string) => ({ text: 'جملة من الشرح.', cites: [{ seg, quote }] });
/** A view by its label. */
const view = (label: string, holders: string[] = [], isr?: true) => ({ label, holders, sentences: [], ...(isr ? { isr } : {}) });
/** The verse's word (1-based) the gate reads as `w` (qfold). */
const wordAt = (key: string, w: string) => quranWords(key).findIndex((x) => qfold(x) === w) + 1;
const quranWords = (key: string) => {
  const [s] = key.split(':');
  const q = JSON.parse(readFileSync(new URL(`../../content/quran/surah-${s}.json`, import.meta.url), 'utf8')) as {
    verses: { key: string; words: { dk: string; end?: true }[] }[];
  };
  return q.verses
    .find((x) => x.key === key)!
    .words.filter((w) => !w.end)
    .map((w) => w.dk);
};

describe('bare-term', () => {
  it('fails a technical word in a heading, a view’s label or a who line', async () => {
    const c: RulesContent = {
      points: [
        pt('مَن المخاطَب بهذه الآية؟'),
        pt('مَن المخاطَبون بـ⟦2:183:1-3⟧؟'),
        pt('هل في الآية متشابه؟'),
        pt('ما سبب النزول؟'),
        pt('في أي شيء يكون النسخ؟', {
          views: [
            { label: 'خير من المنسوخة أو مثل المتروكة', holders: [], sentences: [] },
            { label: 'خبر من الإسرائيليات', holders: [], sentences: [] },
          ],
        }),
      ],
      lessons: [pt('أنواع النسخ'), pt('سبب إنكار اليهود للنسخ')],
      who: [{ kind: 'addressee', point: 'p0', line: { text: 'المخاطَب: بنو إسرائيل.', cites: [] } }],
    };
    expect((await hits('bare-term', c, withCards({}))).map((i) => i.where)).toEqual([
      'who[0].line',
      'points[0].q',
      'points[1].q',
      'points[2].q',
      'points[3].q',
      'points[4].q',
      'points[4].views[0].label',
      'points[4].views[1].label',
      'lessons[0].q',
      'lessons[1].q',
    ]);
  });
  it('passes the plain forms, a heading that asks what the word means, «مخاطبة», and a word in a quote or a token', async () => {
    const c: RulesContent = {
      points: [pt('ما النسخ؟'), pt('ما معنى المتشابه؟'), pt('ما سبب نزول الآية؟'), pt('إلى مَن يتوجّه الكلام في ⟦2:40:1-3⟧؟'), pt('هل رُفع حكم ⟦2:184:9-12⟧؟')],
      lessons: [pt('عدل الله في مخاطبة عباده'), pt('قول ابن عباس: «أول ما نُسخ من القرآن القبلة»')],
    };
    expect(await hits('bare-term', c, withCards({}))).toEqual([]);
  });
  it('warns on a word in a sentence until the verse explains it: «أي…», «(وهذا يسمى النسخ)», «النسخ: أن…», its term token', async () => {
    const bare = { points: [pt('هل بقي حكمها؟', { sentences: [said('ورجّح الطبري أن التخيير نُسخ في حق الصحيح المقيم.')] })] };
    expect((await hits('bare-term', bare, withCards({}))).map((i) => [i.where, i.level])).toEqual([['points[0].sentences[0]', 'warning']]);
    for (const first of [
      'ثم نُسخ ذلك، أي: رُفع حكمه، وجاء حكم آخر مكانه.',
      'ثم رُفع هذا التخيير ووجب عليه الصوم (وهذا يسمى النسخ).',
      'والنسخ: أن يرفع الله حكمًا ويضع غيره مكانه.',
      'أن يكون حكمها ⟦t:naskh⟧منسوخًا⟦/t⟧.',
      'وذكر الطبري أن الله نسخ بذلك العفو عنهم والصفح، أي رفع حكمهما.',
    ]) {
      const c: RulesContent = {
        summary: [said(first)],
        points: [pt('هل بقي حكمها؟', { sentences: [said('ورجّح الطبري أن التخيير نُسخ في حق الصحيح المقيم.'), said('وعن ابن عباس أنها ليست بمنسوخة.')] })],
      };
      expect(await hits('bare-term', c, withCards({})), first).toEqual([]);
    }
  });
  it('passes «نسخة» (a copy), «متشابهًا» in a sentence, and warns on «المخاطَب» there', async () => {
    const c: RulesContent = {
      summary: [
        said('أصل الكلمة من نقل الكتاب من نسخة إلى أخرى.'),
        said('وذكر السعدي قولًا بأنه متشابه في الاسم، مختلف في الطعم.'),
        said('لأن النداء يُنبّه المخاطب.'),
      ],
      points: [],
    };
    expect((await hits('bare-term', c, withCards({}))).map((i) => i.where)).toEqual(['summary[2]']);
  });
  it('reads which words are field terms from the glossary (`forms`, `headingForms`), not a list in the code (D92)', async () => {
    const ihsar: Term = { id: 'ihsar', label: 'الإحصار', forms: ['الإحصار'] };
    const c: RulesContent = {
      points: [pt('ما حكم الإحصار في الحج؟', { sentences: [said('ومن منعه عدو فهو في الإحصار.')] })],
    };
    // an entry with `forms` is looked for: the heading fails, and the sentence warns until it marks or explains it
    const x = { ...withCards({}), glossary: [...GLOSSARY, ihsar] };
    expect((await hits('bare-term', c, x)).map((i) => [i.where, i.level])).toEqual([
      ['points[0].q', 'error'],
      ['points[0].sentences[0]', 'warning'],
    ]);
    // an entry without them is not: the glossary decides, the code holds no word of it
    expect(await hits('bare-term', c, withCards({}))).toEqual([]);
    // the old list never read «المتشابه», «الإسرائيليات» or «سبب النزول» in a sentence: their entries' `forms` do
    for (const t of ['وهذه الآية من المتشابه.', 'وهذا الخبر من الإسرائيليات.', 'وذكر المزيني سبب النزول.'])
      expect(
        (await hits('bare-term', { summary: [said(t)], points: [] }, withCards({}))).map((i) => i.level),
        t,
      ).toEqual(['warning']);
    // and the mark explains it
    expect(await hits('bare-term', { summary: [said('وهذه الآية من ⟦t:mutashabih⟧المتشابه⟦/t⟧.')], points: [] }, withCards({}))).toEqual([]);
  });
});

describe('reason-verdict', () => {
  const M = 'muharrar-asbab:2:219';
  const verdict = (v: 'established' | 'not-established', quote: string, seg = M) => ({ verdict: v, cite: { seg, quote } });
  const established = (quote: string): RulesContent => ({ points: [pt('ما سبب نزول الآية؟', { kind: 'reason', reason: verdict('established', quote) })] });
  const unproven = (q: string): RulesContent => ({ points: [pt(q, { kind: 'reason', reason: verdict('not-established', 'ليس صريحًا في أنه سبب نزولها') })] });
  it('fails a reason point without al-Muharrar’s verdict, or with another book’s', async () => {
    const c: RulesContent = {
      points: [
        pt('ما سبب نزول الآية؟', { kind: 'reason' }),
        pt('ما سبب نزول الآية؟', { kind: 'reason', reason: verdict('established', 'نص الحكم', 'tabari:2:219') }),
      ],
    };
    expect((await hits('reason-verdict', c)).map((i) => i.where)).toEqual(['points[0]', 'points[1].reason']);
  });
  it('fails «established» on a quote that says it is not, unless the reports strengthen each other', async () => {
    expect(await hits('reason-verdict', established('وهذا الحديث ليس صريحًا في أنه سبب نزولها'))).toHaveLength(1);
    expect(await hits('reason-verdict', established('فالحديث لا يصح سببًا لنزول الآية'))).toHaveLength(1);
    expect(await hits('reason-verdict', established('وهو ضعيف لكنه يتقوى بمجموع طرقه'))).toHaveLength(0);
    expect(await hits('reason-verdict', established('فالحديث صحيح وهو سبب نزول الآية'))).toHaveLength(0);
  });
  it('fails «not-established» under a heading that presupposes the event, and passes the neutral question', async () => {
    expect((await hits('reason-verdict', unproven('ما الحادثة التي نزلت الآية بسببها؟'))).map((i) => i.where)).toEqual(['points[0].q']);
    expect(await hits('reason-verdict', unproven('هل ثبتت رواية في سبب نزول الآية؟'))).toHaveLength(0);
  });
});

describe('who-line', () => {
  const T = 'tabari:2:40';
  const cite = { seg: T, quote: 'يعني بقوله يا بني إسرائيل ولد يعقوب' };
  const base = (who: NonNullable<RulesContent['who']>, extra: Partial<RulesContent> = {}): RulesContent => ({
    summary: [{ text: 'ينادي الله بني إسرائيل، ويذكّرهم بنعمته.', cites: [] }],
    who,
    points: [
      pt('مَن بنو إسرائيل؟', { sentences: [{ text: 'هم ذرية يعقوب عليه السلام.', cites: [cite] }] }),
      pt('ما المقصود بالعهد؟', {
        kind: 'disagreement',
        views: [
          { label: 'التوراة', holders: [], sentences: [] },
          { label: 'الإيمان', holders: [], sentences: [] },
        ],
      }),
    ],
    ...extra,
  });
  const line = (text: string, cites = [cite]) => ({ text, cites });
  it('passes a line in its frame that restates its cited point', async () => {
    expect(
      await hits('who-line', base([{ kind: 'addressee', point: 'p0', line: line('الكلام هنا موجَّه إلى بني إسرائيل، وهم ذرية يعقوب عليه السلام.') }])),
    ).toEqual([]);
    expect(await hits('who-line', base([{ kind: 'meant', point: 'p1', words: [5, 6] }]), { ...ctx({}), verseWords: quranWords('2:40') })).toEqual([]);
  });
  it('fails a missing point, a line on a disagreement, no line on a plain point, new cites, length, frame, repeats', async () => {
    const r = await hits(
      'who-line',
      base([
        { kind: 'addressee', point: 'p7', line: line('الكلام هنا موجَّه إلى بني إسرائيل.') },
        { kind: 'meant', point: 'p1', line: line('المقصود بالعهد: التوراة.') },
        { kind: 'speaker', point: 'p0' },
      ]),
    );
    expect(r.map((i) => i.where)).toEqual(['who[0].point', 'who[1].line', 'who[2]']);
    const r2 = await hits(
      'who-line',
      base([
        { kind: 'addressee', point: 'p0', line: line('الكلام هنا موجَّه إلى بني إسرائيل.', [{ seg: T, quote: 'نص لم يقتبسه الشرح' }]) },
        { kind: 'meant', point: 'p0', words: [3, 4], line: line('يخاطب الله هنا بني إسرائيل.') },
        {
          kind: 'meant',
          point: 'p0',
          words: [3, 4],
          line: line('المقصود بـ⟦2:40:3-4⟧ هنا ذرية يعقوب عليه السلام، وهم الذين كانوا في المدينة وما حولها زمن النبي ﷺ.'),
        },
        { kind: 'unnamed', point: 'p1', words: [1, 99] },
      ]),
      { ...ctx({}), verseWords: quranWords('2:40') },
    );
    expect(r2.map((i) => [i.where, i.message.slice(0, 24)])).toEqual([
      ['who[0].line', 'a line restates its poin'],
      ['who[1].line', 'a meant line opens with '],
      ['who[2]', 'a second meant line on t'],
      ['who[2].line', 'a line of 17 words (at m'],
      ['who[3]', 'more than three who/what'],
      ['who[3]', 'an unnamed line on a poi'],
      ['who[3].words', 'words 1-99 out of the ve'],
    ]);
  });
  it('fails an asked line with no words, or on words that put no question (the list of questions reads its words, D92)', async () => {
    const asked = (words?: [number, number]): RulesContent => ({
      key: '2:189',
      points: [pt('ما معنى الأهلة؟', { sentences: [{ text: 'الأهلة: جمع هلال.', cites: [cite] }] })],
      who: [{ kind: 'asked', point: 'p0', ...(words ? { words } : {}), line: line('سأل الصحابة النبيَّ ﷺ عن الأهلّة.') }],
    });
    const at = { ...ctx({}), verseWords: quranWords('2:189') };
    expect(await hits('who-line', asked([1, 3]), at)).toEqual([]); // «يَسۡـَٔلُونَكَ عَنِ ٱلۡأَهِلَّةِۖ»
    expect((await hits('who-line', asked([20, 22]), at)).map((i) => i.where)).toEqual(['who[0].words']);
    expect((await hits('who-line', asked(), at)).map((i) => i.where)).toEqual(['who[0].words']);
  });
  it('warns, as a warning even when switched on, on a line that repeats a summary sentence', async () => {
    const c = base([{ kind: 'addressee', point: 'p0', line: line('الكلام هنا موجَّه إلى بني إسرائيل.') }], {
      summary: [{ text: 'الكلام هنا موجَّه إلى بني إسرائيل.', cites: [] }],
    });
    const was = LAYER_ERRORS['who-line'];
    LAYER_ERRORS['who-line'] = true;
    try {
      expect((await hits('who-line', c)).map((i) => [i.where, i.level])).toEqual([['who[0].line', 'warning']]);
    } finally {
      LAYER_ERRORS['who-line'] = was;
    }
  });
});

describe('detail-in-summary', () => {
  it('fails the summary that says the Quran left it unspecified and lists the views (2:73)', async () => {
    const c: RulesContent = { summary: [said('ولم يحدّد الله هذا الجزء، ورجّح الطبري ألّا يُحدَّد، وقيل: فخذها، وقيل: عظم من عظامها.')], points: [] };
    expect((await hits('detail-in-summary', c)).map((i) => i.where)).toEqual(['summary[0]']);
  });
  it('passes the views of the core meaning, the summary’s own form', async () => {
    const c: RulesContent = {
      summary: [said('و⟦2:3:3⟧ قيل: الغيب ما أخبر الله به من أمر الآخرة، وقيل: كل ما غاب عن الحس، ورجّح الطبري أنه يعمّ ذلك كله.')],
      points: [],
    };
    expect(await hits('detail-in-summary', c)).toEqual([]);
  });
  it('fails a summary reporting a view of an unnamed point or a marked report, by its cite or its label', async () => {
    const w = { seg: 'tabari:2:259', quote: 'هو أورميا بن حلقيا' };
    const views = [
      { label: 'عزير', holders: [], sentences: [said('قاله قتادة.')] },
      { label: 'أورميا', holders: [], sentences: [said('قاله وهب.', [w])] },
    ];
    const c = (summary: string, cites: Sentence['cites'] = []): RulesContent => ({
      summary: [said(summary, cites)],
      points: [pt('من الرجل الذي مرّ على القرية؟', { kind: 'disagreement', unnamed: 'm', views })],
    });
    expect(await hits('detail-in-summary', c('ومرّ رجل على قرية خاوية.', [w]))).toHaveLength(1);
    expect(await hits('detail-in-summary', c('ومرّ عزير على قرية خاوية.'))).toHaveLength(1);
    expect(await hits('detail-in-summary', c('ومرّ رجل على قرية خاوية.'))).toHaveLength(0);
  });
});

describe('unnamed-fold, unnamed-lead', () => {
  const dis = (q: string, views: View[], extra = {}): RulesContent => ({ points: [pt(q, { kind: 'disagreement', views, ...extra })] });
  type View = NonNullable<RulesContent['points'][number]['views']>[number];
  it('warns on an identity question with three views, a view of Wahb’s alone, or a marked view, not yet folded', async () => {
    expect(await hits('unnamed-fold', dis('مَن هذا النبي؟', [view('شمويل'), view('يوشع'), view('شمعون')]))).toHaveLength(1);
    expect(await hits('unnamed-fold', dis('ما هذه الشجرة؟', [view('الكرمة'), view('السنبلة', ['وهب بن منبه'])]), withCards({}))).toHaveLength(1);
    expect(await hits('unnamed-fold', dis('بأيّ جزء ضربوه؟', [view('الفخذ'), view('اللسان', [], true)]))).toHaveLength(1);
    expect((await hits('unnamed-fold', dis('كم كان عددهم؟', [view('أربعة آلاف'), view('ثمانية آلاف'), view('ثلاثون ألفًا')])))[0]!.level).toBe('warning');
  });
  it('passes a folded point, a «what is meant» question, «من أين», a meaning question, and two plain views', async () => {
    const three = [view('أ'), view('ب'), view('ج')];
    expect(await hits('unnamed-fold', dis('مَن هذا النبي؟', three, { unnamed: 'm' }))).toHaveLength(0);
    expect(await hits('unnamed-fold', dis('مَن المقصود بـ⟦2:6:2-3⟧؟', three))).toHaveLength(0);
    expect(await hits('unnamed-fold', dis('من أين أُمروا أن يفيضوا؟', three))).toHaveLength(0);
    expect(await hits('unnamed-fold', dis('ما معنى ⟦2:69:14⟧ هنا؟', three))).toHaveLength(0);
    expect(await hits('unnamed-fold', dis('مَن هذا النبي؟', [view('شمويل'), view('يوشع')]))).toHaveLength(0);
  });
  it('fails a folded point without its lead, with the "not specified" answer as a view, or with one identification left', async () => {
    const lead = { q: 'مَن هذا النبي؟', kind: 'disagreement', unnamed: 'm' as const };
    const r = await hits('unnamed-lead', {
      points: [
        { ...lead, sentences: [], views: [view('شمويل'), view('يوشع')] },
        { ...lead, sentences: [{ text: 'لم يسمِّ الله هذا النبي.', cites: [] }], views: [view('شمويل'), view('يوشع'), view('لا يُحدَّد، لأن الله لم يذكره')] },
        { ...lead, sentences: [{ text: 'لم يسمِّ الله هذا النبي.', cites: [] }], views: [view('شمويل')] },
        { ...lead, sentences: [{ text: 'لم يسمِّ الله هذا النبي.', cites: [] }], views: [view('شمويل'), view('يوشع')] },
      ],
    });
    expect(r.map((i) => i.where)).toEqual(['points[0]', 'points[1].views[2].label', 'points[2]']);
  });
});

describe('isr-phrase, isr-holder, isr-yasir, isr-wording', () => {
  const IK = { seg: 'ibn-kathir:2:248', quote: 'نص مقتبس من اليسير' };
  const TB = { seg: 'tabari:2:248', quote: 'نص مقتبس من الطبري' };
  const s = (text: string, cites = [TB], isr?: true) => ({ text, cites, ...(isr ? { isr } : {}) });
  const hera = 'ونقل وهب بن منبه عن بعض علماء بني إسرائيل أنها رأس هرة ميتة.';
  it('fails a report from their books, by its words or its quote, with no mark and no verdict in the point', async () => {
    expect((await hits('isr-phrase', { points: [pt('ما السكينة؟', { sentences: [s(hera)] })] })).map((i) => [i.where, i.level])).toEqual([
      ['points[0].sentences[0]', 'error'],
    ]);
    const quoted = {
      points: [
        pt('ما الشجرة؟', { sentences: [s('وذكر ابن كثير أنها شجرة من أكل منها أحدث.', [{ seg: 'ibn-kathir:2:35', quote: 'فيما يزعمون والله أعلم' }])] }),
      ],
    };
    expect(await hits('isr-phrase', quoted)).toHaveLength(1);
  });
  it('passes it marked, or with a verdict in its point, and the plain «فيما يزعمون أنهم…» (2:8)', async () => {
    expect(await hits('isr-phrase', { points: [pt('ما السكينة؟', { sentences: [s(hera, [IK], true)] })] })).toHaveLength(0);
    const verdict = s('وهذا مما نُقل من كتب بني إسرائيل، فلا يُصدَّق ولا يُكذَّب.', [IK]);
    expect(await hits('isr-phrase', { points: [pt('ما السكينة؟', { sentences: [s(hera), verdict] })] })).toHaveLength(0);
    expect(await hits('isr-phrase', { points: [pt('ما معنى ⟦2:8:11⟧؟', { sentences: [s('معناها: بمصدّقين فيما يزعمون أنهم مصدّقون به.')] })] })).toHaveLength(0);
  });
  it('warns on a view held only by men whose cards say they tell from those books (`isr`), or a sentence marking one, without the mark; not «كعب بن عجرة»', async () => {
    const c: RulesContent = {
      points: [
        pt('ما السكينة؟', {
          kind: 'disagreement',
          views: [
            { label: 'روح من الله تتكلم', holders: ['وهب بن منبه'], sentences: [s('قاله وهب.')] },
            { label: 'ريح هفّافة', holders: ['علي بن أبي طالب'], sentences: [s('قاله علي.')] },
            { label: 'شيء آخر', holders: ['وهب بن منبه'], sentences: [s('قاله وهب.')], isr: true },
          ],
        }),
        pt('ما لونها؟', {
          sentences: [
            s('وذكر ⟦n:wahb⟧وهب بن منبه⟦/n⟧ أن الناظر إلى جلدها يُخيَّل إليه أن شعاع الشمس يخرج منه.'),
            s('ورُوي عن ⟦n:kab⟧كعب الأحبار⟦/n⟧ أن الحمد ثناء.'),
          ],
        }),
        pt('ما الفدية؟', { sentences: [s('قال ⟦n:kab-ujra⟧كعب بن عجرة⟦/n⟧: «فيّ نزلت هذه الآية».')] }),
      ],
    };
    expect((await hits('isr-holder', c, withCards({}))).map((i) => [i.where, i.level])).toEqual([
      ['points[0].views[0]', 'warning'],
      ['points[1].sentences[0]', 'warning'],
      ['points[1].sentences[1]', 'warning'],
    ]);
  });
  it('fails a marked report that does not cite al-Yasir, unless the Quran states it', async () => {
    const c: RulesContent = {
      points: [
        pt('ما السكينة؟', {
          sentences: [s('ونقل وهب أنها رأس هرة.', [TB], true), s('ونقل وهب أنها رأس هرة.', [IK], true), s('وهي ⟦2:248:11⟧ من ربهم.', [TB], true)],
          views: [{ label: 'أورميا', holders: [], sentences: [s('قاله وهب.', [TB])], isr: true }],
        }),
      ],
    };
    expect((await hits('isr-yasir', c)).map((i) => i.where)).toEqual(['points[0].views[0]', 'points[0].sentences[0]']);
  });
  it('warns on a verdict not in the agreed form, and passes the agreed form, a quoted verdict and other uses of the words', async () => {
    const c: RulesContent = {
      summary: [],
      points: [
        pt('ما مصدر هذه الأخبار؟', {
          sentences: [
            s('وذكر ابن كثير أن فيها أخبارًا كثيرة من كتب اليهود والنصارى، لا يُعرف صدقها.'),
            s('وقال إن الظاهر أنها مأخوذة من كتب بني إسرائيل، أي كتب اليهود.'),
            s('فهي عنده أخبار يجوز نقلها، لكن لا تُصدَّق ولا تُكذَّب.'),
            s('وهذا مما نُقل من كتب بني إسرائيل، فلا يُصدَّق ولا يُكذَّب.'),
            s('وقال ابن كثير: «والظاهر أنها مأخوذة من كتب بني إسرائيل، ولكن لا نصدق ولا نكذب».'),
            s('ما قصّه الله على هذه الأمة من أخبار بني إسرائيل فيه تحذير لها.'),
            s('ورأى الطبري أن هذا القول لا يُعرف صدقه إلا بخبر ثابت عن الله.'),
          ],
        }),
      ],
    };
    expect((await hits('isr-wording', c)).map((i) => i.where)).toEqual(['points[0].sentences[0]', 'points[0].sentences[1]', 'points[0].sentences[2]']);
  });
});

describe('list-mark', () => {
  it('fails a virtue without al-Yasir’s or al-Muharrar’s hadith, a parable its quotes never call one, an abrogation that lifts nothing', async () => {
    const c: RulesContent = {
      key: '2:255',
      points: [
        pt('ما فضل هذه الآية؟', { lists: ['virtue'], sentences: [citing('saadi:2:255', 'هذه الآية أعظم آيات القرآن')] }),
        pt('ما فضل هذه الآية؟', { lists: ['virtue'], sentences: [citing('ibn-kathir:2:255', 'أعظم آية في كتاب الله')] }),
        pt('لمن هذا التشبيه؟', { lists: ['parable'], sentences: [citing('tabari:2:255', 'وصف حال المنافقين')] }),
        pt('لمن ضُرب هذا المثل؟', { lists: ['parable'], sentences: [citing('tabari:2:255', 'وهذا مثل ضربه الله للمنافقين')] }),
        pt('هل بقي حكمها؟', { lists: ['abrogation'] }),
        pt('هل بقي حكمها؟', { lists: ['abrogation'], sentences: [{ text: 'رُفع حكمها بالآية التي بعدها.', cites: [] }] }),
      ],
    };
    expect((await hits('list-mark', c)).map((i) => i.where)).toEqual(['points[0].lists', 'points[2].lists', 'points[4].lists']);
  });
  it('fails a names mark on a wording point (its device, khatm, says it), or on a verse that does not end with Allah’s name', async () => {
    const names = (key: string, section: 'points' | 'eloquence') => ({ key, points: [], [section]: [pt('ما معنى ختم الآية؟', { lists: ['names'] })] });
    const at = (key: string) => ({ ...ctx({}), verseWords: quranWords(key) });
    expect(await hits('list-mark', names('2:268', 'points'), at('2:268'))).toEqual([]); // «وَٱللَّهُ وَٰسِعٌ عَلِيمٞ»
    expect((await hits('list-mark', names('2:268', 'eloquence'), at('2:268'))).map((i) => i.where)).toEqual(['eloquence[0].lists']);
    expect((await hits('list-mark', names('2:6', 'points'), at('2:6'))).map((i) => i.where)).toEqual(['points[0].lists']); // «لَا يُؤۡمِنُونَ»
  });
  it('fails an introduction’s «ما ورد في فضلها؟» without the virtue mark (intro.md fixes the heading)', async () => {
    const virtue = (lists?: ['virtue']) => ({
      points: [pt('ما ورد في فضلها؟', { kind: 'about', sentences: [citing('ibn-kathir:intro:2', 'نص الحديث')], ...(lists ? { lists } : {}) })],
    });
    expect((await hits('list-mark', virtue())).map((i) => i.where)).toEqual(['points[0].lists']);
    expect(await hits('list-mark', virtue(['virtue']))).toEqual([]);
  });
  it('fails a story mark outside every story’s range', async () => {
    const stories = [{ id: 'cow', from: '2:67', to: '2:73' }];
    expect(await hits('list-mark', storyAt('2:70'), { ...ctx({}), stories })).toHaveLength(0);
    expect(await hits('list-mark', storyAt('2:74'), { ...ctx({}), stories })).toHaveLength(1);
    expect(await hits('list-mark', storyAt('2:70'))).toHaveLength(1);
  });
});

describe('topic-required', () => {
  it('fails a ruling with no topic, and warns on «أحكام أخرى» even when switched on', async () => {
    const c: RulesContent = {
      points: [],
      lessons: [
        pt('حكم أ', { kind: 'ruling' }),
        pt('حكم ب', { kind: 'ruling', topic: 'salah' }),
        pt('حكم ج', { kind: 'ruling', topic: 'other' }),
        pt('فائدة', { kind: 'lesson' }),
      ],
    };
    const was = LAYER_ERRORS['topic-required'];
    LAYER_ERRORS['topic-required'] = true;
    try {
      expect((await hits('topic-required', c)).map((i) => [i.where, i.level])).toEqual([
        ['lessons[0]', 'error'],
        ['lessons[2].topic', 'warning'],
      ]);
    } finally {
      LAYER_ERRORS['topic-required'] = was;
    }
  });
});

describe('conflict-heading, conflict-mark', () => {
  const daf = { text: 'وجمع الشنقيطي بينهما.', cites: [{ seg: 'daf-iham:2:2', quote: 'والجواب عن هذا من وجهين' }] };
  it('warns on an al-Shinqiti point whose heading does not ask «كيف يُجمع بين…؟»', async () => {
    const c: RulesContent = {
      points: [
        pt('نفى الله الريب عن القرآن هنا، وقال في آية أخرى غير ذلك، فكيف يتفق ذلك؟', { sentences: [daf] }),
        pt('كيف يُجمع بين ⟦2:2:3-5⟧ و⟦2:23:1-8⟧؟', { sentences: [daf] }),
      ],
    };
    expect((await hits('conflict-heading', c)).map((i) => [i.where, i.level])).toEqual([['points[0].q', 'warning']]);
  });
  it('allows the conflict mark only on a lesson whose heading compares two texts', async () => {
    const c: RulesContent = {
      points: [pt('كيف يُجمع بين الآيتين؟', { lists: ['conflict'], against: 'verse' })],
      lessons: [
        pt('قرب الله لا ينافي علوّه', { lists: ['conflict'], against: 'verse' }),
        pt('الخوف الطبيعي من المخلوق جائز', { lists: ['conflict'], against: 'verse' }),
      ],
    };
    expect((await hits('conflict-mark', c)).map((i) => i.where)).toEqual(['points[0].lists', 'lessons[1].lists']);
  });
  it('requires `against` on every point that reconciles two texts, and refuses it on any other (the list reads it alone)', async () => {
    const c: RulesContent = {
      points: [
        pt('ما وجه الجمع؟', { sentences: [daf] }), // al-Shinqiti cited: a reconciling point, whatever its heading
        pt('كيف يُجمع بين ⟦2:2:3-5⟧ و⟦2:23:1-8⟧؟', { against: 'verse' }),
        pt('كيف يُجمع بينهما؟'),
        pt('ما معنى ⟦2:2:1-2⟧؟', { against: 'within' }),
      ],
      lessons: [pt('قرب الله لا ينافي علوّه', { lists: ['conflict'] }), pt('قرب الله لا ينافي علوّه', { lists: ['conflict'], against: 'verse' })],
      eloquence: [pt('كيف يُجمع بين ⟦2:2:3-5⟧ و⟦2:23:1-8⟧؟', { against: 'verse' })],
    };
    expect((await hits('conflict-mark', c)).map((i) => i.where)).toEqual([
      'points[0].against',
      'points[2].against',
      'points[3].against',
      'lessons[0].against',
      'eloquence[0].against',
    ]);
  });
});

describe('prayer-span', () => {
  /** a point whose one sentence cites `quote` */
  const said = (quote: string) => pt('ما معناها؟', { sentences: [{ text: 'جملة.', cites: [{ seg: 'saadi:2:201', quote }] }] });
  it('passes a prayer that a quote at its verse calls one, whatever word it opens with', async () => {
    for (const quote of ['وهذا الدعاء من أجمع الأدعية', 'فزعوا إلى الله بالدعاء والضراعة', 'أي: نسألك غفرانك', 'فطلبوا من ربهم']) {
      const w = quranWords('2:201');
      expect(
        await hits('prayer-span', { key: '2:201', points: [said(quote)], prayers: [{ words: [4, w.length], point: 'p0' }] }, { ...ctx({}), verseWords: w }),
        quote,
      ).toEqual([]);
    }
  });
  it('fails a prayer no quote at its verse calls one, even one that opens with «ربنا» (the opening word is no source)', async () => {
    const w = quranWords('2:201');
    const r = await hits(
      'prayer-span',
      { key: '2:201', points: [said('الحسنة في الدنيا العافية')], prayers: [{ words: [4, w.length], point: 'p0' }] },
      { ...ctx({}), verseWords: w },
    );
    expect(r.map((i) => [i.where, i.level])).toEqual([['prayers[0].words', 'error']]);
    // «إنا لله وإنا إليه راجعون» (2:156): a word list once took its opening for a prayer's
    const v = quranWords('2:156');
    expect(
      (await hits('prayer-span', { key: '2:156', points: [], prayers: [{ words: [wordAt('2:156', 'انا'), v.length] }] }, { ...ctx({}), verseWords: v })).length,
    ).toBe(1);
  });
  it('fails a span out of the verse or a missing point', async () => {
    const w = quranWords('2:201');
    const r = await hits(
      'prayer-span',
      { key: '2:201', points: [said('وهذا الدعاء من أجمع الأدعية')], prayers: [{ words: [4, w.length + 1] }, { words: [4, 5], point: 'p3' }] },
      { ...ctx({}), verseWords: w },
    );
    expect(r.map((i) => [i.where, i.level])).toEqual([
      ['prayers[0].words', 'error'],
      ['prayers[1].point', 'error'],
    ]);
  });
});

describe('eloquence-too-long', () => {
  it('warns on an eloquence answer, or a view of one, over three sentences; never on other sections', async () => {
    const c: RulesContent = {
      points: [{ q: 'ما معنى الآية؟', sentences: sentences(5) }],
      eloquence: [
        { q: 'لماذا قال هكذا؟', sentences: sentences(3) },
        { q: 'لماذا قدّم هذا؟', sentences: sentences(4) },
        { q: 'لماذا ختم بهذا؟', sentences: sentences(1), views: [{ label: 'للتأكيد', holders: [], sentences: sentences(4) }] },
      ],
    };
    expect((await hits('eloquence-too-long', c)).map((i) => [i.where, i.level])).toEqual([
      ['eloquence[1]', 'warning'],
      ['eloquence[2].views[0]', 'warning'],
    ]);
  });
});
