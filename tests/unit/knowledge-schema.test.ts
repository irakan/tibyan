// The knowledge layer's schema additions (spec §2.2, D85): each new field, valid and invalid; the per-kind checks the
// gate makes on them (pipeline/check/verse.ts kindErrors); and every content file as it stands still parsing.
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import {
  Communities,
  Glossary,
  Community,
  People,
  Person,
  Place,
  Places,
  Point,
  PointRef,
  Prayer,
  Stories,
  Story,
  SurahIntro,
  VerseContent,
  View,
  WhoLine,
  Sentence,
  type Point as PointT,
  type VerseContent as Verse,
} from '../../src/lib/content/schema.ts';
import { RULING_TOPICS, topicLabels } from '../../src/lib/content/topics.ts';
import { kindErrors } from '../../pipeline/check/verse.ts';
import { root } from './data.ts';

// a verse file valid against the schema (generated test data); headings and labels below are not Quran text
const base = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/content/verses/1/1.json'), 'utf8')) as Verse;
const sentence = base.summary[0]!;
const point = (kind: PointT['kind'], extra: Record<string, unknown> = {}) => ({ q: `سؤال من نوع ${kind}`, kind, sentences: [sentence], ...extra });
const ok = (schema: v.GenericSchema, x: unknown) => v.safeParse(schema, x).success;
const cite = { seg: 'muharrar-asbab:2:158', quote: 'سبب نزول الآية ما رواه البخاري' };

describe('topics', () => {
  it('is a fixed list of 17 ids, each with a plain label, and never «الأيمان»', () => {
    expect(RULING_TOPICS).toHaveLength(19);
    expect(new Set(RULING_TOPICS).size).toBe(19);
    expect(Object.keys(topicLabels)).toEqual([...RULING_TOPICS]);
    for (const t of RULING_TOPICS) expect(topicLabels[t]).toMatch(/^[\u0600-\u06ff ]+$/);
    expect(Object.values(topicLabels).join(' ')).not.toMatch(/الأيمان/);
    expect(topicLabels.yamin).toBe('الحلف واليمين');
  });
});

describe('Sentence.isr and View.isr', () => {
  it('take only true', () => {
    expect(ok(Sentence, { ...sentence, isr: true })).toBe(true);
    expect(ok(Sentence, { ...sentence, isr: false })).toBe(false);
    expect(ok(Sentence, { ...sentence, isr: 'yes' })).toBe(false);
    const view = { label: 'قول', holders: ['وهب بن منبه'], sentences: [sentence] };
    expect(ok(View, { ...view, isr: true })).toBe(true);
    expect(ok(View, view)).toBe(true);
    expect(ok(View, { ...view, isr: 1 })).toBe(false);
  });
});

describe('Point.reason', () => {
  it('takes a verdict and an exact cite', () => {
    expect(ok(Point, point('reason', { reason: { verdict: 'established', cite } }))).toBe(true);
    expect(ok(Point, point('reason', { reason: { verdict: 'not-established', cite } }))).toBe(true);
  });
  it('refuses another verdict, or a missing or malformed cite', () => {
    expect(ok(Point, point('reason', { reason: { verdict: 'weak', cite } }))).toBe(false);
    expect(ok(Point, point('reason', { reason: { verdict: 'established' } }))).toBe(false);
    expect(ok(Point, point('reason', { reason: { verdict: 'established', cite: { seg: 'muharrar-asbab:2:158' } } }))).toBe(false);
  });
});

describe('Point.unnamed', () => {
  it("takes 'm' or 'f', agreeing with the thing unnamed", () => {
    expect(ok(Point, point('disagreement', { unnamed: 'm' }))).toBe(true);
    expect(ok(Point, point('disagreement', { unnamed: 'f' }))).toBe(true);
    expect(ok(Point, point('disagreement', { unnamed: true }))).toBe(false);
    expect(ok(Point, point('disagreement', { unnamed: 'n' }))).toBe(false);
  });
});

describe('Point.lists', () => {
  it('takes marks from the closed list, each once', () => {
    expect(ok(Point, point('meaning', { lists: ['virtue'] }))).toBe(true);
    expect(ok(Point, point('meaning', { lists: ['parable', 'story'] }))).toBe(true);
    expect(ok(Point, point('lesson', { lists: ['conflict'] }))).toBe(true);
    expect(ok(Point, point('meaning', { lists: ['abrogation'] }))).toBe(true);
  });
  it('refuses an empty list, a repeat, and a mark outside the list (no free-text tags, D64)', () => {
    expect(ok(Point, point('meaning', { lists: [] }))).toBe(false);
    expect(ok(Point, point('meaning', { lists: ['virtue', 'virtue'] }))).toBe(false);
    expect(ok(Point, point('meaning', { lists: ['angels'] }))).toBe(false);
    expect(ok(Point, point('meaning', { lists: 'virtue' }))).toBe(false);
  });
});

describe('Point.topic', () => {
  it('takes a topic id from topics.ts', () => {
    for (const t of RULING_TOPICS) expect(ok(Point, point('ruling', { topic: t }))).toBe(true);
    expect(ok(Point, point('ruling', { topic: 'aiman' }))).toBe(false);
    expect(ok(Point, point('ruling', { topic: 'العقيدة والتوحيد' }))).toBe(false);
  });
});

describe('PointRef', () => {
  it('is a section letter and an index, or the summary', () => {
    for (const r of ['p0', 'l12', 'e3', 'summary']) expect(ok(PointRef, r)).toBe(true);
    for (const r of ['p', 'x1', 'P1', 'p-1', 'summary0', 'points[0]', '']) expect(ok(PointRef, r)).toBe(false);
  });
});

describe('WhoLine and VerseContent.who', () => {
  const line = { kind: 'addressee', point: 'p0', words: [1, 3], line: sentence };
  it('takes a kind, a point, a word span and a cited line, each but the point optional', () => {
    expect(ok(WhoLine, line)).toBe(true);
    expect(ok(WhoLine, { kind: 'meant', point: 'p2' })).toBe(true);
    expect(ok(WhoLine, { kind: 'unnamed', point: 'p2', words: [4, 4] })).toBe(true);
    expect(ok(WhoLine, { kind: 'story', point: 'summary' })).toBe(true);
  });
  it('refuses another kind, a bad point, a backwards or zero span, an uncited line', () => {
    expect(ok(WhoLine, { ...line, kind: 'speaker-to' })).toBe(false);
    expect(ok(WhoLine, { ...line, point: 'points[0]' })).toBe(false);
    expect(ok(WhoLine, { kind: 'meant' })).toBe(false);
    expect(ok(WhoLine, { ...line, words: [3, 1] })).toBe(false);
    expect(ok(WhoLine, { ...line, words: [0, 2] })).toBe(false);
    expect(ok(WhoLine, { ...line, words: [1.5, 2] })).toBe(false);
    expect(ok(WhoLine, { ...line, line: { text: 'الكلام هنا موجَّه إلى المؤمنين.', cites: [] } })).toBe(false);
  });
  it('has at most three lines on a verse', () => {
    expect(ok(VerseContent, { ...base, who: [line, line, line] })).toBe(true);
    expect(ok(VerseContent, { ...base, who: [line, line, line, line] })).toBe(false);
    expect(ok(VerseContent, { ...base, who: [] })).toBe(true);
  });
});

describe('VerseContent.prayers', () => {
  it('takes word spans, each with an optional point', () => {
    expect(ok(Prayer, { words: [1, 4] })).toBe(true);
    expect(ok(Prayer, { words: [1, 4], point: 'p1' })).toBe(true);
    expect(ok(VerseContent, { ...base, prayers: [{ words: [1, 4] }, { words: [6, 9], point: 'e0' }] })).toBe(true);
  });
  it('refuses a missing or backwards span, a bad point, and an empty list', () => {
    expect(ok(Prayer, { point: 'p1' })).toBe(false);
    expect(ok(Prayer, { words: [4, 1] })).toBe(false);
    expect(ok(Prayer, { words: [1, 4], point: 'q1' })).toBe(false);
    expect(ok(VerseContent, { ...base, prayers: [] })).toBe(false);
  });
});

describe('Person.identifies', () => {
  const card = { id: 'armiya', name: 'أورميا', full: 'أورميا بن حلقيا', aliases: ['أورميا'], kind: 'story', card: 'نص البطاقة.', source: 'مصدر البطاقة.' };
  it('takes verse keys', () => {
    expect(ok(Person, card)).toBe(true);
    expect(ok(Person, { ...card, identifies: ['2:259'] })).toBe(true);
    expect(ok(Person, { ...card, identifies: ['2:258', '2:259'] })).toBe(true);
  });
  it('refuses an empty list or a malformed key', () => {
    expect(ok(Person, { ...card, identifies: [] })).toBe(false);
    expect(ok(Person, { ...card, identifies: ['2-259'] })).toBe(false);
    expect(ok(Person, { ...card, identifies: '2:259' })).toBe(false);
  });
});

describe('Story', () => {
  const story = { id: 'cow', title: 'قصة البقرة', from: '2:67', to: '2:73', intro: [sentence], people: ['musa'] };
  it('takes an id, a short title, a range forwards in one surah, one or two cited intro sentences, people', () => {
    expect(ok(Story, story)).toBe(true);
    expect(ok(Story, { ...story, from: '2:102', to: '2:102' })).toBe(true);
    expect(ok(Story, { ...story, intro: [sentence, sentence], people: [] })).toBe(true);
  });
  it('refuses a bad id, a long or empty title, a backwards or cross-surah range, no intro or three sentences', () => {
    expect(ok(Story, { ...story, id: 'Cow Story' })).toBe(false);
    expect(ok(Story, { ...story, title: 'قصة' })).toBe(false);
    expect(ok(Story, { ...story, title: 'قصة واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية' })).toBe(false);
    expect(ok(Story, { ...story, from: '2:73', to: '2:67' })).toBe(false);
    expect(ok(Story, { ...story, from: '1:7', to: '2:1' })).toBe(false);
    expect(ok(Story, { ...story, intro: [] })).toBe(false);
    expect(ok(Story, { ...story, intro: [sentence, sentence, sentence] })).toBe(false);
    expect(ok(Story, { ...story, intro: [{ text: 'جملة بلا مصدر.', cites: [] }] })).toBe(false);
  });
  it('is listed with each id once', () => {
    expect(ok(Stories, [story, { ...story, id: 'birds' }])).toBe(true);
    expect(ok(Stories, [story, story])).toBe(false);
  });
});

describe('Community', () => {
  const group = { id: 'bani-israil', name: 'بنو إسرائيل', aliases: ['بني إسرائيل', 'بنو إسرائيل'], card: [sentence] };
  it('takes an id, a name, aliases and one to three cited sentences', () => {
    expect(ok(Community, group)).toBe(true);
    expect(ok(Community, { ...group, card: [sentence, sentence, sentence] })).toBe(true);
  });
  it('refuses no aliases, no card, four sentences, an uncited sentence', () => {
    expect(ok(Community, { ...group, aliases: [] })).toBe(false);
    expect(ok(Community, { ...group, card: [] })).toBe(false);
    expect(ok(Community, { ...group, card: [sentence, sentence, sentence, sentence] })).toBe(false);
    expect(ok(Community, { ...group, card: [{ text: 'جملة بلا مصدر.', cites: [] }] })).toBe(false);
    expect(ok(Communities, [group, group])).toBe(false);
  });
});

describe('Place', () => {
  const place = { id: 'babil', name: 'بابل', aliases: ['بابل'], named: [{ key: '2:102', words: [30, 30] }], card: [sentence] };
  it('takes where the Quran names it, one to three cited sentences, and an optional disputed point', () => {
    expect(ok(Place, place)).toBe(true);
    expect(ok(Place, { ...place, disputed: { key: '2:102', point: 'p10' } })).toBe(true);
  });
  it('refuses no naming verse, a bad span, a bad disputed point, an uncited card', () => {
    expect(ok(Place, { ...place, named: [] })).toBe(false);
    expect(ok(Place, { ...place, named: [{ key: '2:102', words: [30, 29] }] })).toBe(false);
    expect(ok(Place, { ...place, named: [{ key: '2:102' }] })).toBe(false);
    expect(ok(Place, { ...place, disputed: { key: '2:102', point: '10' } })).toBe(false);
    expect(ok(Place, { ...place, card: [{ text: 'جملة بلا مصدر.', cites: [] }] })).toBe(false);
    expect(ok(Places, [place, place])).toBe(false);
  });
});

const p = (kind: PointT['kind'], extra: Partial<PointT>) => v.parse(Point, point(kind, extra));
describe('kindErrors (pipeline/check/verse.ts)', () => {
  it('passes each field on its own kind', () => {
    expect(
      kindErrors([
        ['points', [p('reason', { reason: { verdict: 'established', cite } }), p('disagreement', { unnamed: 'f', views: undefined })]],
        ['lessons', [p('ruling', { topic: 'salah' })]],
      ]),
    ).toEqual([]);
  });
  it('refuses reason off a reason point, topic off a ruling, unnamed off a disagreement', () => {
    const errors = kindErrors([
      ['points', [p('meaning', { reason: { verdict: 'established', cite } }), p('meaning', { unnamed: 'm' })]],
      ['lessons', [p('lesson', { topic: 'adab' })]],
    ]);
    expect(errors).toHaveLength(3);
    expect(errors[0]).toMatch(/^points\[0\]: reason .*'meaning'/);
    expect(errors[1]).toMatch(/^points\[1\]: unnamed .*'meaning'/);
    expect(errors[2]).toMatch(/^lessons\[0\]: topic .*'lesson'/);
  });
});

describe('the content as it stands', () => {
  const dir = path.join(root, 'content');
  it('every verse file still parses', () => {
    let n = 0;
    for (const s of readdirSync(path.join(dir, 'verses')))
      for (const f of readdirSync(path.join(dir, 'verses', s))) {
        const r = v.safeParse(VerseContent, JSON.parse(readFileSync(path.join(dir, 'verses', s, f), 'utf8')));
        expect(r.success, `verses/${s}/${f}: ${r.success ? '' : r.issues.map((i) => `${v.getDotPath(i)} ${i.message}`).join('; ')}`).toBe(true);
        n++;
      }
    expect(n).toBeGreaterThanOrEqual(293);
  }, 20_000);
  it('every surah introduction and the person cards still parse', () => {
    for (const f of readdirSync(path.join(dir, 'surahs')))
      expect(v.safeParse(SurahIntro, JSON.parse(readFileSync(path.join(dir, 'surahs', f), 'utf8'))).success, f).toBe(true);
    expect(v.safeParse(People, JSON.parse(readFileSync(path.join(dir, 'people.json'), 'utf8'))).success).toBe(true);
  });
  it('carries no knowledge-layer field on the wrong kind', () => {
    for (const s of readdirSync(path.join(dir, 'verses')))
      for (const f of readdirSync(path.join(dir, 'verses', s))) {
        const c = v.parse(VerseContent, JSON.parse(readFileSync(path.join(dir, 'verses', s, f), 'utf8')));
        expect(
          kindErrors([
            ['points', c.points],
            ['lessons', c.lessons],
            ['eloquence', c.eloquence],
          ]),
          `${s}:${f}`,
        ).toEqual([]);
      }
  }, 20_000);
});

describe('the glossary (content/glossary.json, D92)', () => {
  const glossary = v.parse(Glossary, JSON.parse(readFileSync(path.join(root, 'content/glossary.json'), 'utf8')));
  const people = new Set((JSON.parse(readFileSync(path.join(root, 'content/people.json'), 'utf8')) as { id: string }[]).map((p) => p.id));
  it('keeps every sentence of a term its verse also defines, word for word (it may add others, from a book)', () => {
    const fromVerses = glossary.filter((t) => t.from);
    for (const t of fromVerses) {
      const [s, a] = t.from!.split(':');
      const verse = JSON.parse(readFileSync(path.join(root, 'content/verses', s!, `${a}.json`), 'utf8')) as VerseContent;
      const there = verse.terms.find((x) => x.id === t.id);
      if (!there) continue;
      expect(t.label, t.id).toBe(there.label);
      for (const x of there.definition) expect(t.definition, t.id).toContainEqual(x);
    }
    // the 123 taken from the verses' own definitions, at least
    expect(fromVerses.filter((t) => t.definition.every((x) => !x.quotes)).length).toBeGreaterThanOrEqual(123);
  });
  it('holds no person: a person is a name, marked, opening the person’s card', () => {
    expect(glossary.filter((t) => people.has(t.id)).map((t) => t.id)).toEqual([]);
  });
});
