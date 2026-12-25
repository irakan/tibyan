// How the original texts (Originals.svelte) head and label a block. Pure functions, unit-tested
// (tests/unit/explain.test.ts).
import type { BookRef } from '../content/library.ts';
import type { Segment } from '../content/schema.ts';

/**
 * How a block of original text is headed, after the book's full title (titles.ts `bookName`, as every block is): a
 * part of a book quoted on its own says which part, by the part's own name (segment.section: «قسم «الفوائد»», «قسم
 * «التفسير»», never a bare «تفسير» that reads as any tafsir). «المحرر في أسباب نزول القرآن» carries no reason label
 * (knowledge-layer spec §2.1, D83): its text also weighs reports it rejects (2:115), so its title alone heads it.
 */
export function blockHeading(seg: Pick<Segment, 'section'>, book: BookRef | undefined): string | null {
  if (seg.section) return `قسم «${seg.section}»`;
  if (book?.id === 'ibn-uthaymin') return 'قسم «الفوائد»';
  return null;
}
