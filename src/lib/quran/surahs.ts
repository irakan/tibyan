// The 114 surahs (names, verse counts, pages), bundled with the app: every screen needs them.
// They come packed from content/quran/meta.json (vite.content.ts); juz'/hizb/page starts are fetched when needed.
import packed from 'virtual:tibyan/surahs';
import type { SurahInfo } from './types.ts';

export const surahs: SurahInfo[] = packed.rows.split(';').map((row, i) => {
  const [name = '', type = '0', verses, first, last, basmala] = row.split('|');
  return { s: i + 1, name, type: packed.types[Number(type)]!, verses: Number(verses), pages: [Number(first), Number(last)], basmala: basmala === '1' };
});

export function surahInfo(s: number): SurahInfo {
  const info = surahs[s - 1];
  if (!info) throw new RangeError(`no surah ${s}`);
  return info;
}

export const isSurah = (s: number) => Number.isInteger(s) && s >= 1 && s <= 114;
export const isVerse = (s: number, a: number) => isSurah(s) && Number.isInteger(a) && a >= 1 && a <= surahInfo(s).verses;

export const TOTAL_VERSES = surahs.reduce((n, x) => n + x.verses, 0);

/** the verses before each surah, in mushaf order */
const before = surahs.map((_, i) => surahs.slice(0, i).reduce((n, x) => n + x.verses, 0));
/** A verse's place in the whole Quran, 1 to 6236 (to count the verses of a juz' or a page range). */
export const verseIndex = (s: number, a: number) => before[s - 1]! + a;

/** The verses of surahs 1 to `s`: with the release's last surah, the verses that have an explanation. */
export const versesThrough = (s: number) => (s >= 114 ? TOTAL_VERSES : before[s]!);

/** The verse after (or before) s:a in mushaf order, or null at either end. */
export function stepVerse(s: number, a: number, dir: 1 | -1): { s: number; a: number } | null {
  if (dir === 1) {
    if (a < surahInfo(s).verses) return { s, a: a + 1 };
    return s < 114 ? { s: s + 1, a: 1 } : null;
  }
  if (a > 1) return { s, a: a - 1 };
  return s > 1 ? { s: s - 1, a: surahInfo(s - 1).verses } : null;
}

export const verseKey = (s: number, a: number) => `${s}:${a}`;

export function parseKey(key: string): { s: number; a: number } {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return { s, a };
}
