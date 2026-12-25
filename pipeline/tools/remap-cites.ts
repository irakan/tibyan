// After a sources rebuild, re-point cites whose segment changed under them:
//  1. the cited id is gone (a grouped segment now carries its first verse's id) → the segment of the
//     same book that now covers the cited verse;
//  2. the quote is no longer in the cited segment (a passage moved to the neighbouring verse, e.g.
//     al-Tabari's tail on the next verse's opening) → the same book's segment, in this verse's file or
//     a neighbour's (±2 verses), that holds the quote verbatim.
// Only the id changes, never the text; the gate then confirms every quote.
// Usage: node pipeline/tools/remap-cites.ts [surah …]   (default 1 2)
import { readFile, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { contentDir } from '../lib/paths.ts';
import { locate } from '../../src/lib/content/cites.ts';

type Seg = { id: string; book: string; covers: string[]; text: string; takhrij?: { start: number; end: number }[] };
const surahs = process.argv.slice(2).length ? process.argv.slice(2) : ['1', '2'];
const cache = new Map<string, Seg[]>();
async function segsOf(s: string, a: string | number): Promise<Seg[]> {
  const k = `${s}:${a}`;
  if (!cache.has(k)) {
    try {
      cache.set(k, (JSON.parse(await readFile(path.join(contentDir, 'sources', s, `${a}.json`), 'utf8')) as { segments: Seg[] }).segments);
    } catch {
      cache.set(k, []);
    }
  }
  return cache.get(k)!;
}
/** The quote is in the segment, by the app's matcher: a quote reading across al-Yasir's takhrij stays where it is. */
const has = (seg: Seg, quote: string) => locate(seg, quote) !== null;

let changed = 0;
for (const s of surahs) {
  const dir = path.join(contentDir, 'verses', s);
  let files: string[] = [];
  try {
    files = (await readdir(dir)).filter((f) => f.endsWith('.json'));
  } catch {
    continue;
  }
  for (const f of files) {
    const a = f.replace('.json', '');
    const file = path.join(dir, f);
    const raw = await readFile(file, 'utf8');
    const doc = JSON.parse(raw);
    const near: Seg[] = [];
    for (let d = -2; d <= 2; d++) if (Number(a) + d >= 1) near.push(...(await segsOf(s, Number(a) + d)));
    const byId = new Map(near.map((x) => [x.id, x]));
    let n = 0;
    const visit = async (o: unknown): Promise<void> => {
      if (Array.isArray(o)) for (const x of o) await visit(x);
      else if (o && typeof o === 'object') {
        const c = o as { seg?: unknown; quote?: unknown };
        if (typeof c.seg === 'string' && typeof c.quote === 'string') {
          const quote = c.quote;
          const m = /^([a-z-]+):(\d+):(\d+|intro)$/.exec(c.seg);
          if (m && m[3] !== 'intro') {
            const [, book, ss, aa] = m;
            const own = byId.get(c.seg) ?? (await segsOf(ss!, aa!)).find((x) => x.id === c.seg);
            if (!own || !has(own, quote)) {
              // the same id prefix, not just the same book: a book quoted by parts (Ibn 'Uthaymin's «الفوائد»
              // and «التفسير») keeps a cite in the part it was made from
              const same = (x: Seg) => x.id.slice(0, x.id.indexOf(':')) === book;
              const covering = (await segsOf(ss!, aa!)).find((x) => same(x) && x.covers.includes(`${ss}:${aa}`));
              const target = (covering && has(covering, quote) && covering) || near.find((x) => same(x) && x.id !== c.seg && has(x, quote));
              if (target && target.id !== c.seg) {
                c.seg = target.id;
                n++;
              }
            }
          }
        }
        for (const v of Object.values(o)) await visit(v);
      }
    };
    await visit(doc);
    if (n) {
      const indent = raw.startsWith('{\n  "') ? 2 : 1;
      await writeFile(file, JSON.stringify(doc, null, indent) + '\n');
      changed += n;
      console.log(`${s}:${a}: ${n} cites re-pointed`);
    }
  }
}
console.log(`${changed} cites re-pointed`);
