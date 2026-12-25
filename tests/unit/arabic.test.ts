import { describe, expect, it } from 'vitest';
import { ar, minutesCount, pagesRef, pagesWords, verseRef, versesCount, volPage } from '../../src/lib/text/arabic.ts';
import { surahInfo } from '../../src/lib/quran/surahs.ts';

describe('Arabic numbers', () => {
  it('uses Arabic-Indic digits', () => {
    expect(ar(2550)).toBe('٢٥٥٠');
    expect(ar('1/7')).toBe('١/٧');
  });
  it('puts the surah name before the verse number', () => {
    expect(verseRef(2, 255)).toBe(`${surahInfo(2).name} ٢٥٥`);
  });
  it('says volume and page in words, never «ج٥ ص٣٨٦» (the maintainer’s rule: no shorthand)', () => {
    expect(volPage('5', 386)).toBe('المجلد ٥، الصفحة ٣٨٦');
    expect(volPage(undefined, 42)).toBe('الصفحة ٤٢');
    expect(volPage('2', undefined)).toBe('المجلد ٢');
    expect(volPage(undefined, undefined)).toBe('');
    expect(pagesRef('1', [53, 52])).toBe('المجلد ١، الصفحتان ٥٢ و٥٣');
    expect(pagesRef(undefined, [7, 9])).toBe('الصفحتان ٧ و٩');
    expect(pagesRef('1', [62, 60, 61])).toBe('المجلد ١، الصفحات ٦٠–٦٢');
    expect(pagesRef(undefined, [7, 9, 12])).toBe('الصفحات ٧ و٩ و١٢');
    expect(pagesRef('1', [60])).toBe('المجلد ١، الصفحة ٦٠');
    expect(pagesWords([5, 9, 12, 20], 3)).toBe('الصفحات ٥–٢٠');
  });
  it('agrees counted nouns', () => {
    expect([1, 2, 3, 10, 11, 100, 103].map(versesCount)).toEqual(['آية واحدة', 'آيتان', '٣ آيات', '١٠ آيات', '١١ آية', '١٠٠ آية', '١٠٣ آيات']);
    expect(minutesCount(2)).toBe('دقيقتان');
  });
});
