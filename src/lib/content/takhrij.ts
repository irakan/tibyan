// The abridgers' own words inside Ibn Kathir's text. «اليسير في اختصار تفسير ابن كثير» prints, in square brackets,
// where a hadith was narrated and its number there («[رواه الترمذي/ ٢٤٥٩]», «[البخاري/ ٤١٤٣ ومسلم/ ٢٠١٧]»): the
// committee's addition, not Ibn Kathir's words. The content keeps them in the text as printed and marks each one
// (Segment `takhrij`: from «[» to just past «]»); where a quote sits against them is takhrij-text.ts's (cites.ts
// `locate`: `where: 'takhrij'` for a quote of the committee's words, `parts` for one that reads across them). This
// file is how the app draws and credits them.
//
// The reader must tell the two kinds of square bracket apart at a glance (D83, the maintainer's rule: never confuse the
// reader). The other brackets in his text (the words of a manuscript its editor restored, «[فَقَالَ]», and verse
// references) are Ibn Kathir's text: they are drawn as his words, the brackets themselves faint. The committee's
// takhrij is drawn in the interface face, quiet, as the editors' words are, and said once, before the text, what it
// is and how to read it. A quote that lies wholly inside one is credited to the committee, never to him.
import type { Span } from './cites.ts';

/** What a quote from the abridgers' addition is credited to, in place of Ibn Kathir's name. */
export const ADDITION_LABEL = 'من تخريج لجنة «اليسير في اختصار تفسير ابن كثير»';

/**
 * Said once, before a text that holds one or more (the original texts, the first quote that holds one): whose the
 * bracket is, then the four things the committee says it puts there (its introduction, vol. 1 pp. 9–10; research
 * yasir-method.md: linking words, «[وغيرهم]» for the holders it cut, a hadith's narrator, number and grade,
 * corrections of the manuscripts), then how to read one, on the example the coordinator gave. «نُسخ» is never used
 * for the manuscripts: it reads as «نَسْخ» (a ruling lifted).
 */
export const ADDITION_NOTE =
  'وما بين القوسين المربعين بخطٍّ مختلف ليس من كلام ابن كثير، بل كتبته لجنة «اليسير في اختصار تفسير ابن كثير». وهو واحد من أربعة: كلمةٌ تصل بها اللجنة بين العبارات؛ أو «[وغيرهم]» مكان أسماء قائلين آخرين حذفتها؛ أو مَن روى الحديث ورقمه في كتابه، وهل الحديث صحيح (ويسمى هذا تخريج الحديث)؛ أو تصحيحٌ لخطأ وجدته اللجنة في مخطوطات الكتاب، في نسبة كلام إلى قائله أو حديث إلى مَن رواه. فمثلًا [رواه الترمذي/ ٢٤٥٩] معناه: الحديث رقم ٢٤٥٩ في «سنن الترمذي».';

/** Where in a segment's text the abridgers' additions are (none in a book other than Ibn Kathir's). */
export const additions = (seg: { takhrij?: Span[] }): Span[] => seg.takhrij ?? [];

/** A piece of a book's text as it is drawn: his words, the committee's takhrij, or one of his own faint brackets. */
export type Piece = { text: string; kind?: 'takhrij' | 'bracket' };

/**
 * The text that starts at `start` in a segment, cut where a takhrij starts and ends, and around every other square
 * bracket. Offsets are the segment's, so a run of the original text or a quote cut from it is drawn the same way.
 */
export function pieces(takhrij: Span[], start: number, text: string): Piece[] {
  const out: Piece[] = [];
  const push = (t: string, kind?: Piece['kind']) => {
    if (!t) return;
    const last = out.at(-1);
    if (last && last.kind === kind && kind !== 'bracket') last.text += t;
    else out.push(kind ? { text: t, kind } : { text: t });
  };
  let i = 0;
  while (i < text.length) {
    const at = start + i;
    const t = takhrij.find((s) => s.start <= at && at < s.end);
    if (t) {
      const end = Math.min(text.length, t.end - start);
      push(text.slice(i, end), 'takhrij');
      i = end;
      continue;
    }
    // up to the next takhrij or the text's end, his words with their brackets set apart
    const next = Math.min(text.length, ...takhrij.filter((s) => s.start > at).map((s) => s.start - start));
    for (const part of text.slice(i, next).split(/([[\]])/)) push(part, part === '[' || part === ']' ? 'bracket' : undefined);
    i = next;
  }
  return out;
}
