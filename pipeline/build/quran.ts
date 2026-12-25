// Build the Quran data used by the app from QUL (mushaf 19 = QCF V4, 1441H layout).
// Output: content/quran/surah-{n}.json (verses → words) and content/quran/page-{p}.json (lines → word refs).
// The Quran text is only ever read from source data here (D37); nothing is typed by hand.
// It builds all 114 surahs at once (a page shared by two surahs needs both), checks the source files as it reads them
// (pipeline/lib/qul.ts) and the whole output before it writes a file (src/lib/quran/schema.ts). Then run meta.ts.
// Usage: node pipeline/build/quran.ts
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { sourcesDir, contentDir } from '../lib/paths.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { surahFromQul } from '../lib/qul.ts';
import { checkQuran, pageLayouts, SURAHS } from '../../src/lib/quran/schema.ts';
import type { Surah } from '../../src/lib/quran/types.ts';

if (process.argv.length > 2) throw new Error('quran.ts takes no arguments: it builds every surah, since a page shared by two surahs needs both');

const dir = path.join(sourcesDir, 'qul', 'm19');
const files = await readdir(dir);
const surahs: Surah[] = [];
for (let s = 1; s <= SURAHS; s++) {
  const chunks = new Map<number, unknown>();
  for (const f of files) {
    const m = /^ch(\d+)-p(\d+)\.json$/.exec(f);
    if (!m || Number(m[1]) !== s) continue;
    const text = await readFile(path.join(dir, f), 'utf8');
    try {
      chunks.set(Number(m[2]), JSON.parse(text));
    } catch (e) {
      throw new Error(`${f}: not valid JSON (${(e as Error).message})`, { cause: e });
    }
  }
  surahs.push({ s, verses: surahFromQul(s, chunks, verseCounts[s - 1]!) });
}
const pages = pageLayouts(surahs);

const out = new Map<string, unknown>([...surahs.map((x) => [`quran/surah-${x.s}.json`, x] as const), ...pages.map((p) => [`quran/page-${p.page}.json`, p] as const)]);
const problems = checkQuran((rel) => out.get(rel), { meta: false });
if (problems.length) throw new Error(`the Quran data is not sound; nothing written:\n${problems.slice(0, 30).join('\n')}`);

await mkdir(path.join(contentDir, 'quran'), { recursive: true });
await Promise.all([...out].map(([rel, data]) => writeFile(path.join(contentDir, rel), JSON.stringify(data) + '\n')));
console.log(`surahs: ${surahs.length}, verses: ${surahs.reduce((n, x) => n + x.verses.length, 0)}, tokens: ${surahs.reduce((n, x) => n + x.verses.reduce((m, v) => m + v.words.length, 0), 0)}, pages: ${pages.length}`);
