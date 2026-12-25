// Copy a quote exactly from a segment: type the phrase without harakat (or with), get the
// segment's own characters, ready for a cite, with what the gate will say of it (pipeline/check/verse.ts
// quoteError): too short or long, over an al-Yasir «…» line, or over the edge of al-Yasir's takhrij «[…]».
// Usage: node pipeline/tools/quote.ts <s:a | s:intro> <book | segment id> "<phrase>"
//   node pipeline/tools/quote.ts 2:2 tabari "لا شك فيه"
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { looseIndex } from '../lib/anchors.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { against, spanFree, type Spanned } from '../../src/lib/content/takhrij-text.ts';
import { quoteError } from '../check/verse.ts';

const [key, which, ...rest] = process.argv.slice(2);
const phrase = rest.join(' ');
if (!key || !which || !phrase) throw new Error('usage: quote.ts <s:a | s:intro> <book | segment id> "<phrase>"');
const [s, a] = key.split(':');
const file = path.join(contentDir, 'sources', s!, `${a}.json`);
const { segments } = JSON.parse(await readFile(file, 'utf8')) as { segments: (Spanned & { id: string; book: string })[] };
const segs = segments.filter((x) => x.id === which || x.book === which);
if (!segs.length) throw new Error(`no segment ${which} in ${file}; have: ${segments.map((x) => x.id).join(', ')}`);
const needle = normaliseLoose(phrase);

/** Every place `needle` is in `text`, ignoring harakat: the text's own characters, each ending with its word's marks. */
function* occurrences(text: string): Generator<{ from: number; to: number }> {
  const { loose, map } = looseIndex(text);
  for (let at = loose.indexOf(needle); needle && at >= 0; at = loose.indexOf(needle, at + 1)) {
    const from = map[at]!;
    let to = map[at + needle.length - 1]! + 1;
    while (to < text.length && /[\u064b-\u065f\u0670\u06d6-\u06ed]/.test(text[to]!)) to++;
    yield { from, to };
  }
}

let found = 0;
const show = (seg: Spanned & { id: string }, exact: string, note: string) => {
  // the gate's own verdict (verse.ts quoteError, over the app's matcher): what it will say of this quote
  const wrong = quoteError(seg, seg.id, exact) ?? (exact.includes('\n…\n') ? 'crosses a «…» line: split it' : null);
  console.log(`${seg.id}${note}${wrong ? `  ✗ ${wrong}` : ''}\n${exact}\n`);
  found++;
};
for (const seg of segs) {
  // in the text as it stands: Ibn Kathir's words, or al-Yasir's takhrij «[…]» (its editors' words, quoted alone)
  for (const { from, to } of occurrences(seg.text)) {
    const kind = against(seg, { start: from, end: to });
    show(seg, seg.text.slice(from, to), kind === 'inside' ? "  (al-Yasir's takhrij: quote it alone)" : '');
  }
  // Ibn Kathir's words with a takhrij inside them: quoted as his full text runs, the takhrij left out
  if (seg.takhrij?.length) {
    const view = spanFree(seg);
    for (const { from, to } of occurrences(view.text)) {
      const pieces = new Set<number>();
      for (let i = from + 1; i < to; i++) if (view.map[i]! !== view.map[i - 1]! + 1) pieces.add(i);
      if (pieces.size) show(seg, view.text.slice(from, to), "  (reads across al-Yasir's takhrij: the app highlights it around the takhrij)");
    }
  }
}
if (!found) console.log(`not found in ${segs.map((x) => x.id).join(', ')} (whole phrase, ignoring harakat). Try fewer words.`);
