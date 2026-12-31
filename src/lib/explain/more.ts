// What a verse's sections need besides their code, fetched once its first frame is drawn (Explanation.svelte sets
// `ex.more` to this): the texts the sentences cite from other verses, the surahs the sections quote, and the lists
// the verse is in (content/lists.ts), so a story's who line, the lists line and the list bar come with them. It
// comes with the sections' code (later.ts), not in the first load.
import type { Segment, VerseContent } from '../content/schema.ts';
import { loadFile, loadSurah } from '../quran/data.ts';
import { foreignCites, quotedSurahs } from './model.ts';
import { loadSegments } from './sources.ts';
import type { Explain } from './state.svelte.ts';

export async function loadMore(ex: Explain, ready: VerseContent, own: Segment[]): Promise<void> {
  await Promise.all([
    loadSegments(foreignCites(ready, new Map(own.map((x) => [x.id, x])))).then((list) => ex.addElsewhere(list)),
    Promise.allSettled(quotedSurahs(ready).map((n) => loadSurah(n))),
    loadFile<Explain['lists']>(`fihris/verse-lists/${ex.s}-${ex.a}`).then(
      (l) => (ex.lists = l),
      () => {},
    ),
  ]);
}
