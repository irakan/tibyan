// Check the built ibn-kathir segments against facts read off al-Yasir's pages (pipeline/tests/yasir-gold.json).
// A "keep" phrase must sit inside one kept part (not across «…»); a "drop" phrase must be absent.
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { repoRoot } from '../lib/paths.ts';
import { normaliseLoose } from '../../src/lib/text/normalise.ts';
import { spanFree, type Spanned } from '../../src/lib/content/takhrij-text.ts';

const gold = JSON.parse(await readFile(path.join(repoRoot, 'pipeline/tests/yasir-gold.json'), 'utf8')) as {
  cases: { seg: string; page: number; keep: string[]; drop: string[] }[];
};
let ok = 0;
let bad = 0;
for (const c of gold.cases) {
  const [s, a] = c.seg.split('/');
  const file = path.join(repoRoot, 'content/sources', s!, `${a}.json`);
  const data = JSON.parse(await readFile(file, 'utf8')) as { segments: (Spanned & { book: string })[] };
  const seg = data.segments.find((x) => x.book === 'ibn-kathir');
  // Ibn Kathir's words: al-Yasir's takhrij «[…]» left out, as the phrases were read off his text
  const parts = (seg ? spanFree(seg).text : '').split('\n…\n').map((p) => normaliseLoose(p));
  for (const k of c.keep) {
    const hit = parts.some((p) => p.includes(normaliseLoose(k)));
    if (hit) ok++;
    else bad++;
    if (!hit) console.log(`MISS  ${c.seg} p.${c.page}: keep «${k}»`);
  }
  for (const d of c.drop) {
    const hit = parts.some((p) => p.includes(normaliseLoose(d)));
    if (hit) bad++;
    else ok++;
    if (hit) console.log(`FALSE ${c.seg} p.${c.page}: drop «${d}»`);
  }
}
console.log(`gold: ${ok} ok, ${bad} wrong`);
process.exitCode = bad ? 1 : 0;
