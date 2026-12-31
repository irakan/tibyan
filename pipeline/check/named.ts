// Where a verse's own words hold one of a card's aliases (D92): the gate's early warning only. The lists and the cards
// read where the Quran names a person, a group or a place from the card (`named`, schema.ts), never from this match: it
// took «يَٰبَنِيٓ إِسۡرَٰٓءِيلَ» for Ya'qub until «بني» was made an exception, and the next surah would need the next one.
// pipeline/check/cards.ts (named-unlisted) warns of a finished verse this finds that the card does not list.
import { qfold, type QWord } from '../../src/lib/content/lists.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';

/** A name as the check compares it with the Quran's words: the hamza and its seat dropped before folding, as the two
 *  spell it apart («إسرائيل», «إِسۡرَٰٓءِيلَ»; «الملائكة», «لِلۡمَلَـٰٓئِكَةِ»); then ى as ي and ة as ه. */
const unhamza = (s: string) => s.replace(/[يىو][\u064b-\u0653\u0670]*\u0654|[\u0654\u0621\u0626\u0624]/g, ''); // a lone hamza above, ء ئ ؤ
const skel = (s: string) => s.replace(/ى/g, 'ي').replace(/ة/g, 'ه');
/** An alias, as everyday Arabic spells it, folded for comparing with the Quran's words. */
export const nameFold = (alias: string) => skel(normaliseLoose(unhamza(alias)).replace(/[أإآ]/g, 'ا'));
/** A Digital Khatt word folded the same way: the small yeh of «إِبۡرَٰهِـۧمَ» is a yeh; «ى» with a small alif is the
 *  «ى» of everyday spelling at the end («مُوسَىٰ»), an «ا» inside («مِيكَىٰلَ», ميكال). */
const dkName = (dk: string) =>
  skel(
    qfold(unhamza(dk).replace(/\u06e7/g, 'ي'))
      .replace(/ىا$/, 'ى')
      .replace(/ىا/g, 'ا'),
  );
/** The forms in which a Quran word may hold a name: as it is; after a clitic (و ف ب ل ك); «لل» for «ل» + «ال»
 *  («لِلۡمَلَـٰٓئِكَةِ»); after a call's «يا» («يَٰٓـَٔادَمُ», «يَٰمُوسَىٰ»). */
const nameForms = (f: string) => [f, f.replace(/^[وفبلك](?=..)/, ''), f.replace(/^[وف]?لل(?=..)/, 'ال'), f.replace(/^[وف]?يا(?=..)/, '').replace(/^ا+/, 'ا')];

/** «بني», «بنو», «يا بني» before a name: the name is then a people's («بني إسرائيل»), not the person's (يعقوب) */
const SONS = /^[وف]?(?:يا)?بن[يو]$/;

/**
 * Where a verse's own words name someone or something by one of its aliases (the cards of «person», «community»,
 * «place»): the word span of the first match, or null. Each word of a several-word alias in turn («بني إسرائيل»); a
 * clitic, «لل» or a call's «يا» only before the first. A name right after «بني» is the people's, so it counts only
 * for an alias that holds «بني» itself.
 */
export function namedIn(ws: readonly QWord[], aliases: readonly string[]): [number, number] | null {
  const words = ws.filter((w) => !w.end).map((w) => ({ p: w.p, f: dkName(w.dk) }));
  for (const alias of aliases) {
    const parts = nameFold(alias).split(' ');
    for (let i = 0; i + parts.length <= words.length; i++)
      if (nameForms(words[i]!.f).includes(parts[0]!) && parts.every((x, k) => k === 0 || words[i + k]!.f === x) && !(i > 0 && SONS.test(words[i - 1]!.f)))
        return [words[i]!.p, words[i + parts.length - 1]!.p];
  }
  return null;
}
