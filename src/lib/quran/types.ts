// Shapes of the Quran data in content/quran (built by pipeline/build/quran.ts and meta.ts; checked by schema.ts).

export type Word = {
  /** 1-based position in the verse */
  p: number;
  /** Digital Khatt text (flowing view) */
  dk: string;
  /** KFGQPC Hafs text (accessible text, copy) */
  t: string;
  /** QCF V4 glyph, drawn with the font of `page` */
  g: string;
  page: number;
  line: number;
  /** the verse-end marker */
  end?: true;
};

/** `page`: the page the verse's first word is on (QCF V4 layout) */
export type Verse = { key: string; s: number; a: number; id: number; page: number; words: Word[] };
export type Surah = { s: number; verses: Verse[] };

export type PageLine = { line: number; words: { key: string; p: number }[] };
export type PageLayout = { page: number; lines: PageLine[] };

export type SurahInfo = {
  s: number;
  name: string;
  type: string;
  basmala: boolean;
  verses: number;
  pages: [number, number];
};

export type Marker = { n: number; key: string; page: number };
export type Meta = { surahs: SurahInfo[]; juz: Marker[]; hizb: Marker[]; rub: Marker[]; pageStart: Record<string, string> };

export type VerseRef = { s: number; a: number };

export const PAGES = 604;
