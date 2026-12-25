// The search text (stack.md §8): an imlāʾī (modern-spelling) text of every verse, because normalised
// Uthmani spelling differs from it in 9.5 % of words. Source: Tanzil «Simple Clean» 1.1, verse per line
// (s|a|text; pause marks and a basmala prefix on each verse 1 are in the file). QUL's API offers no imlāʾī field in what we fetched, so Tanzil is the source.
// The file is downloaded once into sources/tanzil (with provenance, D42) and copied verbatim to
// content/search, copyright block included: Tanzil's terms allow verbatim copies with attribution
// (credited on the method page). The app normalises it at run time (src/lib/search/search.ts).
// Usage: node pipeline/build/search.ts
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, sourcesDir } from '../lib/paths.ts';
import { verseCounts } from '../lib/quran-meta.ts';
import { recordProvenance, sha256 } from '../lib/provenance.ts';

const URL_ = 'https://tanzil.net/pub/download/index.php?quranType=simple-clean&outType=txt-2&agree=true';
const FILE = 'quran-simple-clean.txt';
const dir = path.join(sourcesDir, 'tanzil');
await mkdir(dir, { recursive: true });
const src = path.join(dir, FILE);
try {
  await access(src);
} catch {
  const res = await fetch(URL_);
  if (!res.ok) throw new Error(`${URL_}: HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  await writeFile(src, buf);
  await recordProvenance(dir, { file: FILE, url: URL_, fetchedAt: new Date().toISOString(), sha256: sha256(buf), bytes: buf.byteLength, note: 'Tanzil Quran Text (Simple Clean, v1.1), CC BY 3.0, verbatim copies only' });
}
const text = await readFile(src, 'utf8');
const lines = text.split('\n').filter((l) => /^\d+\|\d+\|/.test(l));
const counts = new Map<number, number>();
for (const l of lines) {
  const s = Number(l.split('|')[0]);
  counts.set(s, (counts.get(s) ?? 0) + 1);
}
verseCounts.forEach((n, i) => {
  if (counts.get(i + 1) !== n) throw new Error(`surah ${i + 1}: ${counts.get(i + 1)} lines, expected ${n}`);
});
await mkdir(path.join(contentDir, 'search'), { recursive: true });
await writeFile(path.join(contentDir, 'search', 'tanzil-simple-clean.txt'), text);
console.log(`search text: ${lines.length} verses`);
