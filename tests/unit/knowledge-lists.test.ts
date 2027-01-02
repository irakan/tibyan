// The knowledge layer's «فهرس» lists (src/lib/content/lists.ts; spec §2.3, D85): each derivation rule on small
// fixtures, then the counts on the real content, pinned. No Quran text is typed: Quran words come from the data.
// The lists drawn from the Quran text (calls, questions, names) hold still; the ones drawn from the explanation move
// as the authoring packages land (verdicts, topics, list marks, re-headed points): update their pins with them.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  asksEnding,
  buildLists,
  conflictPoint,
  CONFLICT_NOTES,
  foldWords,
  listFiles,
  nameEnding,
  OTHER_CALLS,
  qfold,
  reconciles,
  similarBack,
  similarPairs,
  verseCalls,
  verseQuestions,
  type List,
  type ListCount,
  type VerseLists,
  type VersePlace,
} from '../../src/lib/content/lists.ts';
import { REASON_TAG, REASON_TAG_LEGACY, REASON_UNPROVEN_GROUP } from '../../src/lib/content/labels.ts';
import { Places, Stories, SurahIntro, type Point, type VerseContent as Verse } from '../../src/lib/content/schema.ts';
import { RULING_TOPICS, topicLabels } from '../../src/lib/content/topics.ts';
import { listsOf, quranData, releasedIntros, releasedVerses } from '../../vite.content.ts';
import { root, surah } from './data.ts';

const dir = path.join(root, 'content');
const quran = quranData(dir);
const W = (key: string) => foldWords(quran.verse(key));

// a verse file valid against the schema (generated test data), varied below; headings are not Quran text
const base = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/content/verses/1/1.json'), 'utf8')) as Verse;
const sentence = base.summary[0]!;
const cited = (seg: string) => ({ text: 'جملة من الشرح.', cites: [{ seg, quote: 'نص مقتبس من الكتاب' }] });
const point = (kind: Point['kind'], extra: Partial<Point> = {}): Point => ({ q: `سؤال من نوع ${kind}`, kind, sentences: [sentence], ...extra });
const verse = (key: string, parts: Partial<Verse>): Verse => ({ ...base, key, points: [], lessons: [], eloquence: [], ...parts });
const list = (lists: List[], id: List['id']) => lists.find((l) => l.id === id);
const keys = (l: List | undefined) => l?.groups.flatMap((g) => g.rows.map((r) => r.key)) ?? [];
const num = (k: string) => Number(k.split(':')[0]) * 1000 + Number(k.split(':')[1]);
const byVerse = (x: string, y: string) => num(x) - num(y);

describe('qfold', () => {
  it('reads the small alif as «ا», keeps «ى» apart from «ي», drops the marks', () => {
    const w = W('2:54').find((x) => x.p === 5);
    expect(w!.f).toBe('ياقوم'); // never the verb «يقوم»
    const ala = W('2:20').find((x) => x.p === 22)!; // «عَلَىٰ» in the verse's ending
    expect(ala.f).toBe(qfold(quran.verse('2:20').find((x) => x.p === 22)!.dk));
    expect(ala.f).toContain('ى');
    expect(ala.f).not.toBe('علي');
  });
});

describe('verseCalls', () => {
  it('finds each call from how it is written, with whom it calls', () => {
    expect(verseCalls(W('2:104'))).toEqual([{ to: 'ايها الذين ءامنوا', span: [1, 3] }]);
    expect(verseCalls(W('2:21'))).toEqual([{ to: 'ايها الناس', span: [1, 2] }]);
    expect(verseCalls(W('2:40'))).toEqual([{ to: 'بني اسراءيل', span: [1, 2] }]);
    expect(verseCalls(W('2:54'))).toEqual([{ to: 'قوم', span: [5, 5] }]);
    expect(verseCalls(W('2:132'))).toEqual([{ to: 'بني', span: [6, 6] }]); // «يا بنيّ», not «يا بني إسرائيل»
    expect(verseCalls(W('2:197'))).toEqual([{ to: 'اولي الالباب', span: [28, 29] }]);
    expect(verseCalls(W('3:42')).map((c) => c.to)).toEqual(['مريم']);
    expect(verseCalls(W('3:64'))[0]).toMatchObject({ to: 'اهل الكتاب', span: [2, 3] });
    expect(verseCalls(W('3:26'))[0]).toMatchObject({ to: 'اللهم' });
    expect(verseCalls(W('55:31'))[0]).toMatchObject({ to: 'ايها الثقلان' }); // «أيها» with its «يا» left out
    expect(verseCalls(W('20:94')).length).toBe(1); // «يبنؤم», the one call written without the small alif
  });
  it('finds none where there is no call: no «يا», a «يا» that calls no one, «أيها» that asks «which»', () => {
    expect(verseCalls(W('2:2'))).toEqual([]);
    expect(verseCalls(W('2:255'))).toEqual([]);
    expect(verseCalls(W('78:40'))).toEqual([]); // «يا ليتني»
    expect(verseCalls(W('18:19'))).toEqual([]); // «أيها أزكى طعامًا»
  });
});

describe('verseQuestions', () => {
  it('takes each question to its pause mark or the answer', () => {
    expect(verseQuestions(quran.verse('2:189'))).toEqual([[1, 3]]);
    expect(verseQuestions(quran.verse('2:219'))).toEqual([
      [1, 4],
      [15, 17],
    ]);
    expect(verseQuestions(quran.verse('2:186'))).toEqual([[1, 4]]); // «وإذا سألك…», up to «فإني»
  });
  it('finds none in a verse that puts no question, nor «يسلك» (treads) nor «سألتك» (I asked you)', () => {
    for (const k of ['2:183', '72:27', '18:76']) expect(verseQuestions(quran.verse(k)), k).toEqual([]);
  });
});

describe('the lists drawn from the Quran text, over the whole Quran (D92: a closed list only where the text is closed)', () => {
  const all = Array.from({ length: 114 }, (_, i) => surah(i + 1).verses.map((x) => x.key)).flat();
  it('finds every call the mushaf writes with «يا», but those that call no one', () => {
    const VOC = /^[وف]?\u064a\u064e\u0670/;
    const missed = all.flatMap((k) => {
      const ws = W(k);
      const spans = verseCalls(ws).map((c) => c.span);
      return ws
        .filter((w) => VOC.test(w.dk.replace(/[\u06e1\u0640]/g, '')) && !spans.some(([a, b]) => a <= w.p && w.p <= b))
        .map((w) => w.f.replace(/^[وف]?يا/, ''));
    });
    expect(
      missed.every((x) => /^(?:ليت|ويل|حسر|اسف|بشر)/.test(x)),
      missed.join(' '),
    ).toBe(true);
    expect(all.reduce((n, k) => n + verseCalls(W(k)).length, 0)).toBe(328);
  });
  it('finds the questions put to the Prophet ﷺ, all twenty-one', () => {
    expect(all.flatMap((k) => verseQuestions(quran.verse(k)).map(() => k))).toEqual(
      '2:186 2:189 2:215 2:217 2:219 2:219 2:220 2:222 4:127 4:153 4:176 5:4 7:187 7:187 8:1 10:53 17:85 18:83 20:105 33:63 79:42'.split(' '),
    );
  });
  it('ends 511 verses with Allah’s names, in 150 endings, every one of them read', () => {
    const found = all.flatMap((k) => nameEnding(W(k), k) ?? []);
    expect([found.length, new Set(found.map((x) => x.key)).size]).toEqual([511, 150]);
  });
  it('takes no creature described after the same words for Him', () => {
    // Nuh; «لقول رسول كريم»; a heart; Jibril; the listener; «مغفرة وأجر»; Pharaoh; Musa; mockery; man; Yusuf of
    // himself; Qarun; the Prophet's character; «لقرآن كريم»; «لكتاب عزيز»; the angels («الملَك»)
    for (const k of [
      '17:3',
      '69:40',
      '40:35',
      '53:7',
      '50:37',
      '67:12',
      '79:24',
      '20:68',
      '44:49',
      '100:7',
      '12:55',
      '28:79',
      '68:4',
      '56:77',
      '41:41',
      '89:22',
    ])
      expect(nameEnding(W(k), k), k).toBeNull();
  });
  it('reads «كان», «لهو», the «ل» of emphasis, the accusative and «رب» with a pronoun', () => {
    expect(nameEnding(W('4:11'))?.key).toBe('عليما حكيما'); // «إن الله كان عليمًا حكيمًا»
    expect(nameEnding(W('3:62'))?.key).toBe(nameEnding(W('2:129'))?.key); // «وإن الله لهو العزيز الحكيم»
    expect(nameEnding(W('16:7'))?.key).toBe('رءوف رحيم'); // «إن ربكم لرءوف رحيم»
    expect(nameEnding(W('11:61'))?.key).toBe('قريب مجيب'); // «إن ربي قريب مجيب»
  });
});

describe('nameEnding', () => {
  it('gives the words after the anchor, «أنت» with the anchor', () => {
    expect(nameEnding(W('2:127'))).toMatchObject({ span: [13, 14] });
    expect(nameEnding(W('2:37'))?.key).toBe(nameEnding(W('2:54'))?.key);
    expect(nameEnding(W('2:37'))?.key).toBe(nameEnding(W('2:128'))?.key);
    expect(nameEnding(W('2:20'))?.key).toBe(nameEnding(W('2:284'))?.key); // «على كل شيء قدير»
  });
  it('refuses «على» for «العلي», a word that describes something else, a name after a genitive «الله» it does not follow', () => {
    for (const k of ['2:89', '2:251', '2:45', '2:193', '2:286']) expect(nameEnding(W(k)), k).toBeNull(); // «على»
    expect(nameEnding(W('2:105'))).toBeNull(); // «ذو الفضل العظيم»
    expect(nameEnding(W('2:214'))).toBeNull(); // «إن نصر الله قريب»
    expect(nameEnding(W('2:49'))).toBeNull(); // «بلاء من ربكم عظيم»
    expect(nameEnding(W('1:1'))).not.toBeNull(); // the names in apposition, genitive too
  });
});

// The gate's test for the points that must say what they set their verse against (rules.ts conflict-mark); the list
// itself reads only `against` (D92)
describe('conflictPoint', () => {
  const cited = (seg: string) => ({ text: 'جملة.', cites: [{ seg }] });
  it('takes a points-section point citing a «conflicts» book, or headed «كيف يُجمع بين…؟», and a lesson marked so', () => {
    expect(conflictPoint('p0', { q: 'ما وجه ذلك؟', sentences: [cited('daf-iham:2:7')] })).toBe(true);
    expect(conflictPoint('p1', { q: 'كيف يُجمع بين ⟦2:7:1-3⟧ و⟦41:17:5-7⟧؟', sentences: [] })).toBe(true);
    expect(conflictPoint('l0', { q: 'قرب الله لا ينافي علوّه', sentences: [], lists: ['conflict'] })).toBe(true);
  });
  it('leaves any other point: no such cite or heading, a lesson not marked, a wording point', () => {
    expect(conflictPoint('p2', { q: 'ما معنى ⟦2:7:1-3⟧؟', sentences: [cited('tabari:2:7')] })).toBe(false);
    expect(conflictPoint('l1', { q: 'كيف يُجمع بين الحكمين؟', sentences: [cited('daf-iham:2:7')] })).toBe(false);
    expect(conflictPoint('e0', { q: 'كيف يُجمع بين ⟦2:7:1-3⟧ و⟦41:17:5-7⟧؟', sentences: [cited('daf-iham:2:7')] })).toBe(false);
  });
  it('reads the heading «يجمع بين», «بينهما», «بينها» as whole words, its Quran words left out', () => {
    expect(['كيف يُجمع بين الآيتين؟', 'كيف يُجمع بينهما؟', 'فكيف يُجمع بينها؟'].map(reconciles)).toEqual([true, true, true]);
    expect(['كيف يجمعون بين الصلاتين؟', 'ما معنى ⟦2:7:1-3⟧؟'].map(reconciles)).toEqual([false, false]);
  });
});

describe('buildLists on fixtures', () => {
  const muharrar = { seg: 'muharrar-asbab:2:1', quote: 'نص مقتبس من الكتاب' };
  it('labels the reason list by al-Muharrar’s verdicts, keeping the old wording while one is missing', () => {
    const established = point('reason', { reason: { verdict: 'established', cite: muharrar } });
    const unproven = point('reason', { reason: { verdict: 'not-established', cite: muharrar } });
    const done = buildLists({ verses: [verse('2:1', { points: [established] }), verse('2:2', { points: [unproven] })] }, quran);
    expect(list(done, 'reason')).toMatchObject({
      name: REASON_TAG,
      groups: [
        { title: REASON_TAG, rows: [{ key: '2:1', point: 'p0' }] },
        { title: REASON_UNPROVEN_GROUP, rows: [{ key: '2:2' }] },
      ],
    });
    const half = buildLists({ verses: [verse('2:1', { points: [established] }), verse('2:3', { points: [point('reason')] })] }, quran);
    expect(list(half, 'reason')?.name).toBe(REASON_TAG_LEGACY);
    expect(list(half, 'reason')?.groups.map((g) => g.title)).toEqual([REASON_TAG, REASON_TAG_LEGACY]);
  });

  it('files ruling lessons by topic, in the topics’ order, those without one last', () => {
    const r = buildLists(
      {
        verses: [
          verse('2:2', { lessons: [point('ruling'), point('ruling', { topic: 'salah' }), point('lesson')] }),
          verse('2:1', { lessons: [point('ruling', { topic: 'aqida' })] }),
        ],
      },
      quran,
    );
    expect(list(r, 'rulings')?.groups).toEqual([
      { title: topicLabels.aqida, rows: [{ key: '2:1', point: 'l0', label: 'سؤال من نوع ruling' }] },
      { title: topicLabels.salah, rows: [{ key: '2:2', point: 'l1', label: 'سؤال من نوع ruling' }] },
      { rows: [{ key: '2:2', point: 'l0', label: 'سؤال من نوع ruling' }] },
    ]);
  });

  it('puts the introductions’ virtue point first, then the marked points; and the parable, abrogation lists', () => {
    // the mark alone (D92): a heading that speaks of virtues makes no row (the gate requires the mark on the intro's
    // «ما ورد في فضلها؟», rules.ts list-mark)
    const intro = v.parse(SurahIntro, {
      surah: 2,
      status: 'ready',
      points: [
        { q: 'أين نزلت؟', kind: 'about', sentences: [sentence] },
        { q: 'ما ورد في فضلها؟', kind: 'about', sentences: [sentence], lists: ['virtue'] },
        { q: 'ما فضلها على غيرها؟', kind: 'about', sentences: [sentence] },
      ],
      meta: base.meta,
    });
    const r = buildLists(
      {
        verses: [
          verse('2:255', { points: [point('meaning', { lists: ['virtue'] })] }),
          verse('2:26', { points: [point('meaning'), point('meaning', { lists: ['parable', 'abrogation'] })] }),
        ],
        intros: [intro],
      },
      quran,
    );
    expect(list(r, 'virtue')?.groups[0]!.rows.map((x) => `${x.key}#${x.point}`)).toEqual(['2:0#p1', '2:255#p0']);
    expect(list(r, 'parable')?.groups[0]!.rows.map((x) => `${x.key}#${x.point}`)).toEqual(['2:26#p1']);
    expect(list(r, 'abrogation')?.groups[0]!.rows.map((x) => `${x.key}#${x.point}`)).toEqual(['2:26#p1']);
  });

  it('lists prayers by their span, with the Quran words written in', () => {
    const r = buildLists({ verses: [verse('2:201', { prayers: [{ words: [6, 14], point: 'p0' }] })] }, quran);
    const row = list(r, 'prayer')!.groups[0]!.rows[0]!;
    expect(row).toMatchObject({ key: '2:201', words: [6, 14], point: 'p0' });
    expect(row.label).toMatch(/^⟪[^⟫]+⟫$/);
  });

  it('gathers the points that say what they set their verse against (`against`), each with its note, and no other', () => {
    const r = buildLists(
      {
        verses: [
          verse('2:7', {
            points: [
              point('meaning', { sentences: [cited('daf-iham:2:7')], against: 'within' }),
              point('meaning', { q: 'كيف يُجمع بين ⟦2:7:1-3⟧ و⟦2:6:1-3⟧؟', against: 'verse' }),
              // the gate refuses a reconciling point without `against`; the list never reads a heading or a cite
              point('meaning', { q: 'كيف يُجمع بين ⟦2:7:1-3⟧ و⟦2:6:1-3⟧؟', sentences: [cited('daf-iham:2:7')] }),
            ],
            lessons: [point('lesson', { lists: ['conflict'], sentences: [cited('saadi:2:7')], against: 'hadith' })],
          }),
        ],
      },
      quran,
    );
    expect(list(r, 'conflict')?.groups[0]!.rows.map((x) => `${x.point}:${x.note}`)).toEqual([
      `p0:${CONFLICT_NOTES.within}`,
      `p1:${CONFLICT_NOTES.verse}`,
      `l0:${CONFLICT_NOTES.hadith}`,
    ]);
  });

  it('opens a names row at the point marked as on the ending (device khatm, or `names`), never at a heading’s words', () => {
    const ending = (parts: Partial<Verse>) => buildLists({ verses: [verse('2:268', parts)] }, quran);
    const opens = (r: List[]) => list(r, 'names')!.groups[0]!.rows[0]!.point;
    expect(opens(ending({ eloquence: [point('eloquence', { q: 'لماذا خُتمت الآية بهذا؟' }), point('eloquence', { device: ['khatm'] })] }))).toBe('e1');
    expect(opens(ending({ points: [point('meaning', { lists: ['names'] })], eloquence: [point('eloquence', { device: ['khatm'] })] }))).toBe('p0');
    expect(opens(ending({ points: [point('meaning', { q: 'ما معنى ختم الآية بهذا؟' })] }))).toBeUndefined();
    expect([asksEnding(point('eloquence', { device: ['tawkid', 'khatm'] })), asksEnding(point('meaning', { q: 'لماذا خُتمت الآية؟' }))]).toEqual([true, false]);
  });

  it('opens a question’s row at the point of the verse’s asked line on its words, never at a heading’s words', () => {
    const line = { text: 'سأل الصحابة النبيَّ ﷺ عن الخمر والميسر.', cites: sentence.cites };
    const r = buildLists(
      {
        verses: [
          verse('2:219', {
            points: [point('meaning', { q: 'عمّ سأل الصحابة في ⟦2:219:1-4⟧؟' }), point('meaning'), point('meaning')],
            who: [{ kind: 'asked', point: 'p2', words: [15, 17], line }],
          }),
        ],
      },
      quran,
    );
    expect(list(r, 'asked')!.groups[0]!.rows.map((x) => `${x.words?.join('-')}:${x.point ?? '-'}`)).toEqual(['1-4:-', '15-17:p2']);
  });

  it('pairs a wording point with the verses it lists in `compares`, never a verse it only quotes, and gives the compared verse its reverse item', () => {
    const sam = (q: string) =>
      point('eloquence', {
        q,
        sentences: [{ text: 'وقبلها ⟦2:47:1-3⟧ سياقًا.', cites: [{ seg: 'samarrai-tabir:2:48', quote: 'نص مقتبس من الكتاب' }] }],
        compares: ['2:123'],
      });
    const verses = [
      verse('2:48', { eloquence: [sam('لماذا قال هنا كذا، وفي ⟦2:123:4-6⟧ كذا؟')] }),
      verse('2:123', {}),
      verse('2:47', {}),
      // quotes another verse, lists none: no pair
      verse('2:50', { eloquence: [point('eloquence', { q: 'لماذا قال هنا كذا، وفي ⟦2:51:1⟧ كذا؟', sentences: [cited('samarrai-tabir:2:50')] })] }),
    ];
    expect(similarPairs(verses).map((x) => `${x.key}#${x.point}>${x.pair}`)).toEqual(['2:48#e0>2:123']);
    expect([...similarBack(verses)]).toEqual([['2:123', [{ from: '2:48', point: 'e0' }]]]);
    const r = buildLists({ verses }, quran);
    expect(list(r, 'similar')?.groups[0]!.rows).toMatchObject([{ key: '2:48', point: 'e0', pair: '2:123' }]);
  });

  it('builds stories and places from their cards, finished verses only, and leaves out unfinished verses everywhere', () => {
    const r = buildLists(
      {
        verses: [
          verse('2:67', {}),
          verse('2:68', { points: [point('meaning', { lists: ['story'] })] }),
          { ...verse('2:69', {}), status: 'originals' },
          verse('2:104', {}),
        ],
        stories: [{ id: 'cow', title: 'قصة البقرة', from: '2:67', to: '2:73', intro: [sentence], people: [] }],
        places: [
          {
            id: 'babil',
            name: 'بابل',
            aliases: ['بابل'],
            named: [
              { key: '2:102', words: [30, 30] },
              { key: '2:67', words: [1, 1] },
            ],
            card: [sentence],
          },
        ],
      },
      quran,
    );
    expect(list(r, 'story')?.groups).toMatchObject([
      { title: 'قصة البقرة', card: 'cow', range: ['2:67', '2:73'], rows: [{ key: '2:67' }, { key: '2:68', point: 'p0' }] },
    ]);
    expect(keys(list(r, 'place'))).toEqual(['2:67']);
    expect(keys(list(r, 'call'))).toEqual(['2:104']);
    expect(r.every((l) => l.groups.every((g) => g.rows.length))).toBe(true);
  });
});

const person = (
  id: string,
  name: string,
  aliases: string[],
  kind: 'quran' | 'story' | 'scholar' = 'quran',
  named?: { key: string; words: [number, number] }[],
) => ({
  id,
  name,
  full: name,
  aliases,
  kind,
  ...(named ? { named } : {}),
  card: 'بطاقة.',
  source: 'مصدر.',
});

describe('the lists of people, and of the groups of people', () => {
  const verses = ['2:8', '2:34', '2:40', '2:51', '2:102'].map((k) => verse(k, {}));
  it('gives each person the Quran names (kind quran) a group of the verses their card says name them (`named`), in mushaf order; others are left out', () => {
    const r = buildLists(
      {
        verses,
        people: [
          person('musa', 'موسى', ['موسى'], 'quran', [
            { key: '2:92', words: [3, 3] }, // not a finished verse here: left out
            { key: '2:51', words: [3, 3] },
          ]),
          person('iblis', 'إبليس', ['إبليس'], 'quran', [{ key: '2:34', words: [8, 8] }]),
          // a «story» card is someone the Quran leaves unnamed: never a row, whatever its card lists
          person('nimrod', 'نمروذ', ['نمروذ'], 'story', [{ key: '2:258', words: [5, 5] }]),
          // «يَٰبَنِيٓ إِسۡرَٰٓءِيلَ» (2:40) holds one of his names, but the card does not list it: the list reads the card
          person('yaqub', 'يعقوب', ['يعقوب', 'إسرائيل']),
          person('tabari', 'الطبري', ['الطبري'], 'scholar', [{ key: '2:102', words: [1, 1] }]),
          person('hawwa', 'حواء', ['حواء'], 'story'),
        ],
      },
      quran,
    );
    expect(list(r, 'person')?.groups.map((g) => [g.title, g.card, g.rows.map((x) => x.key)])).toEqual([
      ['إبليس', 'iblis', ['2:34']],
      ['موسى', 'musa', ['2:51']],
    ]);
    expect(list(r, 'person')?.groups[1]!.rows[0]).toMatchObject({ words: [3, 3], label: expect.stringMatching(/^⟪.+⟫$/) });
  });
  it('gives a group of people the verses its card says name it and those whose who line marks it (that row opens the line’s point)', () => {
    const line = { text: 'المقصود بـ⟦2:8:3-4⟧ هنا: ⟦n:community:munafiqun⟧المنافقون⟦/n⟧.', cites: sentence.cites };
    // the same words with no mark name no group (D92): the list never reads a who line's words
    const unmarked = { text: 'الكلام هنا موجَّه إلى النصارى.', cites: sentence.cites };
    const r = buildLists(
      {
        verses: [
          ...verses.filter((c) => c.key !== '2:8' && c.key !== '2:9'),
          verse('2:8', { points: [point('meaning')], who: [{ kind: 'meant', point: 'p0', line }] }),
          verse('2:9', { points: [point('meaning')], who: [{ kind: 'addressee', point: 'p0', line: unmarked }] }),
        ],
        communities: [
          { id: 'munafiqun', name: 'المنافقون', aliases: ['المنافقون', 'المنافقين'], card: [sentence] },
          { id: 'bani-israil', name: 'بنو إسرائيل', aliases: ['بني إسرائيل', 'بنو إسرائيل'], named: [{ key: '2:40', words: [1, 2] }], card: [sentence] },
          { id: 'nasara', name: 'النصارى', aliases: ['النصارى'], card: [sentence] },
        ],
      },
      quran,
    );
    expect(list(r, 'community')?.groups.map((g) => [g.title, g.card, g.rows.map((x) => x.point ?? x.key)])).toEqual([
      ['المنافقون', 'munafiqun', ['p0']],
      ['بنو إسرائيل', 'bani-israil', ['2:40']],
    ]);
    expect(list(r, 'community')!.name).not.toMatch(/جماع/);
  });
  it('gives a group the verses of a passage its card says is about them, and none outside it', () => {
    const r = buildLists(
      {
        verses: ['2:8', '2:9', '2:12', '2:20', '2:21'].map((k) => verse(k, {})),
        communities: [
          { id: 'munafiqun', name: 'المنافقون', aliases: ['المنافقون'], card: [sentence], passages: [{ from: '2:9', to: '2:20', cites: sentence.cites }] },
        ],
      },
      quran,
    );
    expect(list(r, 'community')?.groups.map((g) => g.rows.map((x) => x.key))).toEqual([['2:9', '2:12', '2:20']]);
  });
});

describe('listFiles', () => {
  const verses = ['2:104', '2:153', '2:172', '2:21', '2:2'].map((k) => verse(k, {}));
  const files = listFiles(buildLists({ verses }, quran), verses);
  it('gives each list’s counts, each list, and every finished verse its places', () => {
    expect(files.get('fihris/lists.json')).toEqual([{ id: 'call', name: 'نداء', rows: 4, verses: 4 } satisfies ListCount]);
    expect((files.get('fihris/list/call.json') as List).groups.map((g) => g.rows.length)).toEqual([3, 1]);
    expect(files.get('fihris/verse-lists/2-2.json')).toEqual({ lists: [] });
  });
  it('counts a verse’s place within its group, with the verses before and after it there, and names the list and group', () => {
    expect((files.get('fihris/verse-lists/2-153.json') as VerseLists).lists).toEqual([
      { id: 'call', group: 0, i: 2, n: 3, prev: '2:104', next: '2:172', name: 'نداء', title: expect.stringMatching(/^⟪.+⟫$/) } satisfies VersePlace,
    ]);
    expect((files.get('fihris/verse-lists/2-21.json') as VerseLists).lists).toEqual([
      { id: 'call', group: 1, i: 1, n: 1, name: 'نداء', title: expect.any(String) },
    ]);
  });
  it('gives a verse the similar-wording points that compare it with another verse, where it has none of its own', () => {
    const sam = point('eloquence', { q: 'لماذا قال هنا كذا، وفي ⟦2:123:4-6⟧ كذا؟', sentences: [cited('samarrai-tabir:2:48')], compares: ['2:123'] });
    const vs = [verse('2:48', { eloquence: [sam] }), verse('2:123', {})];
    const f = listFiles(buildLists({ verses: vs }, quran), vs);
    expect((f.get('fihris/verse-lists/2-123.json') as VerseLists).back).toEqual([{ from: '2:48', point: 'e0' }]);
    expect((f.get('fihris/verse-lists/2-48.json') as VerseLists).back).toBeUndefined();
  });
});

// the counts on the content as it stands (spec §2.3, re-measured; see the report for each difference from the spec)
describe('the real content', () => {
  const verses = releasedVerses(dir);
  const places = v.parse(Places, JSON.parse(readFileSync(path.join(dir, 'places.json'), 'utf8')));
  const stories = v.parse(Stories, JSON.parse(readFileSync(path.join(dir, 'stories.json'), 'utf8')));
  const lists = buildLists({ verses, intros: releasedIntros(dir), places, stories }, quran);
  const ids = (id: List['id']) => list(lists, id)?.groups.flatMap((g) => g.rows.map((r) => `${r.key}#${r.point}`)) ?? [];
  const rows = (id: List['id']) => list(lists, id)?.groups.reduce((n, g) => n + g.rows.length, 0) ?? 0;
  const verseCount = (id: List['id']) => new Set(keys(list(lists, id))).size;

  it('calls: 11 «يا أيها الذين آمنوا», 3 «يا بني إسرائيل», 10 others (an addressee called fewer than three times)', () => {
    const call = list(lists, 'call')!;
    expect(call.groups.map((g) => g.rows.map((r) => r.key))).toEqual([
      ['2:104', '2:153', '2:172', '2:178', '2:183', '2:208', '2:254', '2:264', '2:267', '2:278', '2:282'],
      ['2:40', '2:47', '2:122'],
      ['2:21', '2:33', '2:35', '2:54', '2:55', '2:61', '2:132', '2:168', '2:179', '2:197'],
    ]);
    expect(call.groups[2]!.title).toBe(OTHER_CALLS);
    expect(call.groups[0]!.title).toMatch(/^⟪[^⟫]+⟫$/);
  });

  it('questions to the Prophet ﷺ: 8 in 7 verses', () => {
    expect(keys(list(lists, 'asked'))).toEqual(['2:186', '2:189', '2:215', '2:217', '2:219', '2:219', '2:220', '2:222']);
  });

  it('Allah’s names at verse ends: 61 verses (1:3 and 2:160 since «أنا» and a verse of names alone, D99 audit)', () => {
    expect(keys(list(lists, 'names')).toSorted(byVerse)).toEqual(
      ['1:1', '1:3'].concat(
        [
          19, 20, 29, 32, 37, 54, 95, 96, 106, 109, 110, 115, 127, 128, 129, 137, 143, 148, 158, 160, 163, 173, 181, 182, 192, 199, 207, 209, 215, 218, 220,
          224, 225, 226, 227, 228, 231, 233, 234, 235, 237, 240, 244, 246, 247, 255, 256, 259, 260, 261, 263, 265, 267, 268, 271, 273, 282, 283, 284,
        ].map((a) => `2:${a}`),
      ),
    );
    expect(
      list(lists, 'names')!
        .groups.slice(0, 2)
        .map((g) => g.rows.length),
    ).toEqual([6, 6]);
  });

  it('46 of those verses open a point on why the verse ends so; A9 added 2:32, 2:115, 2:128, 2:207, 2:226, 2:231, 2:237', () => {
    const open = list(lists, 'names')!.groups.flatMap((g) => g.rows.filter((r) => r.point).map((r) => `${r.key}#${r.point}`));
    expect(open).toHaveLength(46);
    expect(open).toEqual(expect.arrayContaining(['2:160#e2', '2:32#e0', '2:115#e3', '2:128#e4', '2:207#e2', '2:226#e0', '2:231#e5', '2:237#e2']));
  });

  it('reasons: 30 points in 29 verses, by al-Muharrar’s verdict (A2, and A1 for 2:219): 28 established, 2 not', () => {
    const reason = list(lists, 'reason')!;
    expect([rows('reason'), verseCount('reason')]).toEqual([30, 29]);
    expect(reason).toMatchObject({ name: REASON_TAG, title: REASON_TAG });
    expect(reason.groups.map((g) => [g.title, g.rows.map((r) => `${r.key}#${r.point}`)])).toEqual([
      [REASON_TAG, expect.arrayContaining(['2:187#p0', '2:187#p1', '2:220#p0', '2:231#p0'])],
      [REASON_UNPROVEN_GROUP, ['2:115#p0', '2:219#p0']],
    ]);
    expect(reason.groups[0]!.rows).toHaveLength(28);
  });

  it('rulings: 770 rows in 191 verses, each filed under its topic (A4; re-sorted by the ruling-or-lesson criterion in writer.md; the D99 audit filed 9 disagreement lessons and 4 points on rulings no lesson gave; 2:282 split its witness lesson in three and its writing lesson in two), in the topics.ts order', () => {
    expect([rows('rulings'), verseCount('rulings')]).toEqual([770, 191]);
    const groups = list(lists, 'rulings')!.groups;
    expect(groups.map((g) => g.rows.length)).toEqual([100, 39, 3, 59, 43, 33, 68, 26, 34, 35, 53, 73, 23, 26, 10, 32, 83, 30]);
    // «أحكام أخرى» holds none now: the lightning and plague lessons are manners (2:20, 2:243), so its empty shelf is not shown
    expect(groups.map((g) => g.title)).toEqual(RULING_TOPICS.filter((t) => t !== 'other').map((t) => topicLabels[t]));
  });

  it('seeming conflicts: 47 in 42 verses (A6, and 2:105, 2:113 in the D99 audit), 40 against another verse, 5 within one, 2 against a hadith', () => {
    const conflict = list(lists, 'conflict')!.groups[0]!.rows;
    expect([conflict.length, new Set(conflict.map((r) => r.key)).size]).toEqual([47, 42]);
    // every row says what its verse is set against, from the point's `against` (D92: the writer's field, which the gate
    // requires on every reconciling point; the pins move with each surah, this does not)
    expect(conflict.filter((r) => !r.note).map((r) => `${r.key}#${r.point}`)).toEqual([]);
    expect(conflict.filter((r) => r.note === CONFLICT_NOTES.verse)).toHaveLength(40);
    expect(conflict.filter((r) => r.note === CONFLICT_NOTES.hadith).map((r) => `${r.key}#${r.point}`)).toEqual(['2:253#p2', '2:260#l10']);
    expect(conflict.filter((r) => r.point?.startsWith('l')).map((r) => `${r.key}#${r.point}`)).toEqual([
      '2:105#l10',
      '2:113#l6',
      '2:186#l0',
      '2:194#l4',
      '2:210#l4',
      '2:260#l10',
    ]);
    expect(conflict.filter((r) => r.note === CONFLICT_NOTES.within).map((r) => `${r.key}#${r.point}`)).toEqual([
      '2:17#p2',
      '2:29#p6',
      '2:35#p6',
      '2:116#p5',
      '2:178#p1',
    ]);
  });

  it('similar wording: 111 verses compare 139 pairs, by `compares` (D99 audit); 48 inside v1, 22 both ways, so 26 reverse pairs', () => {
    const pairs = similarPairs(verses);
    const ready = new Set(verses.map((c) => c.key));
    const uniq = new Set(pairs.map((x) => `${x.key}>${x.pair}`));
    const inside = [...uniq].filter((x) => ready.has(x.split('>')[1]!));
    const both = inside.filter((x) => uniq.has(x.split('>').toReversed().join('>')));
    expect([new Set(pairs.map((x) => x.key)).size, uniq.size, inside.length, both.length]).toEqual([111, 139, 48, 22]);
    const back = new Set([...similarBack(verses)].flatMap(([k, items]) => items.map((x) => `${x.from}>${k}`)));
    expect(back.size).toBe(26);
    expect(rows('similar')).toBe(pairs.length);
  });

  it('readings as they stand; virtues, prayers (each one a quote at its verse calls a prayer), parables and abrogation as A6 marked them; no places yet', () => {
    expect([rows('reading'), verseCount('reading')]).toEqual([29, 26]);
    expect(ids('virtue')).toEqual(['1:0#p5', '2:0#p4', '2:136#p11', '2:156#l2', '2:201#l1', '2:255#p0', '2:255#p1', '2:285#p8', '2:286#p9']);
    expect(ids('prayer')).toEqual([
      '1:6#p0',
      '1:7#p0',
      '2:126#p0',
      '2:127#p6',
      '2:128#p0',
      '2:129#p1',
      '2:201#p1',
      '2:250#p1',
      '2:260#p0',
      '2:285#p6',
      '2:286#p3',
    ]);
    expect(ids('parable')).toEqual(['2:17#p0', '2:19#p0', '2:26#p1', '2:171#p0', '2:261#p0', '2:264#p4', '2:265#p5', '2:266#p5']);
    // the D99 audit marked twelve more points that say a verse's ruling was lifted, or what it lifted
    expect([rows('abrogation'), verseCount('abrogation')]).toEqual([32, 30]);
    expect(ids('abrogation')).toEqual(
      expect.arrayContaining([
        '2:106#p1',
        '2:115#p7',
        '2:190#p3',
        '2:191#p7',
        '2:194#p5',
        '2:215#p4',
        '2:217#p2',
        '2:219#p9',
        '2:240#p4',
        '2:284#p3',
        '2:283#l3',
        '2:3#p5',
        '2:62#p5',
        '2:144#p4',
        '2:178#p2',
        '2:185#p5',
        '2:216#p1',
        '2:228#p2',
        '2:229#p9',
        '2:236#p8',
        '2:237#p1',
        '2:282#p2',
        '2:282#p5',
      ]),
    );
  });

  it('places (A7): the 9 places the Quran names in al-Baqara, one row per verse (not «مصرًا», any town, nor «هذا البلد»)', () => {
    const place = list(lists, 'place')!;
    expect(place.groups.map((g) => [g.title, g.rows.map((r) => r.key)])).toEqual([
      ['بابل', ['2:102']],
      ['الطور', ['2:63', '2:93']],
      ['الكعبة', ['2:125', '2:127', '2:158']],
      ['مقام إبراهيم', ['2:125']],
      ['المسجد الحرام', ['2:144', '2:149', '2:150', '2:191', '2:196', '2:217']],
      ['الصفا', ['2:158']],
      ['المروة', ['2:158']],
      ['عرفات', ['2:198']],
      ['المشعر الحرام', ['2:198']],
    ]);
    expect(rows('place')).toBe(17);
  });

  it('stories: 15 from stories.json (A6), a row for each verse of a story’s range, 50 in all', () => {
    const story = list(lists, 'story')!;
    expect(story.groups).toHaveLength(15);
    expect(rows('story')).toBe(50);
    expect(story.groups.map((g) => g.rows.length)).toEqual([10, 2, 4, 2, 5, 2, 2, 7, 1, 5, 1, 6, 1, 1, 1]);
    const cow = story.groups.find((g) => g.title === 'قصة البقرة')!;
    expect(cow.rows.map((r) => r.key)).toEqual(['2:67', '2:68', '2:69', '2:70', '2:71', '2:72', '2:73']);
    expect(cow.rows.every((r) => r.point)).toBe(true);
  });

  it('groups (D99): every group al-Baqara speaks of by its religion or people, in the order it introduces them', () => {
    const card = (name: string) => JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8'));
    const all = buildLists({ verses, intros: releasedIntros(dir), communities: card('communities') }, quran);
    const groups = list(all, 'community')!.groups;
    expect(groups.map((g) => g.title)).toEqual([
      'المؤمنون',
      'الكفار',
      'المنافقون',
      'أهل الكتاب',
      'بنو إسرائيل',
      'اليهود',
      'النصارى',
      'الصابئون',
      'المشركون',
      'الملائكة',
    ]);
    // Mujahid's division at the head of al-Baqara: four verses on the believers, two on the disbelievers, then the hypocrites
    const at = (title: string) => new Set(groups.find((g) => g.title === title)!.rows.map((r) => r.key));
    expect(['2:2', '2:3', '2:4', '2:5'].every((k) => at('المؤمنون').has(k))).toBe(true);
    expect(['2:6', '2:7'].every((k) => at('الكفار').has(k))).toBe(true);
    expect(['2:8', '2:9', '2:10'].every((k) => at('المنافقون').has(k))).toBe(true);
    expect(at('الصابئون')).toEqual(new Set(['2:62']));
  });

  it('writes the same lists as files through the build’s own route', () => {
    const files = listsOf(verses, [dir], quran);
    // the build also reads the other card files: the people the Quran names, the groups of people, the stories
    const card = (name: string) => JSON.parse(readFileSync(path.join(dir, `${name}.json`), 'utf8'));
    const withCards = buildLists(
      { verses, intros: releasedIntros(dir), places, people: card('people'), communities: card('communities'), stories: card('stories') },
      quran,
    );
    expect((files.get('fihris/lists.json') as ListCount[]).map((x) => x.id)).toEqual(withCards.map((l) => l.id));
    expect(withCards.map((l) => l.id)).toEqual(expect.arrayContaining(['person', 'community', 'place']));
    expect([...files.keys()].filter((k) => k.startsWith('fihris/verse-lists/'))).toHaveLength(verses.filter((c) => c.status === 'ready').length);
  });
}, 30_000);
