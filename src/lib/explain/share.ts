// «شارك» on a verse page: the verse, its reference, the summary's first sentence, and that the wording is the AI's
// from the scholars' books, with the link. The system's share sheet where there is one, else a copy. Loaded on the tap.
// (The share card image, design A's B3, comes with its own screen.)
import { parseTokens, plainText, quotedText } from '../content/tokens.ts';
import { peekSurah } from '../quran/data.ts';
import { appNamePlain } from '../config.ts';
import { verseRef } from '../text/arabic.ts';
import type { Explain } from './state.svelte.ts';

/** a sentence as plain text, with the Quran words it quotes written out inside ﴿ ﴾ */
function plain(text: string): string {
  return parseTokens(text)
    .map((t) => {
      if (t.kind === 'quran') {
        const v = peekSurah(t.s)?.verses[t.a - 1];
        return v ? `﴿${quotedText(v.words, t)}﴾` : '';
      }
      return plainText([t]);
    })
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
}

export function shareText(ex: Explain): string {
  const v = peekSurah(ex.s)?.verses[ex.a - 1];
  const verse = v ? quotedText(v.words, { kind: 'quran', s: ex.s, a: ex.a }) : '';
  const first = ex.content?.summary[0];
  return [`﴿${verse}﴾ [${verseRef(ex.s, ex.a)}]`, first ? plain(first.text) : '', '(الشرح بعبارة الذكاء الاصطناعي، من كتب العلماء)', appNamePlain]
    .filter(Boolean)
    .join('\n');
}

export async function shareVerse(ex: Explain, _from: HTMLElement): Promise<void> {
  const text = shareText(ex);
  const url = `${location.origin}/${ex.s}/${ex.a}`;
  if (navigator.share) {
    try {
      await navigator.share({ text, url });
      return;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(`${text}\n${url}`);
    ex.toast = { text: 'نُسخ النص والرابط' };
  } catch {
    ex.toast = { text: 'تعذّر النسخ' };
  }
  setTimeout(() => (ex.toast = null), 4000);
}
