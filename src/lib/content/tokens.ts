// Inline tokens in AI text (schema.ts, Sentence):
//   ⟦2:3:1-4⟧ words 1–4 of 2:3   ⟦2:3:5⟧ one word   ⟦2:3⟧ the whole verse   ⟦t:id⟧…⟦/t⟧ a term
//   ⟦n:id⟧…⟦/n⟧ a name: a person («ibn-abbas»), a group of people («community:munafiqun») or a place («place:babil»)
// The Quran words are never in the text itself; they are drawn from content/quran at render time (D37). Terms and names
// are marked by the writer, never found by matching words (D92): the app links only what is marked.

export type QuranToken = { kind: 'quran'; s: number; a: number; from?: number; to?: number };
/** a marked span of words: a term or a name */
export type Span = { kind: 'term' | 'name'; id: string; children: Token[] };
export type Token = { kind: 'text'; text: string } | QuranToken | Span;

const TOKEN = /⟦(\d{1,3}):(\d{1,3})(?::(\d{1,3})(?:-(\d{1,3}))?)?⟧|⟦([tn]):([a-z0-9:-]+)⟧|⟦\/([tn])⟧/g;
const KIND = { t: 'term', n: 'name' } as const;
/** every mark, opening or closing: what is left is the words as written */
export const MARKS = /⟦[tn]:[a-z0-9:-]+⟧|⟦\/[tn]⟧/g;
/** the text with its term and name marks taken out (Quran tokens kept) */
export const unmarked = (text: string) => text.replace(MARKS, '');
const NAME_MARKS = /⟦n:[a-z0-9:-]+⟧|⟦\/n⟧/g;

/**
 * A copy of content with every name mark taken out, so a check that reads the words sees them as written. Name marks
 * are links and nothing more; their own check is `nameMarkErrors`.
 */
export function withoutNameMarks<T>(x: T): T {
  if (typeof x === 'string') return x.replace(NAME_MARKS, '') as T;
  if (Array.isArray(x)) return x.map(withoutNameMarks) as T;
  if (x && typeof x === 'object') return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, withoutNameMarks(v)])) as T;
  return x;
}

/**
 * What is wrong with the marks in content (D92): a name mark outside a sentence's text (headings, labels and the rest
 * are never linked), a name no card has (`ids`: a person's id, «community:…», «place:…»), a name that is never marked
 * (`never`: the authors of the five tafsir books, whose card the source line under nearly every point opens), and marks
 * that nest, are left open or close what is not open. `where` names the content in each problem.
 */
export function nameMarkErrors(x: unknown, ids: ReadonlySet<string>, where = '', never: ReadonlySet<string> = new Set()): string[] {
  if (typeof x === 'string') {
    if (!x.includes('⟦n:') && !x.includes('⟦/n⟧') && !x.includes('⟦t:')) return [];
    const out: string[] = [];
    const sentence = where.endsWith('.text');
    let open: string | null = null;
    for (const m of x.matchAll(/⟦([tn]):([a-z0-9:-]+)⟧|⟦\/([tn])⟧/g)) {
      const [, kind, id, close] = m;
      if (kind === 'n' && !sentence) out.push(`${where}: a name is marked outside a sentence's text («${id}»); headings and labels are not linked`);
      if (kind === 'n' && !ids.has(id!)) out.push(`${where}: the name mark «${id}» names no card (people.json, communities.json, places.json)`);
      if (kind === 'n' && never.has(id!)) out.push(`${where}: «${id}» wrote one of the five tafsir books, whose authors are never marked (writer.md, Names)`);
      if (kind && open) out.push(`${where}: a ${kind === 'n' ? 'name' : 'term'} mark inside another mark`);
      if (kind) open = kind;
      else if (open !== close) out.push(`${where}: «⟦/${close}⟧» closes no open mark`);
      else open = null;
    }
    if (open === 'n') out.push(`${where}: a name mark is left open`);
    return out;
  }
  if (Array.isArray(x)) return x.flatMap((v, i) => nameMarkErrors(v, ids, `${where}[${i}]`, never));
  if (x && typeof x === 'object') return Object.entries(x).flatMap(([k, v]) => nameMarkErrors(v, ids, where ? `${where}.${k}` : k, never));
  return [];
}

export function parseTokens(text: string): Token[] {
  const root: Token[] = [];
  let open: Span | null = null;
  const push = (t: Token) => (open ? open.children : root).push(t);
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) push({ kind: 'text', text: text.slice(last, m.index) });
    last = m.index + m[0].length;
    const [, s, a, from, to, letter, id, close] = m;
    if (s && a) {
      const q: QuranToken = { kind: 'quran', s: Number(s), a: Number(a) };
      if (from) {
        q.from = Number(from);
        q.to = Number(to ?? from);
      }
      push(q);
    } else if (letter && id) {
      // marks do not nest: a new one closes the one still open
      if (open) root.push(open);
      open = { kind: KIND[letter as 't' | 'n'], id, children: [] };
    } else if (close && open && open.kind === KIND[close as 't' | 'n']) {
      root.push(open);
      open = null;
    }
  }
  if (last < text.length) push({ kind: 'text', text: text.slice(last) });
  if (open) root.push(open);
  return root;
}

/** Every Quran token in a text, including those inside terms. */
export function quranTokens(tokens: Token[]): QuranToken[] {
  return tokens.flatMap((t) => (t.kind === 'quran' ? [t] : 'children' in t ? quranTokens(t.children) : []));
}

/** The text with tokens removed, for labels that must be plain (e.g. aria-label). */
export function plainText(tokens: Token[]): string {
  return tokens
    .map((t) => (t.kind === 'text' ? t.text : 'children' in t ? plainText(t.children) : '…'))
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * The words a Quran token quotes, in Digital Khatt. The rub' al-hizb sign «۞» that starts some verses marks a
 * division of the mushaf, not part of the words: the page view keeps it, a quotation drops it.
 */
export function quotedText(words: { p: number; dk: string; end?: boolean }[], t: QuranToken): string {
  return words
    .filter((w) => !w.end && (t.from === undefined || (w.p >= t.from && w.p <= (t.to ?? t.from))))
    .map((w) => w.dk.replace(/\u06de\s*/g, ''))
    .filter(Boolean)
    .join(' ');
}
