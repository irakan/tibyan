// Inline tokens in AI text (schema.ts, Sentence):
//   ⟦2:3:1-4⟧ words 1–4 of 2:3   ⟦2:3:5⟧ one word   ⟦2:3⟧ the whole verse   ⟦t:id⟧…⟦/t⟧ a term
// The Quran words are never in the text itself; they are drawn from content/quran at render time (D37).

export type QuranToken = { kind: 'quran'; s: number; a: number; from?: number; to?: number };
export type Token = { kind: 'text'; text: string } | QuranToken | { kind: 'term'; id: string; children: Token[] };

const TOKEN = /⟦(\d{1,3}):(\d{1,3})(?::(\d{1,3})(?:-(\d{1,3}))?)?⟧|⟦t:([a-z0-9-]+)⟧|⟦\/t⟧/g;

export function parseTokens(text: string): Token[] {
  const root: Token[] = [];
  let open: { id: string; children: Token[] } | null = null;
  const push = (t: Token) => (open ? open.children : root).push(t);
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    if (m.index > last) push({ kind: 'text', text: text.slice(last, m.index) });
    last = m.index + m[0].length;
    const [whole, s, a, from, to, term] = m;
    if (s && a) {
      const q: QuranToken = { kind: 'quran', s: Number(s), a: Number(a) };
      if (from) {
        q.from = Number(from);
        q.to = Number(to ?? from);
      }
      push(q);
    } else if (term) {
      if (open) root.push({ kind: 'term', ...open });
      open = { id: term, children: [] };
    } else if (whole === '⟦/t⟧' && open) {
      root.push({ kind: 'term', ...open });
      open = null;
    }
  }
  if (last < text.length) push({ kind: 'text', text: text.slice(last) });
  if (open) root.push({ kind: 'term', ...open });
  return root;
}

/** Every Quran token in a text, including those inside terms. */
export function quranTokens(tokens: Token[]): QuranToken[] {
  return tokens.flatMap((t) => (t.kind === 'quran' ? [t] : t.kind === 'term' ? quranTokens(t.children) : []));
}

/** The text with tokens removed, for labels that must be plain (e.g. aria-label). */
export function plainText(tokens: Token[]): string {
  return tokens
    .map((t) => (t.kind === 'text' ? t.text : t.kind === 'term' ? plainText(t.children) : '…'))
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
