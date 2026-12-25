// Build content/hardwords/{s}.json: verbatim glosses from the غريب books, mapped to verse word positions (D15).
// Books: «السراج» (Quranpedia meanings dump, book 491) and «الميسر في غريب القرآن» (tafsir.app).
// Usage: node pipeline/build/hardwords.ts 1 2
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { gunzipSync } from 'node:zlib';
import path from 'node:path';
import { sourcesDir, contentDir } from '../lib/paths.ts';
import { tafsirApp } from '../lib/sources.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import type { HardWord } from '../../src/lib/content/schema.ts';

type Q = { verses: { key: string; words: { p: number; t: string; end?: true }[] }[] };

/** consonant skeleton: survives Uthmani vs standard spelling differences */
const skel = (s: string) => normaliseLoose(s).replace(/[اويىء]/g, '').replace(/\s+/g, ' ').trim();

/** a verse word may carry an attached particle (و، ف، ب، ل، ك) before the glossed form */
const PREFIX = /^(?:[وف]?[بلك]?|[وف]?ال|[وف]?[بلك]ال)/;
const sameWord = (w: string, t: string) => w === t || w.replace(PREFIX, '') === t || t.replace(PREFIX, '') === w;

/**
 * The word positions of a glossed phrase in the verse. Tries, in order: the same letters (allowing an attached
 * particle); the same consonant skeleton; then a skeleton that ends the other, for Uthmani spelling, and only
 * when both skeletons keep at least two letters, so a short word («ولي» → «ل») never lands on «ولا» or «لا».
 */
function locate(words: { p: number; t: string }[], phrase: string): [number, number] | null {
  // the gloss books print a dagger alif after a space and a word joiner («وَ ٰ⁠سِعٌ»): one word, not two
  phrase = phrase.replace(/\u2060/g, '').replace(/\s+(?=\u0670)/g, '');
  const loose = (s: string) => normaliseLoose(s).split(' ').filter(Boolean);
  const tl = loose(phrase);
  const ts = skel(phrase).split(' ').filter(Boolean);
  if (!tl.length) return null;
  const wl = words.map((w) => normaliseLoose(w.t));
  const ws = words.map((w) => skel(w.t));
  const tests: ((i: number, j: number) => boolean)[] = [
    (i, j) => sameWord(wl[i + j]!, tl[j]!),
    (i, j) => ts.length === tl.length && ws[i + j] === ts[j],
    (i, j) => {
      const w = ws[i + j]!;
      const t = ts[j]!;
      if (ts.length !== tl.length || Math.min(w.length, t.length) < 2) return false;
      return (w.endsWith(t) && w.length - t.length <= 2) || (t.endsWith(w) && t.length - w.length <= 2);
    },
  ];
  for (const test of tests)
    for (let i = 0; i + tl.length <= words.length; i++) {
      let ok = true;
      for (let j = 0; j < tl.length && ok; j++) ok = test(i, j);
      if (ok) return [words[i]!.p, words[i + tl.length - 1]!.p];
    }
  return null;
}

const surahs = process.argv.slice(2).map(Number);
const meanings = JSON.parse(gunzipSync(await readFile(path.join(sourcesDir, 'quranpedia', 'meanings.json.gz'))).toString('utf8')) as {
  data: { surah: number; ayah: number; meanings: { book_info: { id: number }; words: { text: string; meaning: string }[] }[] }[];
};
await mkdir(path.join(contentDir, 'hardwords'), { recursive: true });

for (const s of surahs) {
  const q = JSON.parse(await readFile(path.join(contentDir, 'quran', `surah-${s}.json`), 'utf8')) as Q;
  const out: Record<string, HardWord[]> = {};
  let total = 0;
  let unmatched = 0;
  for (let a = 1; a <= verseCounts[s - 1]!; a++) {
    const key = `${s}:${a}`;
    const words = q.verses.find((v) => v.key === key)!.words.filter((w) => !w.end);
    const list: HardWord[] = [];
    const add = (book: string, text: string, gloss: string) => {
      const at = locate(words, text);
      total++;
      if (!at) {
        unmatched++;
        return;
      }
      list.push({ words: at, text, gloss: gloss.trim(), book });
    };
    for (const m of meanings.data.find((x) => x.surah === s && x.ayah === a)?.meanings ?? []) {
      if (m.book_info.id !== 491) continue;
      for (const w of m.words) add('siraj', w.text, w.meaning);
    }
    const e = await tafsirApp('almuyassar-ghareeb', s, a);
    if (e && e.start === a) {
      const lines = e.text.split('\n').filter((l) => /^﴿[^﴾]+﴾\s*:/.test(l));
      lines.forEach((line, i) => {
        const m = line.match(/^﴿([^﴾]+)﴾\s*:\s*(.+)$/);
        if (!m) return;
        // the dump cuts some entries short: a last gloss with no closing stop may have lost its words, and its
        // headword (2:174 «وَلَا يُكَلِّمُهُمُ» carries «ولا يُطَهِّرُهم», which belongs to «وَلَا يُزَكِّيهِمۡ»)
        if (i === lines.length - 1 && !/[.!؟?»)\]]\s*$/.test(m[2]!)) {
          console.warn(`${key}: muyassar-gharib gloss cut short, left out: ${line}`);
          return;
        }
        add('muyassar-gharib', m[1]!, m[2]!);
      });
    }
    if (list.length) out[key] = list.sort((x, y) => x.words[0] - y.words[0]);
  }
  await writeFile(path.join(contentDir, 'hardwords', `${s}.json`), JSON.stringify(out) + '\n');
  console.log(`surah ${s}: ${total - unmatched}/${total} glosses mapped to words (${unmatched} unmatched)`);
}
