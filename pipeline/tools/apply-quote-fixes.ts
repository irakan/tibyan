// Applies pipeline/build/quote-fixes.json to content/sources as it stands (the source builds apply it whenever they
// write a surah), then moves every cite whose quote reads across a corrected spot onto the corrected words: the same
// stretch of the segment, read after the fix. Run the content check on the verses it names.
// Usage: node pipeline/tools/apply-quote-fixes.ts
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { applyQuoteFixes, loadQuoteFixes, through, type Edit, type QuoteFix } from '../lib/quote-fixes.ts';
import { locate, locateIn } from '../../src/lib/content/cites.ts';
import type { Segment } from '../../src/lib/content/schema.ts';

const fixes = loadQuoteFixes();
const used = new Set<QuoteFix>();
const changed = new Map<string, { before: Segment; after: Segment; edits: Edit[] }>();
let files = 0;
for (const s of await readdir(path.join(contentDir, 'sources'))) {
  for (const f of await readdir(path.join(contentDir, 'sources', s))) {
    const file = path.join(contentDir, 'sources', s, f);
    const d = JSON.parse(await readFile(file, 'utf8')) as { segments: Segment[] };
    let dirty = false;
    d.segments = d.segments.map((seg) => {
      const r = applyQuoteFixes(seg, fixes);
      if (!r.applied.length) return seg;
      r.applied.forEach((x) => used.add(x));
      changed.set(seg.id, { before: seg, after: r.seg, edits: r.edits });
      dirty = true;
      return r.seg;
    });
    if (dirty) {
      await writeFile(file, JSON.stringify(d) + '\n');
      files++;
    }
  }
}
console.log(`${changed.size} segments corrected in ${files} files; ${used.size} of ${fixes.length} fixes found in the texts`);

const touched = new Set<string>();
const lost: string[] = [];
type Cite = { seg: string; quote: string };
const isCite = (x: unknown): x is Cite => !!x && typeof x === 'object' && typeof (x as Cite).seg === 'string' && typeof (x as Cite).quote === 'string';
function walk(x: unknown, key: string): boolean {
  if (Array.isArray(x)) return x.map((y) => walk(y, key)).some(Boolean);
  if (!x || typeof x !== 'object') return false;
  if (isCite(x)) {
    const c = changed.get(x.seg);
    if (!c || locate(c.after, x.quote)) return false;
    const at = locateIn(c.before.text, x.quote);
    if (!at) {
      lost.push(`${key} ${x.seg} «${x.quote}»`);
      return false;
    }
    x.quote = c.after.text.slice(through(at.start, c.edits), through(at.end, c.edits));
    touched.add(key);
    return true;
  }
  return Object.values(x)
    .map((y) => walk(y, key))
    .some(Boolean);
}
for (const s of await readdir(path.join(contentDir, 'verses'))) {
  for (const f of await readdir(path.join(contentDir, 'verses', s))) {
    const file = path.join(contentDir, 'verses', s, f);
    const d = JSON.parse(await readFile(file, 'utf8')) as unknown;
    if (walk(d, `${s}:${f.replace(/\.json$/, '')}`)) await writeFile(file, JSON.stringify(d, null, 1) + '\n');
  }
}
console.log(`cites moved onto the corrected words in: ${[...touched].join(' ') || 'none'}`);
if (lost.length) console.log(`cites not found before the fix either (check by hand):\n  ${lost.join('\n  ')}`);
