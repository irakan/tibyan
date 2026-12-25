// The explanations made searchable (search/explained.ts): the files built from the released verses, the search over
// a chunk and the words shown around a match. Real content; the snippet cases are app text, never Quran typed here.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CHUNK, dkWords, explainedFiles, indexChunk, searchChunk, snippet, type ExVerse } from '../../src/lib/search/explained.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { quranWords, releasedVerses } from '../../vite.content.ts';
import { root, surah } from './data.ts';

describe('the search files of the explanations', () => {
  // reads every released verse, so it is given room on a busy machine
  it('hold every heading, summary and answer of the ready verses, in chunks of 25 verses, Quran words written in', () => {
    const dir = path.join(root, 'content');
    const released = releasedVerses(dir).filter((c) => c.status === 'ready');
    const files = explainedFiles(released, quranWords(dir));
    const list = files.get('search/ex.json') as string[];
    expect(list.length).toBeGreaterThan(0);
    const all = list.flatMap((id) => files.get(`search/ex-${id}.json`) as ExVerse[]);
    expect(all.map(([key]) => key).toSorted()).toEqual(released.map((c) => c.key).toSorted());
    for (const id of list) {
      const [s, k] = id.split('-').map(Number) as [number, number];
      for (const [key] of files.get(`search/ex-${id}.json`) as ExVerse[]) {
        const a = Number(key.split(':')[1]);
        expect(key.startsWith(`${s}:`)).toBe(true);
        expect(Math.floor((a - 1) / CHUNK)).toBe(k);
      }
    }
    const v = released.find((c) => c.key === '2:102') ?? released[0]!;
    const [, texts] = all.find(([key]) => key === v.key)!;
    const headings = [...v.points, ...v.lessons, ...v.eloquence].length;
    expect(texts.filter(([, q]) => q === 1)).toHaveLength(headings);
    expect(texts.filter(([id]) => id === '')).toHaveLength(v.summary.length);
    for (const [id, , text] of texts) {
      expect(id).toMatch(/^([ple]\d+)?$/);
      expect(text).not.toMatch(/⟦/);
    }
  }, 30_000);

  it('give each surah its mushaf words, verse by verse, each verse ending with its end marker', () => {
    const words = dkWords(surah(2));
    expect(words).toHaveLength(286);
    expect(words[254]!.at(-1)).toBe(surah(2).verses[254]!.words.at(-1)!.dk);
    expect(words[254]).toHaveLength(surah(2).verses[254]!.words.length);
  });
});

describe('searching the explanations', () => {
  const chunk = indexChunk([
    [
      '2:5',
      [
        ['', 0, 'خلاصة فيها كلمة السحر في أولها.'],
        ['p0', 0, 'جواب يذكر السحر ثم يذكر غيره.'],
        ['p0', 1, 'ما حكم السحر؟'],
        ['l1', 0, 'جواب لا علاقة له.'],
      ],
    ],
    ['2:6', [['e0', 0, 'جواب آخر بلا الكلمة.']]],
  ]);
  it('groups the matches by verse: the question first, then the summary, then the answers', () => {
    const found = searchChunk(chunk, normaliseLoose('السِّحْر'));
    expect(found).toHaveLength(1);
    expect(found[0]!.key).toBe('2:5');
    expect(found[0]!.hits.map((h) => [h.id, h.q])).toEqual([
      ['p0', true],
      ['', false],
      ['p0', false],
    ]);
  });

  it('shows the words around the match, the match marked, and says what was left out', () => {
    const text = 'واحد اثنان ثلاثة أربعة خمسة ستة سبعة ثمانية تسعة عشرة السحر أحد عشر اثنا عشر ثلاثة عشر أربعة عشر خمسة عشر ستة عشر سبعة عشر';
    const s = snippet(text, normaliseLoose('السحر'), 3, 4);
    expect(s.cutStart).toBe(true);
    expect(s.cutEnd).toBe(true);
    expect(s.pieces.map((p) => (p.mark ? `[${p.t}]` : p.t)).join(' ')).toBe('ثمانية تسعة عشرة [السحر] أحد عشر اثنا عشر');
  });

  it('keeps quoted Quran words as Quran words, even when the cut falls inside them', () => {
    // a stand-in for a written-in quotation: the build puts the mushaf's words between ⟪ ⟫
    const s = snippet('قال ⟪كلمة أولى ثانية ثالثة⟫ ثم السحر بعدها', normaliseLoose('السحر'), 3, 1);
    expect(s.cutStart).toBe(true);
    expect(s.pieces).toEqual([
      { t: 'ثانية ثالثة', quran: true, mark: false, sp: false },
      { t: 'ثم', quran: false, mark: false, sp: true },
      { t: 'السحر', quran: false, mark: true, sp: true },
      { t: 'بعدها', quran: false, mark: false, sp: true },
    ]);
  });

  it('keeps the space before a quotation that starts after a word', () => {
    const s = snippet('كما في ⟪كلمة أولى⟫ والسحر', normaliseLoose('السحر'), 4, 0);
    expect(s.pieces).toEqual([
      { t: 'كما في', quran: false, mark: false, sp: false },
      { t: 'كلمة أولى', quran: true, mark: false, sp: true },
      { t: 'والسحر', quran: false, mark: true, sp: true },
    ]);
  });
});
