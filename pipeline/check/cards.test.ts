// The knowledge layer's card rules (cards.ts; spec §2.2, §3.8, §3.10, §4.4, §4.6): for each, a case that must fail and one
// that must pass, then the cards as content/ holds them.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardIssues, checkCards, type CardsContext, type CardsInput } from './cards.ts';
import { LAYER_ERRORS } from './rules.ts';
import type { Person, Sentence, VerseContent } from '../../src/lib/content/schema.ts';

const SEG = 'tabari:2:67';
const segs: Record<string, string> = {
  [SEG]: 'وهذه قصة البقرة التي أمر الله بني إسرائيل بذبحها، ليظهر لهم القاتل.',
  'tabari:2:102': 'وأما بابل فإنها بلد معروف بالعراق، وكان فيه السحر.',
};
const ctx: CardsContext = {
  segment: (id) => (segs[id] ? { text: segs[id]! } : null),
  verseWords: (key) => ({ '2:67': 20, '2:102': 70, '2:198': 30 })[key] ?? null,
  rules: { segText: (id) => segs[id] ?? null },
};
const person = (extra: Partial<Person> = {}): Person => ({
  id: 'x',
  name: 'فلان',
  full: 'فلان',
  aliases: ['فلان'],
  kind: 'story',
  card: 'فلان: رجل ذكره المفسرون.',
  source: 'الطبري، جامع البيان (tabari:2:259): «نص»',
  ...extra,
});
const verse = (key: string, points: VerseContent['points'] = []) => ({ key, points, lessons: [], eloquence: [] });
const verses = (...keys: string[]) => new Map(keys.map((k) => [k, verse(k)]));
const s = (text: string, quote = 'قصة البقرة التي أمر الله بني إسرائيل بذبحها', seg = SEG): Sentence => ({ text, cites: [{ seg, quote }] });
const group = (text: string) => ({ id: 'yahud', name: 'اليهود', aliases: ['اليهود'], card: [s(text)] });
const run = (input: Partial<CardsInput>) => checkCards({ people: [], verses: verses(), ...input }, ctx);
/** the glossary as content/ holds it: its creed entries say what a card speaking of creed is (D92) */
const GLOSSARY = JSON.parse(readFileSync(new URL('../../content/glossary.json', import.meta.url), 'utf8')) as CardsInput['glossary'];

describe('card-yasir, card-unnamed (person cards)', () => {
  it('fails a source citing ibn-kathir: without al-Yasir’s name, and passes it named or another book', async () => {
    const r = await run({
      people: [
        person({ id: 'a', source: 'وابن كثير عند البقرة ١٣٠ (ibn-kathir:2:130): «يعقوب بن إسحاق»' }),
        person({ id: 'b', source: '«اليسير في اختصار تفسير ابن كثير»، البقرة ٢٥٨ (ibn-kathir:2:258): «ملك بابل»' }),
        person({ id: 'c' }),
      ],
    });
    expect(r.map((i) => [i.rule, i.where, i.level])).toEqual([['card-yasir', 'people:a.source', 'error']]);
  });
  it('fails a card for someone the Quran left unnamed that does not say so', async () => {
    const r = await run({
      people: [
        person({ id: 'armiya', identifies: ['2:259'], card: 'أورميا بن حلقيا: قال وهب إنه الرجل الذي مرّ على القرية.' }),
        person({ id: 'uzayr', identifies: ['2:259'], card: 'عزير: قال كثير من المفسرين إنه الرجل الذي مرّ على القرية، والقرآن لم يسمِّ ذلك الرجل.' }),
      ],
    });
    expect(r.map((i) => [i.rule, i.where])).toEqual([['card-unnamed', 'people:armiya.card']]);
  });
  it('fails a card that shows no source, or speaks of creed on our own files only (card-source)', async () => {
    const r = await run({
      people: [
        person({ id: 'a', source: 'src/lib/content/books.ts' }),
        person({ id: 'b', kind: 'author', source: 'src/lib/content/books.ts' }),
        person({ id: 'c', kind: 'author', card: 'فلان: عالم يخالف منهج السلف.', source: 'src/lib/content/books.ts (قرار)' }),
        person({ id: 'd', card: 'فلان: قال الذهبي إنه تلبّس ببدعة.', source: 'الذهبي، سير أعلام النبلاء، ج٧ ص٣٦١؛ src/x.ts' }),
        person({ id: 'e', card: 'أبو موسى الأشعري: صحابي.' }),
      ],
      glossary: GLOSSARY,
    });
    // the people's issues (the glossary's own definitions are checked elsewhere)
    expect(r.filter((i) => i.where.startsWith('people:')).map((i) => [i.rule, i.where])).toEqual([
      ['card-source', 'people:a.source'],
      ['card-source', 'people:c.source'],
    ]);
  });
  it('reads creed from the glossary’s creed entries and the card’s marks, folded, not from a list of stems (D92)', async () => {
    const author = (id: string, card: string) => person({ id, kind: 'author', card, source: 'src/lib/content/books.ts' });
    const r = await run({
      people: [
        // the old stems missed these: a sect with no stem, «اهل السنة» without its hamza, a vowel mark inside a word
        author('a', 'فلان: كان على مذهب الحلولية.'),
        author('b', 'فلان: من اهل السنة.'),
        author('c', 'فلان: ردّ على المُعتزلة.'),
        // a creed entry marked as a term
        author('d', 'فلان: عالم ألّف في ⟦t:tafwid⟧ذلك⟦/t⟧.'),
        // no creed: a companion's name, and words that only look like a stem («أبدع» is not «بدعة»)
        author('e', 'فلان: صاحب كتاب أبدع فيه، يروي عن أبي موسى الأشعري.'),
      ],
      glossary: GLOSSARY,
    });
    const mine = r.filter((i) => i.where.startsWith('people:'));
    expect(mine.map((i) => i.where)).toEqual(['people:a.source', 'people:b.source', 'people:c.source', 'people:d.source']);
    expect(mine[0]!.message).toContain('speaks of creed');
  });
  it('makes a switched card rule an error', async () => {
    const was = LAYER_ERRORS['card-yasir'];
    LAYER_ERRORS['card-yasir'] = true;
    try {
      expect((await run({ people: [person({ source: '(ibn-kathir:2:130)' })] })).map((i) => i.level)).toEqual(['error']);
    } finally {
      LAYER_ERRORS['card-yasir'] = was;
    }
  });
});

describe('card-cites, story-file (stories)', () => {
  const story = { id: 'cow', title: 'قصة البقرة', from: '2:67', to: '2:68', people: [] as string[] };
  it('passes a story over finished verses whose intro quotes its segment', async () => {
    expect(await run({ verses: verses('2:67', '2:68'), stories: [{ ...story, intro: [s('أمر الله بني إسرائيل أن يذبحوا بقرة.')] }] })).toEqual([]);
  });
  it('fails a quote not in its segment, an unknown segment, a range over unfinished verses, a person with no card', async () => {
    const r = await run({
      verses: verses('2:67'),
      stories: [
        {
          ...story,
          people: ['musa'],
          intro: [s('أمر الله بني إسرائيل أن يذبحوا بقرة.', 'قصة الحوت الذي ابتلع يونس عليه السلام'), s('وذبحوها.', 'قصة البقرة التي أمر الله', 'tabari:9:9')],
        },
      ],
    });
    expect(r.map((i) => [i.rule, i.where])).toEqual([
      ['story-file', 'stories:cow.from'],
      ['story-file', 'stories:cow.people'],
      ['card-cites', 'stories:cow.intro[0].cites[0]'],
      ['card-cites', 'stories:cow.intro[1].cites[0]'],
    ]);
  });
  it('holds the intro to the verse rules: a report from the books of the Jews and Christians without its verdict', async () => {
    const r = await run({
      verses: verses('2:67', '2:68'),
      stories: [{ ...story, intro: [s('ونقل وهب بن منبه عن بعض علماء بني إسرائيل أن البقرة كانت لرجل بارّ بأمه.')] }],
    });
    expect(r.filter((i) => i.rule === 'story-file').map((i) => [i.where, i.message.slice(0, 12)])).toEqual([['stories:cow.intro[0]', '[isr-phrase]']]);
  });
});

describe('place-file, place-dispute (places)', () => {
  const babil = { id: 'babil', name: 'بابل', aliases: ['بابل'], card: [s('بابل بلد معروف بالعراق.', 'فإنها بلد معروف بالعراق', 'tabari:2:102')] };
  const where = verse('2:102', [
    {
      q: 'أين كانت ⟦2:102:30⟧؟',
      kind: 'disagreement',
      sentences: [],
      views: [
        { label: 'بالعراق', holders: [], sentences: [] },
        { label: 'جبل دماوند', holders: [], sentences: [] },
      ],
    },
  ]);
  it('warns on a place whose verse gives two views on where it is, with no `disputed`, and passes it pointed to', async () => {
    const vs = new Map([['2:102', where]]);
    expect((await run({ verses: vs, places: [{ ...babil, named: [{ key: '2:102', words: [30, 30] }] }] })).map((i) => [i.rule, i.level])).toEqual([
      ['place-dispute', 'warning'],
    ]);
    expect(await run({ verses: vs, places: [{ ...babil, named: [{ key: '2:102', words: [30, 30] }], disputed: { key: '2:102', point: 'p0' } }] })).toEqual([]);
  });
  it('reads a dispute from a heading that asks what or where the place is, never from one that only names it', async () => {
    const asked = (q: string) => new Map([['2:102', verse('2:102', [{ ...where.points[0]!, q }])]]);
    const warns = async (q: string) => (await run({ verses: asked(q), places: [{ ...babil, named: [{ key: '2:102', words: [30, 30] }] }] })).length;
    for (const q of ['أين ⟦2:102:30⟧؟', 'ما المقصود بـ⟦2:102:30⟧؟', 'ما ⟦2:102:30⟧؟', 'أين بابل؟']) expect(await warns(q), q).toBe(1);
    for (const q of ['ما المقصود بذكر ⟦2:102:30⟧ هنا؟', 'هل كانت بابل بلد سحر؟', 'أين يتعلّم الناس السحر؟', 'حكم تعلّم السحر في بابل'])
      expect(await warns(q), q).toBe(0);
  });
  it('fails a place named at an unfinished verse or outside its words, or disputed at no point', async () => {
    const r = await run({
      verses: new Map([['2:102', where]]),
      places: [
        {
          ...babil,
          named: [
            { key: '2:103', words: [1, 1] },
            { key: '2:102', words: [30, 99] },
          ],
          disputed: { key: '2:102', point: 'p4' },
        },
      ],
    });
    expect(r.map((i) => [i.rule, i.where])).toEqual([
      ['place-file', 'places:babil.named[0]'],
      ['place-file', 'places:babil.named[1].words'],
      ['place-file', 'places:babil.disputed'],
    ]);
  });
});

describe('card-named, named-unlisted (where the Quran names a person or a group, D92)', () => {
  // 2:67 «وَإِذۡ قَالَ مُوسَىٰ لِقَوۡمِهِۦٓ…»: «موسى» is its third word
  const words = (key: string) => (key === '2:67' ? ['وَإِذۡ', 'قَالَ', 'مُوسَىٰ', 'لِقَوۡمِهِۦٓ'].map((dk, i) => ({ p: i + 1, dk })) : null);
  const musa = (named?: Person['named']) => person({ id: 'musa', name: 'موسى', full: 'موسى', aliases: ['موسى'], kind: 'quran', ...(named ? { named } : {}) });
  const runQ = (input: Partial<CardsInput>) => checkCards({ people: [], verses: verses('2:67'), ...input }, { ...ctx, quran: words });
  it('passes a card that lists the verse naming it, and warns (an early warning only) on one that does not', async () => {
    expect(await runQ({ people: [musa([{ key: '2:67', words: [3, 3] }])] })).toEqual([]);
    expect((await runQ({ people: [musa()] })).map((i) => [i.rule, i.level, i.where])).toEqual([['named-unlisted', 'warning', 'people:musa.named']]);
    // a scholar's card is never a Quran name
    expect(await runQ({ people: [{ ...musa(), kind: 'scholar' }] })).toEqual([]);
  });
  it('fails a row at a verse that is not finished, or at words outside it', async () => {
    const r = await runQ({
      people: [
        musa([
          { key: '2:67', words: [3, 3] },
          { key: '2:68', words: [1, 1] },
          { key: '2:67', words: [3, 21] },
        ]),
      ],
    });
    expect(r.map((i) => [i.rule, i.level, i.where])).toEqual([
      ['card-named', 'error', 'people:musa.named[1]'],
      ['card-named', 'error', 'people:musa.named[2].words'],
    ]);
    const bani = {
      id: 'bani-israil',
      name: 'بنو إسرائيل',
      aliases: ['بني إسرائيل'],
      card: [s('هم ذرية يعقوب.')],
      named: [{ key: '2:68', words: [1, 2] as [number, number] }],
    };
    expect((await runQ({ communities: [bani] })).map((i) => [i.rule, i.where])).toEqual([['card-named', 'communities:bani-israil.named[0]']]);
  });
});

describe('community-scope (groups)', () => {
  it('warns on a card sentence about the group today, never on a quote', async () => {
    expect((await run({ communities: [group('واليهود اليوم على ما وصفهم الله.')] })).map((i) => [i.rule, i.level])).toEqual([['community-scope', 'warning']]);
    expect(await run({ communities: [group('وقال الطبري: «وهذه قصة البقرة اليوم».')] })).toEqual([]);
    expect(await run({ communities: [group('ووصفهم الله بالعناد في هذه الآيات.')] })).toEqual([]);
  });
});

describe('card-cites, card-marks, holder-card (the glossary, D92)', () => {
  const term = (text: string, quote?: string) => ({ id: 'baqara-qissa', label: 'قصة البقرة', definition: [s(text, quote)] });
  const held = (holders: string[]) =>
    new Map([['2:67', verse('2:67', [{ q: 'س؟', views: [{ label: 'قول', holders, sentences: [s('ج.')] }] }] as VerseContent['points'])]]);
  it('fails a definition whose quote is not in its segment, or whose name mark names no card', async () => {
    expect(await run({ glossary: [term('قصة البقرة.')] })).toEqual([]);
    expect((await run({ glossary: [term('قصة البقرة.', 'قصة الحوت')] })).map((i) => i.rule)).toEqual(['card-cites']);
    expect((await run({ glossary: [term('رواها ⟦n:nobody⟧فلان⟦/n⟧.')] })).map((i) => [i.rule, i.where])).toEqual([
      ['card-marks', 'glossary:baqara-qissa.definition[0].text'],
    ]);
    expect(await run({ people: [person()], glossary: [term('رواها ⟦n:x⟧فلان⟦/n⟧.')] })).toEqual([]);
  });
  it('fails a holder that opens neither a person nor a glossary entry listing it', async () => {
    expect((await run({ verses: held(['المالكية']) })).map((i) => [i.rule, i.text])).toEqual([['holder-card', 'المالكية']]);
    expect(await run({ verses: held(['المالكية']), glossary: [{ ...term('قصة البقرة.'), holders: ['المالكية'] }] })).toEqual([]);
    expect(await run({ verses: held(['فلان']), people: [person()] })).toEqual([]);
  });
});

describe('card-quran (the Quran drawn from the mushaf data, D37)', () => {
  it('fails Quran typed in a card, or in a source outside a book’s «…», and a token to no words; passes tokens and a book’s own ﴿…﴾', async () => {
    const r = await run({
      people: [
        person({ id: 'a', card: 'فلان: قال تعالى: ﴿وإن يونس لمن المرسلين﴾.' }),
        person({ id: 'b', source: 'الطبري (tabari:2:67): «نص»؛ والآية الصافات ١٣٩: ﴿وإن يونس لمن المرسلين﴾' }),
        person({ id: 'c', card: 'فلان: قال تعالى: ⟦2:67:1-3⟧.', source: 'الطبري (tabari:2:67): «عن أبي العالية في قوله: ﴿اهبطوا مصرا﴾ قال»' }),
        person({ id: 'd', card: 'فلان: ⟦2:67:19-22⟧.' }),
        person({ id: 'e', card: 'فلان: ⟦9:999:1⟧.' }),
        person({ id: 'f', source: 'الطبري (tabari:2:30): «نص»؛ وسورة البقرة، الآية ٣٦: «بعضكم لبعض عدو»' }),
        person({ id: 'g', source: 'الطبري، الآية ٢:١٨٦ (tabari:2:186): «عن أبي رجاء قال: فليدعوني»؛ وسورة البقرة، الآية ٣٦' }),
      ],
    });
    expect(r.filter((i) => i.rule === 'card-quran').map((i) => [i.where, i.level])).toEqual([
      ['people:a.card', 'error'],
      ['people:b.source', 'error'],
      ['people:d.card', 'error'],
      ['people:e.card', 'error'],
      ['people:f.source', 'error'],
    ]);
  });
});

describe('the cards as content/ holds them', () => {
  it('passes every card (A1 named al-Yasir in the 16 sources spec §1 listed; A7 wrote the groups and places)', async () => {
    expect((await cardIssues()).filter((i) => i.level === 'error')).toEqual([]);
  });
  // place-dispute (§3.10) reads the heading: only a question about the place itself is a dispute on where it is. The
  // points that only name the place while asking something else (2:126 Makkah a sanctuary before Ibrahim's prayer,
  // 2:144 where the one praying looks, 2:196 where the one kept from finishing slaughters, 2:217 why «المسجد الحرام»
  // is named there, 2:158 the ruling on the sa'y) once warned, and a `disputed` link would have misled.
  it('warns on no card', async () => {
    expect((await cardIssues()).filter((i) => i.level === 'warning')).toEqual([]);
  });
}, 30_000);
