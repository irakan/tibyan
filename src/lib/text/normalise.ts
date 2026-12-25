// Arabic normalisation shared by search and the exact-quote check.
// Strict mode (quotes): removes only tatweel and invisible marks, unifies whitespace, keeps letters and harakat,
// and puts stacked harakat in Unicode canonical order (sources write shadda+fatha, keyboards fatha+shadda).
// Loose mode (search, alignment): also removes harakat and Quranic marks and folds letter variants.

const INVISIBLE = /[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;
const TATWEEL = /\u0640/g;
// harakat, Quranic annotation marks, superscript alef, small high/low signs
const MARKS = /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/g;

/** Unicode canonical combining classes of the Arabic marks that stack (others: 230, above). */
const CCC: Record<string, number> = {
  '\u064b': 27,
  '\u064c': 28,
  '\u064d': 29,
  '\u064e': 30,
  '\u064f': 31,
  '\u0650': 32,
  '\u0651': 33,
  '\u0652': 34,
  '\u0670': 35,
  '\u0655': 220,
  '\u0656': 220,
};
const isMark = (ch: string) => /[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u08d3-\u08ff]/.test(ch);
const ccc = (ch: string) => CCC[ch] ?? 230;

/**
 * Sort each run of combining marks by canonical combining class (stable), as Unicode canonical
 * ordering does — without composing or decomposing letters, so the length is unchanged and
 * character positions still map 1:1 to the original.
 */
export function orderMarks(s: string): string {
  if (!/[\u0651\u064b-\u0652\u0670]/.test(s)) return s;
  const out = s.split('');
  for (let i = 0; i < out.length;) {
    if (!isMark(out[i]!)) {
      i++;
      continue;
    }
    let j = i;
    while (j < out.length && isMark(out[j]!)) j++;
    if (j - i > 1) {
      const run = out.slice(i, j).map((ch, k) => ({ ch, k }));
      run.sort((a, b) => ccc(a.ch) - ccc(b.ch) || a.k - b.k);
      for (let k = 0; k < run.length; k++) out[i + k] = run[k]!.ch;
    }
    i = j;
  }
  return out.join('');
}

export function normaliseStrict(s: string): string {
  return orderMarks(s.replace(INVISIBLE, '').replace(TATWEEL, '').replace(/\s+/g, ' ').trim());
}

export function normaliseLoose(s: string): string {
  return normaliseStrict(s)
    .replace(MARKS, '')
    .replace(/[\u0622\u0623\u0625\u0671\u0672\u0673]/g, '\u0627') // آ أ إ ٱ → ا
    .replace(/\u0649/g, '\u064a') // ى → ي
    .replace(/\u0629/g, '\u0647') // ة → ه
    .replace(/[\u0624]/g, '\u0648') // ؤ → و
    .replace(/[\u0626]/g, '\u064a') // ئ → ي
    .replace(/[\u06cc\u06d2]/g, '\u064a')
    .replace(/[^\u0621-\u064a0-9\u0660-\u0669 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * normaliseStrict, plus a map from each character of the result back to its index in `s`.
 * Lets the app find a cited quote (matched after normalisation) in the original text.
 */
export function normaliseStrictMapped(s: string): { text: string; map: number[] } {
  let text = '';
  const map: number[] = [];
  let space = -1;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i]!;
    if (/[\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff\u0640]/.test(ch)) continue;
    if (/\s/.test(ch)) {
      if (space < 0) space = i;
      continue;
    }
    if (space >= 0 && text.length > 0) {
      text += ' ';
      map.push(space);
    }
    space = -1;
    text += ch;
    map.push(i);
  }
  // reorder marks in place: positions inside a run of marks all belong to the same letter
  return { text: orderMarks(text), map };
}
