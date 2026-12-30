// The verse page's own rules (design A): never cut the Quran but at a pause sign, paragraphs, hard-word runs, the
// scholars' quoted words, where a quote is printed, who a name in the text is, and two books glossing one word.
// Real data, no Quran typed here.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { HardWord, Segment, Sentence } from '../../src/lib/content/schema.ts';
import { minutes, versePart } from '../../src/lib/explain/glance.ts';
import { verseAround } from '../../src/lib/quran/part.ts';
import { glossesAt, glossesIn, groupHardWords } from '../../src/lib/explain/glosses.ts';
import { citePages, pagesLabel, passagePages } from '../../src/lib/explain/pages.ts';
import { firstSights, honored, indexNames, indexPeople, type Person } from '../../src/lib/explain/names.ts';
import { parseTokens, plainText, unmarked } from '../../src/lib/content/tokens.ts';
import { hardWordRuns, paragraphs, scholarRanges, scholarRuns, untatweel, wordCount } from '../../src/lib/explain/text.ts';
import { root, sources, surah } from './data.ts';

const WAQF = /[\u06d6-\u06db]/;
const sentence = (text: string): Sentence => ({ text, cites: [] }) as unknown as Sentence;

const hw = (from: number, to: number) => ({ words: [from, to] as [number, number], text: '', gloss: '', book: 'muyassar-gharib' });

const words = (a: number) => surah(2).verses[a - 1]!.words;

describe('versePart: a verse in a list is never cut but at a pause sign', () => {
  it('keeps a short verse whole', () => {
    const v = versePart(words(250));
    expect(v.part).toBe(false);
    expect(v.words.length).toBe(words(250).filter((w) => !w.end).length);
  });
  it('cuts a long verse after a pause sign, within the first 25 words', () => {
    const v = versePart(words(102));
    expect(v.part).toBe(true);
    expect(v.words.length).toBeLessThanOrEqual(25);
    expect(v.words.at(-1)!.dk).toMatch(WAQF);
    expect(v.words.every((w) => !w.end)).toBe(true);
  });
  it('keeps a long verse with no pause sign whole', () => {
    const plain = words(102)
      .filter((w) => !w.end)
      .map((w) => Object.assign(structuredClone(w), { dk: w.dk.replace(/[\u06d6-\u06db]/g, '') }));
    expect(versePart(plain).part).toBe(false);
  });
});

const plain = (a: number) => words(a).filter((w) => !w.end);

describe('verseAround: a long verse found by a search shows the phrases around the match', () => {
  it('keeps a short verse whole', () => {
    const v = verseAround(words(250), 3);
    expect(v).toMatchObject({ before: false, after: false });
    expect(v.words.length).toBe(plain(250).length);
  });
  it('cuts the longest verse at pause signs around the word, within 25 words', () => {
    const all = plain(282);
    for (const at of [0, 40, 70, all.length - 1]) {
      const v = verseAround(words(282), at);
      const from = all.findIndex((w) => w.p === v.words[0]!.p);
      const to = all.findIndex((w) => w.p === v.words.at(-1)!.p);
      expect(v.words.length).toBeLessThanOrEqual(25);
      expect(from).toBeLessThanOrEqual(at);
      expect(to).toBeGreaterThanOrEqual(at);
      // it starts at the verse's start or after a pause sign, and ends at its end or on one
      expect(from === 0 || WAQF.test(all[from - 1]!.dk)).toBe(true);
      expect(to === all.length - 1 || WAQF.test(all[to]!.dk)).toBe(true);
      expect(v.before).toBe(from > 0);
      expect(v.after).toBe(to < all.length - 1);
    }
  });
  it('falls back to words around the match where no pause sign is near', () => {
    const bare = plain(282).map((w) => Object.assign(structuredClone(w), { dk: w.dk.replace(/[\u06d6-\u06db]/g, '') }));
    const v = verseAround(bare, 60);
    expect(v.words.length).toBeLessThanOrEqual(25);
    expect(v.words.map((w) => w.p)).toContain(bare[60]!.p);
    expect(v).toMatchObject({ before: true, after: true });
  });
});

describe('text', () => {
  it('counts a quoted verse in a sentence by its words', () => {
    expect(wordCount('كلمة ⟦2:255:1-3⟧ كلمة')).toBe(5);
  });
  it('drops a tatweel left before a token', () => {
    expect(untatweel('قال\u0640⟦t:x⟧')).toBe('قال⟦t:x⟧');
  });
  it('puts sentences in paragraphs of about 60 words', () => {
    const long = sentence(Array.from({ length: 40 }, () => 'كلمة').join(' '));
    const short = sentence('كلمة كلمة');
    // a new paragraph after the sentence that takes one past 60 words
    expect(paragraphs([long, long, short]).map((p) => p.length)).toEqual([2, 1]);
    expect(paragraphs([short, short, short])).toHaveLength(1);
  });
  it('merges overlapping hard words into one run each', () => {
    expect(hardWordRuns([hw(3, 4), hw(4, 5), hw(9, 9), hw(1, 1)])).toEqual([
      [1, 1],
      [3, 5],
      [9, 9],
    ]);
  });
  it('marks a scholar’s quoted words after a colon, and nothing else in «»', () => {
    expect(scholarRuns('قال مجاهد: «كلام» ثم «كتاب» بعده')).toEqual([{ text: 'قال مجاهد: ' }, { text: '«كلام»', sch: true }, { text: ' ثم «كتاب» بعده' }]);
  });
  it('reads at 180 words a minute, never less than a minute', () => {
    expect(minutes([sentence('كلمة')])).toBe(1);
    expect(minutes([sentence(Array.from({ length: 540 }, () => 'كلمة').join(' '))])).toBe(3);
  });
});

describe('pages: where a quote is printed', () => {
  const segs = sources(2, 102).segments as Segment[];
  // a book shown in its own pages (Ibn Kathir is shown in al-Yasir's: tests/unit/explain.test.ts)
  const marked = segs.find((s) => s.book !== 'ibn-kathir' && s.pageMarks?.length && s.text.length > 2000)!;
  it('gives the page the quote is on, from the page marks', () => {
    const mark = marked.pageMarks!.at(-1)!;
    const quote = marked.text.slice(mark.at + 20, mark.at + 80);
    expect(citePages({ seg: marked.id, quote } as never, marked)).toEqual([{ vol: mark.vol ?? marked.vol, page: mark.page }]);
  });
  it('finds a quote whose marks differ, and gives the passage for one it cannot place', () => {
    const mark = marked.pageMarks![1]!;
    const quote = marked.text
      .slice(mark.at + 40, mark.at + 160)
      .replace(/[\u064b-\u065f]/g, '')
      .replace(/[أإآ]/g, 'ا');
    expect(marked.text.indexOf(quote)).toBe(-1);
    expect(citePages({ seg: marked.id, quote } as never, marked)).toEqual([{ vol: mark.vol ?? marked.vol, page: mark.page }]);
    expect(citePages({ seg: marked.id, quote: 'لا يوجد هذا في النص أبدا' } as never, marked)).toEqual(passagePages(marked));
  });
  it('labels pages by volume, in words, a long run as a span', () => {
    expect(
      pagesLabel([
        { vol: '2', page: 412 },
        { vol: '2', page: 405 },
      ]),
    ).toBe('المجلد ٢، الصفحتان ٤٠٥ و٤١٢');
    expect(pagesLabel([1, 2, 3, 4].map((n) => ({ vol: '1', page: n })))).toBe('المجلد ١، الصفحات ١–٤');
    expect(pagesLabel([1, 5, 9, 30].map((n) => ({ vol: '1', page: n })))).toBe('المجلد ١، الصفحات ١–٣٠');
    expect(pagesLabel([{ page: 7 }, { vol: '3', page: 9 }])).toBe('الصفحة ٧؛ المجلد ٣، الصفحة ٩');
    expect(
      pagesLabel([
        { vol: '2', page: 5 },
        { vol: '2', page: 5 },
      ]),
    ).toBe('المجلد ٢، الصفحة ٥');
  });
});

describe('people: the holders of a view', () => {
  const list = JSON.parse(readFileSync(path.join(root, 'content/people.json'), 'utf8')) as Person[];
  const idx = indexPeople(list);
  it('knows the holders of a view, «الإمام» or not', () => {
    expect(idx.holder('الإمام أحمد')?.id).toBe('ahmad');
    expect(idx.holder('ابن عباس في رواية')?.id).toBe('ibn-abbas');
    expect(idx.holder('رجل لا يعرف')).toBeUndefined();
  });
  it('keeps what a holder says after the name: «مالك في رواية» is Malik, in one report (outsider review)', () => {
    expect(idx.qualifier('مالك في رواية')).toBe('في رواية');
    expect(idx.qualifier('الشافعي في قول قديم')).toBe('في قول قديم');
    expect(idx.qualifier('الإمام أحمد')).toBe('');
    expect(idx.qualifier('ابن عباس')).toBe('');
  });
  /** a holder as the «قال به» line shows it: the card's name, then its honorific */
  const shown = (h: string) => {
    const p = idx.holder(h);
    return honored(p?.name ?? h, p);
  };
  it('shows a holder by its card’s name, with the honorific after it only when the card has one (coordinator review 3, app-text F1)', () => {
    // «الميسر» alone reads as gambling to a lay reader: the chip names the book
    expect(shown('الميسر')).toBe('التفسير الميسر');
    expect(shown('ابن عباس')).toBe('ابن عباس رضي الله عنهما');
    expect(shown('مجاهد')).toBe('مجاهد');
    expect(shown('رجل لا يعرف')).toBe('رجل لا يعرف');
  });
});

describe('names: people, groups of people and places, as the writer marked them (D92)', () => {
  const people = JSON.parse(readFileSync(path.join(root, 'content/people.json'), 'utf8')) as Person[];
  const s = { text: 'جملة.', cites: [] };
  const idx = indexNames({
    people,
    communities: [{ id: 'munafiqun', name: 'المنافقون', aliases: ['المنافقون', 'المنافقين'], card: [s] }],
    places: [{ id: 'babil', name: 'بابل', aliases: ['بابل'], named: [{ key: '2:102', words: [30, 30] }], card: [s] }],
  });
  const names = (text: string) => parseTokens(text).flatMap((t) => (t.kind === 'name' ? [`${t.id}=${plainText(t.children)}`] : []));
  it('links only what is marked: a word that looks like a name is text, a marked name is the card it names', () => {
    expect(names('ورُوي في تفسيرها: نوحّد ونخاف، وقال ابن عباس')).toEqual([]);
    expect(names('قال ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧ و⟦n:mujahid⟧مجاهد⟦/n⟧، ونزل الملكان ب⟦n:place:babil⟧بابل⟦/n⟧')).toEqual([
      'ibn-abbas=ابن عباس',
      'mujahid=مجاهد',
      'place:babil=بابل',
    ]);
    // the words stay as written, marks out
    expect(unmarked('قال ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧ في ⟦t:taqwa⟧التقوى⟦/t⟧')).toBe('قال ابن عباس في التقوى');
  });
  it('dots each name where the page shows it first, in the page’s order', () => {
    const a = { text: 'قال ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧.', cites: [] };
    const b = { text: 'وقال ⟦n:ibn-abbas⟧ابن عباس⟦/n⟧ و⟦n:community:munafiqun⟧المنافقون⟦/n⟧.', cites: [] };
    const c = { connections: { verses: [] }, summary: [a], points: [{ q: 'س؟', sentences: [b] }], lessons: [], eloquence: [] };
    const ids = new Map<object, string>([
      [a, 's0'],
      [b, 'p0'],
    ]);
    const sights = firstSights(c as unknown as Parameters<typeof firstSights>[0], ids);
    expect([...sights].map(([k, v]) => `${k}:${[...v].join(',')}`)).toEqual(['s0:ibn-abbas', 'p0:community:munafiqun']);
  });
  it('opens each name’s own card', () => {
    expect(idx.card('community:munafiqun')).toEqual({ kind: 'community', id: 'munafiqun' });
    expect(idx.card('place:babil')).toEqual({ kind: 'place', id: 'babil' });
    expect(idx.card('ibn-abbas', 'ابن عباس')).toEqual({ kind: 'person', id: 'ibn-abbas', tapped: 'ابن عباس' });
  });
  it('finds a scholar’s quoted words across marks, so a name inside them keeps the scholars’ face', () => {
    const flat = 'قال الطبري: «قال ابن عباس كذا» ثم مضى';
    const [[from, to]] = scholarRanges(flat) as [[number, number]];
    expect(flat.slice(from, to)).toBe('«قال ابن عباس كذا»');
  });
});

describe('hard words: two gloss books on the same words (content red-team)', () => {
  const hard = JSON.parse(readFileSync(path.join(root, 'content/hardwords/2.json'), 'utf8')) as Record<string, HardWord[]>;
  const at = (a: number) => groupHardWords(hard[`2:${a}`]!);
  const range = (a: number, from: number, to: number) => at(a).find((g) => g.words[0] === from && g.words[1] === to)!;

  it('shows two books’ different glosses of one range under one entry (2:93, 2:96)', () => {
    for (const [a, from, to] of [
      [93, 15, 18],
      [96, 17, 17],
    ] as const) {
      const g = range(a, from, to);
      expect(at(a).filter((x) => x.words[0] === from && x.words[1] === to)).toHaveLength(1);
      expect(g.glosses).toHaveLength(2);
      expect(g.glosses.map((x) => x.books)).toEqual([['siraj'], ['muyassar-gharib']]);
    }
  });
  it('shows a gloss two books give alike once, with both books (2:106)', () => {
    const g = range(106, 6, 6);
    expect(g.glosses).toHaveLength(1);
    expect(g.glosses[0]!.books).toEqual(['siraj', 'muyassar-gharib']);
  });
  it('keeps a range inside another as its own entry, and a tap on a word shows every entry over it (2:106)', () => {
    const list = hard['2:106']!;
    expect(at(106).map((g) => g.words)).toEqual([
      [1, 2],
      [2, 2],
      [6, 6],
    ]);
    expect(glossesAt(list, 2).map((g) => g.words)).toEqual([
      [1, 2],
      [2, 2],
    ]);
    expect(glossesAt(list, 1).map((g) => g.words)).toEqual([[1, 2]]);
    // the row under the verse merges the two into one button, whose card shows both
    const runs = hardWordRuns(list);
    expect(runs).toEqual([
      [1, 2],
      [6, 6],
    ]);
    expect(glossesIn(list, runs[0]!)).toHaveLength(2);
  });
});
