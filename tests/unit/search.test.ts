import { describe, expect, it } from 'vitest';
import { alignWords, matchedWords, matchSurahs, parseCorpus, parseRef, search } from '../../src/lib/search/search.ts';
import { surahInfo } from '../../src/lib/quran/surahs.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { searchText, surah } from './data.ts';

const corpus = parseCorpus(searchText());

describe('the search text', () => {
  it('has every verse once, with the basmala prefix removed from verse 1', () => {
    expect(corpus).toHaveLength(6236);
    const basmala = corpus[0]!.norm;
    expect(corpus.find((l) => l.s === 2 && l.a === 1)!.norm.startsWith(basmala)).toBe(false);
    expect(corpus.find((l) => l.s === 27 && l.a === 30)!.norm).toContain(basmala); // inside the verse it stays
  });
});

describe('search', () => {
  it('ignores diacritics and hamza forms, and ranks whole words first', () => {
    // a word of 2:255 as printed, with diacritics added and the hamza form changed
    const word = corpus.find((l) => l.s === 2 && l.a === 255)!.words[0]!;
    const fancy = word.replace(/ا/g, 'أ') + '\u064e';
    const r = search(corpus, fancy);
    expect(r.total).toBeGreaterThan(100);
    expect(r.hits.some((h) => h.s === 2 && h.a === 255)).toBe(true);
    const firstPart = r.hits.findIndex((h) => !h.whole);
    expect(r.hits.slice(0, firstPart).every((h) => h.whole)).toBe(true);
  });

  it('finds a phrase across words and marks those words', () => {
    const line = corpus.find((l) => l.s === 112 && l.a === 1)!;
    const phrase = line.words.slice(1, 3).join(' ');
    const r = search(corpus, phrase);
    const hit = r.hits.find((h) => h.s === 112 && h.a === 1)!;
    expect(hit).toBeDefined();
    expect([...matchedWords(line, hit.at, normaliseLoose(phrase).length)]).toEqual([1, 2]);
  });

  it('needs two letters', () => {
    expect(search(corpus, 'ا').total).toBe(0);
  });
});

describe('surahs and references', () => {
  it('matches names with or without the article, and numbers', () => {
    const name = surahInfo(2).name;
    expect(matchSurahs(name)).toContain(2);
    expect(matchSurahs(name.replace(/^ال/, ''))).toContain(2);
    expect(matchSurahs('١١٤')).toEqual([114]);
    expect(matchSurahs('115')).toEqual([]);
  });
  it('reads references in both digit systems', () => {
    expect(parseRef('2:255')).toEqual({ s: 2, a: 255 });
    expect(parseRef('٢:٢٥٥')).toEqual({ s: 2, a: 255 });
    expect(parseRef(`${surahInfo(2).name} ٢٥٥`)).toEqual({ s: 2, a: 255 });
    expect(parseRef(`${surahInfo(1).name}: 7`)).toEqual({ s: 1, a: 7 });
    expect(parseRef('1:8')).toBeNull();
  });
});

describe('lining up the plain search text with the mushaf words', () => {
  it('lines up every verse but a handful, so a match is drawn on the mushaf words', () => {
    const failed: string[] = [];
    for (const s of [1, 2, 3, 4, 18, 36, 67, 112]) {
      for (const v of surah(s).verses) {
        const line = corpus.find((l) => l.s === s && l.a === v.a)!;
        const mushaf = v.words.filter((w) => !w.end).map((w) => normaliseLoose(w.dk));
        const map = alignWords(line.normWords, mushaf);
        if (!map) failed.push(`${s}:${v.a}`);
        else {
          expect(map).toHaveLength(line.normWords.length);
          expect(map.at(-1)).toBe(mushaf.length - 1);
          // in order, never skipping back
          expect(map.every((j, i) => i === 0 || j >= map[i - 1]!)).toBe(true);
        }
      }
    }
    // 2:187 is the one in these surahs the two texts divide differently
    expect(failed.length).toBeLessThanOrEqual(2);
  });
  it('takes two plain words for one mushaf word («يا أيها»)', () => {
    const v = surah(2).verses[20]!; // 2:21 opens with it
    const line = corpus.find((l) => l.s === 2 && l.a === 21)!;
    const mushaf = v.words.filter((w) => !w.end).map((w) => normaliseLoose(w.dk));
    expect(line.normWords.length).toBe(mushaf.length + 1);
    expect(alignWords(line.normWords, mushaf)!.slice(0, 3)).toEqual([0, 0, 1]);
  });
});
