// Where a cited quote is printed, for the source lines («من: الطبري (المجلد ٢، الصفحة ٤٢١)، وابن كثير (…)»). The
// strict matching of locate.ts normalises a whole segment (a long one costs a frame), so this finds a quote by plain
// search first, which finds nearly all of them, and only then with the short marks dropped (harakat, tatweel, the
// forms of alef). A quote it cannot place gives its passage's pages. Loaded with the sections after the first frame.
import { locate } from '../content/cites.ts';
import { refById, type BookRef } from '../content/library.ts';
import { pagesAt, printed, type Page } from '../content/printed.ts';
import type { Segment, Sentence } from '../content/schema.ts';
import { ar, pagesWords } from '../text/arabic.ts';
import { bookOfSeg } from './model.ts';

type Cite = Sentence['cites'][number];

const loose = new Map<string, { text: string; map: number[] }>();
/** The text with the short marks dropped and alef, ya and ta marbuta in one form, with each character's offset. */
function looseText(text: string): { text: string; map: number[] } {
  const out: string[] = [];
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    if ((c >= 0x64b && c <= 0x65f) || c === 0x670 || c === 0x640 || (c >= 0x6d6 && c <= 0x6ed)) continue;
    const ch = c === 0x622 || c === 0x623 || c === 0x625 || c === 0x671 ? 'ا' : c === 0x649 ? 'ي' : c === 0x629 ? 'ه' : c <= 32 || c === 0xa0 ? ' ' : text[i]!;
    if (ch === ' ' && out.at(-1) === ' ') continue;
    out.push(ch);
    map.push(i);
  }
  return { text: out.join(''), map };
}
function looseFind(seg: Segment, quote: string): number {
  let t = loose.get(seg.id);
  if (!t) {
    if (loose.size > 32) loose.clear();
    loose.set(seg.id, (t = looseText(seg.text)));
  }
  const q = looseText(quote).text.trim();
  const at = q ? t.text.indexOf(q) : -1;
  return at < 0 ? -1 : t.map[at]!;
}

/** The pages a segment's passage runs over, as the reader is shown them (content/printed.ts): first and last. */
export function passagePages(seg: Segment): Page[] {
  const p = printed(seg);
  if (p.pages) return p.pages.map((page) => ({ vol: p.vol, page }));
  const all = [{ vol: p.vol, page: p.page }, ...(p.pageMarks ?? []).map((m) => ({ vol: m.vol ?? p.vol, page: m.page }))].filter((x) => x.page !== undefined);
  return all.length > 1 ? [all[0]!, all.at(-1)!] : all;
}

/** The page a cite's quote is printed on; one that cannot be placed: its passage's pages. */
export function citePages(cite: Cite, seg: Segment | undefined): Page[] {
  if (!seg) return [];
  const p = printed(seg);
  if (p.pages) return pagesAt(seg, 0);
  if (!p.pageMarks?.length) return p.page === undefined ? [] : [{ vol: p.vol, page: p.page }];
  let at = seg.text.indexOf(cite.quote);
  if (at < 0) at = looseFind(seg, cite.quote);
  // Ibn Kathir's words with al-Yasir's takhrij inside them: placed by the matcher that reads across it
  if (at < 0 && seg.takhrij?.length) at = locate(seg, cite.quote)?.start ?? -1;
  return at < 0 ? passagePages(seg) : pagesAt(seg, at);
}

/**
 * «المجلد ٢، الصفحتان ٤٠٥ و٤١٢»: a book's pages in one source line, by volume, in words; more than three in a volume
 * as a span «الصفحات ٤٠٥–٤٥٠».
 */
export function pagesLabel(pages: Page[]): string {
  const vols = new Map<string, number[]>();
  for (const p of pages) {
    if (p.page === undefined) continue;
    const list = vols.get(p.vol ?? '') ?? [];
    list.push(p.page);
    vols.set(p.vol ?? '', list);
  }
  return [...vols].map(([vol, list]) => [vol ? `المجلد ${ar(vol)}` : '', pagesWords(list, 3)].filter(Boolean).join('، ')).join('؛ ');
}

/** A source line's parts: each book the sentences cite, in the order first cited, with its pages. */
export function sourceParts(list: Sentence[], segById: Map<string, Segment>): { book: BookRef; pages: string }[] {
  const by = new Map<string, { book: BookRef; pages: Page[] }>();
  for (const s of list) {
    for (const cite of s.cites) {
      const book = bookOfSeg(cite.seg, segById) ?? refById.get(cite.seg.split(':')[0]!);
      if (!book) continue;
      const entry = by.get(book.id) ?? { book, pages: [] };
      entry.pages.push(...citePages(cite, segById.get(cite.seg)));
      by.set(book.id, entry);
    }
  }
  return [...by.values()].map((x) => ({ book: x.book, pages: pagesLabel(x.pages) }));
}
