// Where each cited quote sits in its source text, and the chip label with its volume and page: needed only once
// the original texts open (Originals.svelte, loaded on demand), so the text matching (and its normalisation tables)
// stays out of the explanation's first load.
import type { BookRef } from '../content/library.ts';
import { bookName } from '../content/titles.ts';
import { locate, quotedText } from '../content/cites.ts';
import { pagesAt, printed } from '../content/printed.ts';
import type { Segment, Sentence, VerseContent } from '../content/schema.ts';
import { pagesRef } from '../text/arabic.ts';
import { sentences, type Located } from './model.ts';
import { pagesLabel } from './pages.ts';

type Cite = Sentence['cites'][number];

/** Where each cite's quote sits in its segment. */
export function locateCites(c: VerseContent, segments: Map<string, Segment>): Located[] {
  const out: Located[] = [];
  for (const { id, sentence } of sentences(c)) {
    for (const cite of sentence.cites) {
      const seg = segments.get(cite.seg);
      const span = seg && locate(seg, cite.quote);
      // a quote that reads across al-Yasir's takhrij is highlighted in pieces, the takhrij left out
      if (span) for (const p of span.parts) out.push({ id, seg: cite.seg, ...p });
    }
  }
  return out;
}

/**
 * «المجلد ١، الصفحات ٦٧٢–٦٨٢»: the print pages a segment's passage runs over, first to last (a selection may skip some), in the
 * pages the reader is shown (content/printed.ts: al-Yasir's for Ibn Kathir).
 */
export function segmentPages(seg: Segment): string {
  const p = printed(seg);
  if (p.pages) return pagesRef(p.vol, p.pages);
  const pages = [p.page, ...(p.pageMarks ?? []).map((m) => m.page)].filter((x) => x !== undefined);
  if (!pages.length) return '';
  const [first, last] = [Math.min(...pages), Math.max(...pages)];
  const vol = p.vol ?? p.pageMarks?.[0]?.vol;
  // first to last, in words: «الصفحة ٤٠», «الصفحتان ٤٠ و٤١», «الصفحات ٤٠–٤٥» (never «ص٤٠»)
  return pagesRef(
    vol,
    Array.from({ length: last - first + 1 }, (_, i) => first + i),
  );
}

/**
 * One cite as the sources sheet shows it: the quoted words as the edition prints them (with its marks), where they
 * are, which book, and whether they can be shown in the original text below.
 */
export function citeView(
  cite: Cite,
  seg: Segment | undefined,
  book: (BookRef & { title?: string }) | undefined,
): { text: string; where: string; source: string; inText: boolean } {
  const span = seg ? locate(seg, cite.quote) : null;
  return {
    text: seg && span ? quotedText(seg, span) : cite.quote,
    where: citeLabel(seg, book, span?.start),
    source: book?.title ?? '',
    inText: !!span,
  };
}

/**
 * «جامع البيان عن تأويل آي القرآن» للطبري، المجلد ٥، الصفحة ٣٨٦: where a citation is, in the pages the reader is shown
 * (content/printed.ts).
 */
export function citeLabel(seg: Segment | undefined, book: BookRef | undefined, start: number | undefined): string {
  const name = book ? bookName(book.id) : '';
  if (!seg) return name;
  const where = seg.unprinted ?? pagesLabel(pagesAt(seg, start ?? 0));
  return where ? `${name}، ${where}` : name;
}
