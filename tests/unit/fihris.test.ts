// Rhetorical devices on eloquence points (schema rule, controlled list) and the browse index (the verse tags moved to the
// knowledge layer's lists, lists.ts: tests/unit/lists.test.ts).
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { describe, expect, it } from 'vitest';
import { DEVICE_IDS, deviceById, devices } from '../../src/lib/content/devices.ts';
import {
  buildFihris,
  fihrisFiles,
  indexQuestions,
  searchQuestions,
  verseDevices,
  writeOut,
  type FihrisCounts,
  type Words,
} from '../../src/lib/content/fihris.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import {
  Point,
  SurahIntro,
  VerseContent,
  type Point as PointT,
  type SurahIntro as SurahIntroT,
  type VerseContent as Verse,
} from '../../src/lib/content/schema.ts';
import { quranWords, releasedVerses } from '../../vite.content.ts';
import { root } from './data.ts';

// a verse file valid against the schema (generated test data), varied below; headings are not Quran text
const base = JSON.parse(readFileSync(path.join(root, 'tests/fixtures/content/verses/1/1.json'), 'utf8')) as Verse;
const sentence = base.summary[0]!;
const point = (kind: PointT['kind'], extra: Partial<PointT> = {}): PointT => ({ q: `سؤال من نوع ${kind}`, kind, sentences: [sentence], ...extra });
const verse = (key: string, parts: Partial<Verse>): Verse => ({ ...base, key, points: [], lessons: [], eloquence: [], ...parts });

describe('devices', () => {
  it('is a fixed list of labelled devices, without مجاز or استعارة', () => {
    expect(devices.map((d) => d.id)).toEqual([...DEVICE_IDS]);
    expect(new Set(DEVICE_IDS).size).toBe(DEVICE_IDS.length);
    for (const d of devices) expect(d.label).toMatch(/^[\u0600-\u06ff ]+$/);
    for (const d of devices) expect(d.label).not.toMatch(/مجاز|استعار/);
    expect(DEVICE_IDS.some((id) => /majaz|isti.?ar/.test(id))).toBe(false);
    expect(deviceById.get('iltifat')?.label).toBe('الالتفات');
  });

  it('define no مجاز or استعارة either', () => {
    for (const d of devices) expect(d.definition?.quote ?? '').not.toMatch(/مجاز|استعار/);
  });
});

describe('Point.device', () => {
  it('takes devices from the list, each once', () => {
    expect(v.safeParse(Point, point('eloquence', { device: ['iltifat', 'hasr'] })).success).toBe(true);
    expect(v.safeParse(Point, point('eloquence')).success).toBe(true);
    expect(v.safeParse(Point, point('eloquence', { device: [] })).success).toBe(false);
    expect(v.safeParse(Point, point('eloquence', { device: ['iltifat', 'iltifat'] })).success).toBe(false);
    expect(v.safeParse(Point, { ...point('eloquence'), device: ['majaz'] }).success).toBe(false);
  });

  it('is allowed on any point of the eloquence section, a disagreement too', () => {
    for (const kind of ['eloquence', 'disagreement'] as const) {
      const c = verse('1:1', { eloquence: [point(kind, { device: ['khatm'] })] });
      expect(v.safeParse(VerseContent, c).success, kind).toBe(true);
    }
  });

  it('is refused in every other section, not dropped', () => {
    expect(v.safeParse(VerseContent, verse('1:1', { points: [point('meaning', { device: ['khatm'] })] })).success).toBe(false);
    expect(v.safeParse(VerseContent, verse('1:1', { lessons: [point('lesson', { device: ['khatm'] })] })).success).toBe(false);
    const intro = JSON.parse(readFileSync(path.join(root, 'content/surahs/1.json'), 'utf8')) as SurahIntroT;
    expect(v.safeParse(SurahIntro, intro).success).toBe(true);
    expect(v.safeParse(SurahIntro, { ...intro, points: [{ ...intro.points[0]!, device: ['khatm'] }] }).success).toBe(false);
  });
});

describe('verse devices', () => {
  const full = verse('2:10', {
    points: [point('meaning'), point('reason'), point('reading')],
    lessons: [point('ruling'), point('lesson')],
    eloquence: [point('eloquence', { device: ['taqdim', 'hasr'] }), point('eloquence', { device: ['hasr'] })],
    meta: { ...base.meta, checks: { ...base.meta.checks, attributes: { pass: true } } },
  });

  it('list the devices of the eloquence points, each with its points', () => {
    const d = verseDevices(full);
    expect([...d.keys()]).toEqual(['taqdim', 'hasr']);
    expect(d.get('hasr')!.map((x) => x.id)).toEqual(['e0', 'e1']);
  });
});

// Quran words come from the data in the app; here a stand-in that shows which words were asked for
const words: Words = (t) => `${t.s}:${t.a}:${t.from ?? ''}`;

describe('buildFihris', () => {
  it('writes a heading out: Quran words between ⟪ ⟫, terms as their words', () => {
    expect(writeOut('ما معنى ⟦2:30:5-6⟧ في ⟦t:x⟧الآية⟦/t⟧؟', words)).toBe('ما معنى ⟪2:30:5⟫ في الآية؟');
  });

  it('indexes ready verses by device and by surah, in mushaf order, with each heading and its point', () => {
    const index = buildFihris(
      [
        verse('2:20', { eloquence: [point('eloquence', { q: 'لماذا قدّم هنا؟', device: ['taqdim'] })] }),
        verse('2:3', {
          points: [point('meaning', { q: 'ما معنى ⟦2:3:1⟧؟' }), point('reason', { q: 'ما سبب نزولها؟' })],
          eloquence: [point('eloquence', { q: 'لماذا ختم بهذا؟', device: ['khatm', 'taqdim'] })],
        }),
        verse('1:5', { lessons: [point('ruling', { q: 'ما الحكم؟' })] }),
        { ...verse('2:4', { points: [point('reason')] }), status: 'originals' },
      ],
      words,
    );
    expect(index.verses).toBe(3);
    expect(index.devices.taqdim).toEqual([
      { key: '2:3', items: [{ id: 'e0', q: 'لماذا ختم بهذا؟' }] },
      { key: '2:20', items: [{ id: 'e0', q: 'لماذا قدّم هنا؟' }] },
    ]);
    expect(index.devices.iltifat).toBeUndefined();
    expect(index.questions[1]).toEqual([{ key: '1:5', items: [{ id: 'l0', q: 'ما الحكم؟' }] }]);
    expect(index.questions[2]!.map((e) => e.key)).toEqual(['2:3', '2:20']);
    expect(index.questions[2]![0]!.items).toEqual([
      { id: 'p0', q: 'ما معنى ⟪2:3:1⟫؟' },
      { id: 'p1', q: 'ما سبب نزولها؟' },
      { id: 'e0', q: 'لماذا ختم بهذا؟' },
    ]);
  });

  it('is served as the counts and one list per device and surah', () => {
    const index = buildFihris(
      [
        verse('2:3', { points: [point('reason')], eloquence: [point('eloquence', { device: ['khatm'] })] }),
        verse('2:5', { eloquence: [point('eloquence', { device: ['khatm'] })] }),
      ],
      words,
    );
    const files = fihrisFiles(index);
    // per surah: its verses, then its headings by section (p, l, e)
    expect(files.get('fihris/index.json')).toEqual({ verses: 2, devices: { khatm: 2 }, questions: { 2: [2, 1, 0, 2] } });
    expect(files.get('fihris/device/khatm.json')).toBe(index.devices.khatm);
    expect(files.get('fihris/questions/2.json')).toBe(index.questions[2]);
    // a surah's verse list, and each verse's own headings
    expect(files.get('fihris/rows/2.json')).toEqual([
      [3, 1, 0, 1],
      [5, 0, 0, 1],
    ]);
    expect(files.get('fihris/verse/2-3.json')).toBe(index.questions[2]![0]!.items);
    expect([...files.keys()].toSorted()).toEqual([
      'fihris/device/khatm.json',
      'fihris/index.json',
      'fihris/questions/2.json',
      'fihris/rows/2.json',
      'fihris/verse/2-3.json',
      'fihris/verse/2-5.json',
    ]);
  });

  // reads the whole of content/ (every released verse and its surah), so it is given room on a busy machine
  it('indexes the real content: every entry a ready verse, every item one of its points, its Quran words from the data', () => {
    const dir = path.join(root, 'content');
    const released = releasedVerses(dir);
    const byKey = new Map(released.map((c) => [c.key, c]));
    const index = buildFihris(released, quranWords(dir));
    const lists = [...Object.values(index.devices), ...Object.values(index.questions)];
    for (const list of lists) {
      for (const e of list) {
        const c = byKey.get(e.key)!;
        expect(c.status).toBe('ready');
        const all = [...c.points.map((p, i) => [`p${i}`, p]), ...c.lessons.map((p, i) => [`l${i}`, p]), ...c.eloquence.map((p, i) => [`e${i}`, p])] as const;
        const byId = new Map(all.map(([id, p]) => [id as string, p]));
        for (const x of e.items) {
          expect(byId.has(x.id)).toBe(true);
          expect(x.q).not.toMatch(/⟦/);
          expect(x.q).not.toMatch(/⟪⟫/);
        }
      }
    }
    expect(Object.values(index.questions).reduce((n, l) => n + l.reduce((m, e) => m + e.items.length, 0), 0)).toBe(
      released.filter((c) => c.status === 'ready').reduce((n, c) => n + c.points.length + c.lessons.length + c.eloquence.length, 0),
    );
  }, 20_000);

  // the counts a reader sees on the index's first screen, against the verse files read directly (not through the
  // schema, which would drop a broken file silently): every finished verse and every question, by surah and section
  it('counts every finished verse and question of content/verses, surah by surah', () => {
    const dir = path.join(root, 'content');
    const direct: Record<number, number[]> = {};
    let verses = 0;
    for (const s of readdirSync(path.join(dir, 'verses'))) {
      for (const f of readdirSync(path.join(dir, 'verses', s))) {
        const c = JSON.parse(readFileSync(path.join(dir, 'verses', s, f), 'utf8')) as Record<string, unknown>;
        if (c.status !== 'ready') continue;
        verses++;
        const n = (k: string) => (Array.isArray(c[k]) ? (c[k] as unknown[]).length : 0);
        const t = (direct[Number(s)] ??= [0, 0, 0, 0]);
        t[0]! += 1;
        t[1]! += n('points');
        t[2]! += n('lessons');
        t[3]! += n('eloquence');
      }
    }
    const counts = fihrisFiles(buildFihris(releasedVerses(dir), quranWords(dir))).get('fihris/index.json') as FihrisCounts;
    expect(counts.verses).toBe(verses);
    expect(counts.questions).toEqual(direct);
  }, 20_000);
});

describe('searching the questions, surah by surah', () => {
  // headings are app text with Quran words between ⟪ ⟫; these stand-ins are not Quran text
  const entries = [
    {
      key: '2:3',
      items: [
        { id: 'p0', q: 'ما معنى ⟪كلمة⟫؟' },
        { id: 'p1', q: 'لماذا قدّم المفعول؟' },
      ],
    },
    { key: '2:5', items: [{ id: 'l0', q: 'ما الذي يُؤخذ من الآية؟' }] },
    { key: '2:7', items: [{ id: 'p0', q: 'ما معنى ⟪أخرى⟫ هنا؟' }] },
  ];
  const ix = indexQuestions(entries);
  const find = (text: string, limit?: number) => searchQuestions(ix, normaliseLoose(text), limit);

  it('finds headings that contain the words, ignoring diacritics, the Quran words included, still by verse', () => {
    expect(find('قدم')).toEqual([{ key: '2:3', items: [{ id: 'p1', q: 'لماذا قدّم المفعول؟' }] }]);
    expect(find('يؤخذ')).toEqual([{ key: '2:5', items: [{ id: 'l0', q: 'ما الذي يُؤخذ من الآية؟' }] }]);
    expect(find('كلمة').map((e) => e.key)).toEqual(['2:3']);
    expect(find('ما معنى').map((e) => e.key)).toEqual(['2:3', '2:7']);
    expect(find('لا يوجد')).toEqual([]);
  });

  it('stops at the limit, so a common word never draws a whole surah', () => {
    expect(find('ما', 2).flatMap((e) => e.items.map((x) => `${e.key}#${x.id}`))).toEqual(['2:3#p0', '2:3#p1']);
    expect(find('ما', 3).flatMap((e) => e.items)).toHaveLength(3);
  });
});
