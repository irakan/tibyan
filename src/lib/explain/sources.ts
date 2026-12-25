// Source segments looked up by id, wherever they live: a sentence may cite another verse's text
// («tabari:1:3» from 1:1), whose sources file is then loaded too.
import type { Segment } from '../content/schema.ts';
import { loadIntroSources, loadSources } from '../quran/data.ts';
import { segmentFile } from './model.ts';

/** The segments with these ids. One that cannot be loaded (offline, missing) is left out: its citation shows no link. */
export async function loadSegments(ids: string[]): Promise<Segment[]> {
  const files = new Map<string, Promise<Segment[]>>();
  for (const id of ids) {
    const f = segmentFile(id);
    if (!f || files.has(`${f.s}:${f.a}`)) continue;
    const job = f.a ? loadSources(f.s, f.a) : loadIntroSources(f.s);
    files.set(
      `${f.s}:${f.a}`,
      job.then(
        (x) => x?.segments ?? [],
        () => [],
      ),
    );
  }
  const wanted = new Set(ids);
  return (await Promise.all(files.values())).flat().filter((seg) => wanted.has(seg.id));
}
