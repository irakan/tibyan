// Validate an al-Yasir selection file: every span's anchors must be found in the full Ibn Kathir entry.
// Usage: node pipeline/tools/yasir-validate.ts <selection.json> [...]
// Selection format: { "pages": "12-14", "items": [ { "verse": "2:3" | "intro:2", "entry": "2:3", "start": "…", "end": "…" } ] }
import { readFile } from 'node:fs/promises';
import { tafsirApp } from '../lib/sources.ts';
import { looseIndex, findSpan } from '../lib/anchors.ts';

let bad = 0;
for (const file of process.argv.slice(2)) {
  const sel = JSON.parse(await readFile(file, 'utf8')) as { items: { verse: string; entry: string; start: string; end: string }[] };
  const cache = new Map<string, { text: string; idx: ReturnType<typeof looseIndex> } | null>();
  for (const [i, it] of sel.items.entries()) {
    if (!cache.has(it.entry)) {
      const [s, a] = it.entry.split(':').map(Number) as [number, number];
      const e = await tafsirApp('ibn-katheer', s, a);
      cache.set(it.entry, e ? { text: e.text, idx: looseIndex(e.text) } : null);
    }
    const c = cache.get(it.entry);
    if (!c) {
      console.log(`${file} item ${i}: no Ibn Kathir entry ${it.entry}`);
      bad++;
      continue;
    }
    const r = findSpan(c.text, c.idx, it.start, it.end);
    if ('error' in r) {
      console.log(`${file} item ${i} (${it.verse} in ${it.entry}): ${r.error}`);
      bad++;
    } else if (r.text.length > 6000) {
      console.log(`${file} item ${i}: span suspiciously long (${r.text.length} chars) — split it`);
      bad++;
    }
  }
}
console.log(bad ? `${bad} problem(s)` : 'all spans found');
process.exit(bad ? 1 : 0);
