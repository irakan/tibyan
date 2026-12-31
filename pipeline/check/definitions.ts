// definition-verbatim (spec §2.4, §5; K7, Q14): every `Definition` the app shows (devices.ts: what a device is, in
// Ibn 'Uthaymin's words; explainers.ts: every quote under an explainer card's sentences; content/glossary.json: every
// quote from a book's page under a term's definition, D92; standings.ts: the method page's standings and the proof of
// its line on Ibn Hazm, a scholar's words on an author) must be found word for word on
// the page it cites, both sides compared after src/lib/text/normalise.ts (normaliseStrict, by cites.ts `locateIn`: the
// app's own matcher, which only unifies spaces and drops tatweel and invisible marks).
//
// Where a page's text comes from:
// - a book of role «definitions», «questions» or «terms» (books.ts), or any book a standing quotes: its stored pages,
//   content/books/{book}.json, keyed by printed page («{volume}/{page}» in a book of several volumes)
//   (pipeline/build/books.ts for the Shamela books; typed from the scan for «شرح البلاغة من كتاب قواعد اللغة
//   العربية»). A quote may run on from its page onto the next one.
// - the card on abrogation only (spec §2.4): the per-verse segments of a library book (content/sources), at the
//   quote's volume and page by the segment's page marks (cites.ts `pageAt`).
// It also holds the explainer cards to their shape: the five ids, a title that asks the reader's question (ending in
// «؟», with no bare technical word), and every sentence over at least one quote and within 35 words (D75).
// Usage: node pipeline/check/definitions.ts  → prints each miss; exit 1 if there is any.
import { readFileSync } from 'node:fs';
import { readFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { wordCount } from './rules.ts';
import { devices, type Definition } from '../../src/lib/content/devices.ts';
import { EXPLAINER_IDS, explainers, type Explainer } from '../../src/lib/content/explainers.ts';
import { bookById } from '../../src/lib/content/books.ts';
import { ibnHazmProof, sectsProof, standings as allStandings, type Standing } from '../../src/lib/content/standings.ts';
import { locateIn, pageAt } from '../../src/lib/content/cites.ts';
import type { GlossaryTerm, Segment } from '../../src/lib/content/schema.ts';

/** A stored book: its pages' texts by printed page (content/books/{book}.json). */
export type StoredPages = Record<string, { text: string }>;
export type PageSource = {
  /** the stored pages of a whole book, or undefined when it has none */
  stored: (book: string) => StoredPages | undefined;
  /** every per-verse segment of a book (content/sources), for the card that may quote them */
  segments: (book: string) => Pick<Segment, 'id' | 'text' | 'vol' | 'page' | 'pageMarks'>[];
};
/**
 * A quote to check, where it is shown, and whether a per-verse segment may back it (the abrogation card), or only a
 * stored page, whatever the book's roles (a standing: a library book's own foreword or preface is quoted there).
 */
export type Quoted = { where: string; def: Definition; segmentsAllowed?: boolean; storedOnly?: boolean };
export type DefinitionIssue = { where: string; message: string; text: string };

/** The glossary's entries (content/glossary.json), or none before it is written. */
const readGlossary = (): GlossaryTerm[] => {
  try {
    return JSON.parse(readFileSync(path.join(contentDir, 'glossary.json'), 'utf8')) as GlossaryTerm[];
  } catch {
    return [];
  }
};

/** A standing's page quote, without what is only shown with it. */
const pageQuote = ({ quote, book, page, vol }: Standing): Definition => ({ quote, book, page, ...(vol ? { vol } : {}) });

/** Every `Definition` the app shows: the devices' definitions, each explainer card's quotes, sentence by sentence,
 *  the glossary's quotes from a book's page (D92; its quotes from a verse's books are checked by cards.ts), and the
 *  method page's standings with the proof of its line on Ibn Hazm. */
export function quotesToCheck(
  cards: Explainer[] = explainers,
  glossary: GlossaryTerm[] = readGlossary(),
  standings: Record<string, Standing> = allStandings,
): Quoted[] {
  const out: Quoted[] = [];
  for (const d of devices) if (d.definition) out.push({ where: `devices.${d.id}`, def: d.definition });
  for (const c of cards)
    c.body.forEach((s, i) =>
      s.quotes.forEach((def, j) => out.push({ where: `explainers.${c.id}.body[${i}].quotes[${j}]`, def, segmentsAllowed: c.id === 'naskh' })),
    );
  for (const t of glossary)
    t.definition.forEach((s, i) => (s.quotes ?? []).forEach((def, j) => out.push({ where: `glossary.${t.id}.definition[${i}].quotes[${j}]`, def })));
  for (const [id, s] of Object.entries(standings)) out.push({ where: `standings.${id}`, def: pageQuote(s), storedOnly: true });
  out.push({ where: 'method.ibnHazm', def: pageQuote(ibnHazmProof), storedOnly: true });
  for (const [i, s] of sectsProof.entries()) out.push({ where: `method.sects[${i}]`, def: pageQuote(s), storedOnly: true });
  return out;
}

const pageName = (def: Definition) => `${def.vol ? `vol ${def.vol} ` : ''}p. ${def.page}`;

/** What is wrong with a quote against its page, or null when it is there word for word. */
export function definitionError({ def, segmentsAllowed, storedOnly }: Quoted, src: PageSource): string | null {
  const book = bookById.get(def.book);
  if (!book) return `no book «${def.book}» in books.ts`;
  // the books that define (devices) or answer the cards' questions (explainers), and the pages a standing quotes:
  // their quoted pages are stored
  if (storedOnly || book.roles.includes('definitions') || book.roles.includes('questions') || book.roles.includes('terms')) {
    const pages = src.stored(def.book);
    if (!pages) return `no stored pages for ${def.book}: content/books/${def.book}.json`;
    // a book of several volumes keys its pages «{volume}/{page}» (pipeline/build/books.ts)
    const key = (n: number) => (def.vol ? `${def.vol}/${n}` : String(n));
    const page = pages[key(def.page)];
    if (!page) return `${def.book} page ${key(def.page)} is not stored (stored: ${Object.keys(pages).join(', ')})`;
    if (locateIn(page.text, def.quote)) return null;
    // a quote that starts on its page and runs on onto the next
    const next = pages[key(def.page + 1)];
    if (next) {
      const at = locateIn(`${page.text}\n${next.text}`, def.quote);
      if (at && at.start < page.text.length) return null;
    }
    const elsewhere = Object.entries(pages).find(([, p]) => locateIn(p.text, def.quote))?.[0];
    return elsewhere ? `quote is on ${def.book} page ${elsewhere}, not page ${def.page}` : `quote not found verbatim on ${def.book} page ${def.page}`;
  }
  if (!segmentsAllowed)
    return `${def.book} is not a book of role «definitions» or «questions» (books.ts), and only the abrogation card may quote a verse's segments`;
  const found: { id: string; vol?: string; page?: number }[] = [];
  for (const seg of src.segments(def.book)) {
    const at = locateIn(seg.text, def.quote);
    if (at) found.push({ id: seg.id, ...pageAt(seg, at.start) });
  }
  if (!found.length) return `quote not found verbatim in any ${def.book} segment`;
  if (found.some((f) => f.page === def.page && (def.vol === undefined || f.vol === def.vol))) {
    const vols = new Set(found.filter((f) => f.page === def.page).map((f) => f.vol));
    if (def.vol === undefined && vols.size > 1) return `the quote is on p. ${def.page} of several volumes (${[...vols].join(', ')}): give \`vol\``;
    return null;
  }
  return `quote is in ${found.map((f) => `${f.id} (${f.vol ? `vol ${f.vol} ` : ''}p. ${f.page})`).join(', ')}, not on ${pageName(def)}`;
}

/** A title asks the reader's question in plain words: never a field's technical word (rules.ts `bare-term`). */
const BARE_TITLE = /(?:^|[\s«])[وفبل]?(?:ال|لل)?(?:مخاطَ?ب|مبهم|منسوخ|ناسخ|نسخ|متشابه|إسرائيليات|محكم)|سبب النزول/;

/** The explainer cards' shape (spec §2.4): the five ids in order, a question for a title, a quote under every sentence. */
export function explainerShapeIssues(cards: Explainer[] = explainers): DefinitionIssue[] {
  const out: DefinitionIssue[] = [];
  const ids = cards.map((c) => c.id);
  if (ids.join() !== EXPLAINER_IDS.join())
    out.push({ where: 'explainers', message: `the cards must be ${EXPLAINER_IDS.join(', ')}, in order`, text: ids.join(', ') });
  for (const c of cards) {
    if (!c.title.endsWith('؟')) out.push({ where: `explainers.${c.id}.title`, message: "a title is the reader's question, ending in «؟»", text: c.title });
    if (BARE_TITLE.test(c.title))
      out.push({ where: `explainers.${c.id}.title`, message: 'a bare technical word in a title: ask the question in plain words', text: c.title });
    if (!c.body.length) out.push({ where: `explainers.${c.id}`, message: 'a card with no sentences', text: c.title });
    c.body.forEach((s, i) => {
      const where = `explainers.${c.id}.body[${i}]`;
      if (!s.quotes.length) out.push({ where, message: 'a sentence with no quote: every sentence rests on at least one', text: s.text });
      const n = wordCount(s.text);
      if (n > 35) out.push({ where, message: `a sentence of ${n} words (at most 35, D75): split it`, text: s.text });
    });
  }
  return out;
}

export function checkDefinitions(quotes: Quoted[], src: PageSource): DefinitionIssue[] {
  return quotes.flatMap((q) => {
    const message = definitionError(q, src);
    return message ? [{ where: q.where, message: `[definition-verbatim] ${message}`, text: q.def.quote }] : [];
  });
}

const readJson = async <T>(file: string): Promise<T> => JSON.parse(await readFile(file, 'utf8')) as T;

/** The page source as content/ holds it: content/books/{book}.json, and every segment under content/sources. */
export async function contentPages(dir = contentDir): Promise<PageSource> {
  const bookFiles = (await readdir(path.join(dir, 'books')).catch(() => [] as string[])).filter((f) => f.endsWith('.json'));
  const books = await Promise.all(bookFiles.map((f) => readJson<{ book: string; pages: StoredPages }>(path.join(dir, 'books', f))));
  const stored = new Map<string, StoredPages>();
  books.forEach((data, i) => {
    if (`${data.book}.json` !== bookFiles[i]) throw new Error(`content/books/${bookFiles[i]}: its "book" is «${data.book}»`);
    stored.set(data.book, data.pages);
  });
  const sources = path.join(dir, 'sources');
  const entries = await readdir(sources).catch(() => [] as string[]);
  const nested = await Promise.all(
    entries.map(async (s) =>
      s.endsWith('.json') ? [s] : (await readdir(path.join(sources, s))).filter((f) => f.endsWith('.json')).map((f) => path.join(s, f)),
    ),
  );
  const files = await Promise.all(nested.flat().map((f) => readJson<{ segments?: Segment[] }>(path.join(sources, f))));
  const byBook = new Map<string, Segment[]>();
  const seen = new Set<string>();
  for (const seg of files.flatMap((f) => f.segments ?? [])) {
    if (seen.has(seg.id)) continue;
    seen.add(seg.id);
    byBook.set(seg.book, [...(byBook.get(seg.book) ?? []), seg]);
  }
  return { stored: (book) => stored.get(book), segments: (book) => byBook.get(book) ?? [] };
}

if (import.meta.main) {
  const quotes = quotesToCheck();
  const issues = [...explainerShapeIssues(), ...checkDefinitions(quotes, await contentPages())];
  for (const i of issues) console.log(`${i.where}: ${i.message}: «${i.text}»`);
  const cards = new Set(quotes.map((q) => q.where.split('.').slice(0, 2).join('.')));
  console.log(
    `${quotes.length} quotes (${devices.filter((d) => d.definition).length} device definitions; ${EXPLAINER_IDS.length} explainer cards, ${[...cards].filter((c) => c.startsWith('explainers')).length} with quotes; ${quotes.filter((q) => q.where.startsWith('glossary')).length} under ${[...cards].filter((c) => c.startsWith('glossary')).length} glossary terms; ${quotes.filter((q) => q.where.startsWith('standings.')).length} standings, the line on Ibn Hazm and ${quotes.filter((q) => q.where.startsWith('method.sects')).length} on the sects): ${issues.length ? `${issues.length} issue(s)` : 'all found on their pages'}`,
  );
  if (issues.length) process.exit(1);
}
