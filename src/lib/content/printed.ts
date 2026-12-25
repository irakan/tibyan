// Where a source's words are printed, as the reader is told: the book and the volume and page they can open.
// For most books that is the segment's own vol/page/pageMarks. Ibn Kathir is quoted from «اليسير في اختصار تفسير ابن
// كثير» (D32, the maintainer's decision): the letters of his segments were taken from a digital copy of his full tafsir,
// and their own vol/page are that copy's, which the reader is never shown. They are shown al-Yasir's volume and
// pages instead (the segment's `alsoIn`, library.ts `pagesFrom`). Where in those pages each word falls is not
// recorded unless the entry carries its own page marks, so without them a quote is given the passage's pages.
import { pageAt } from './cites.ts';
import { refById } from './library.ts';
import type { Segment } from './schema.ts';

export type Page = { vol?: string; page?: number };
type Marked = Pick<Segment, 'vol' | 'page' | 'pageMarks'>;
type Printed = Marked & {
  /** every page the passage is printed on, when where each word falls is not known */
  pages?: number[];
};

/** A segment's print pages as the reader is shown them: its own, or those of the book its pages come from. */
export function printed(seg: Pick<Segment, 'book' | 'vol' | 'page' | 'pageMarks' | 'alsoIn'>): Printed {
  const from = refById.get(seg.book)?.pagesFrom;
  if (!from) return seg;
  const there = seg.alsoIn?.find((x) => x.book === from);
  if (!there?.pages.length) return {};
  if (there.pageMarks?.length) return { vol: there.vol, page: there.pages[0], pageMarks: there.pageMarks };
  return { vol: there.vol, pages: there.pages.toSorted((a, b) => a - b) };
}

/** The pages the words at `offset` are printed on: one page, or the passage's pages where that is all that is known. */
export function pagesAt(seg: Parameters<typeof printed>[0], offset: number): Page[] {
  const p = printed(seg);
  if (p.pages) return p.pages.map((page) => ({ vol: p.vol, page }));
  const at = pageAt(p, offset);
  return at.page === undefined ? [] : [at];
}

/** The page changes to mark inside a segment's text, in the pages the reader is shown. */
export const shownMarks = (seg: Parameters<typeof printed>[0]): Marked['pageMarks'] => printed(seg).pageMarks;
