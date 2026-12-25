// Everything the explanation of one verse needs, fetched together, so the page renders once and never shifts.
import { loadContent, loadHardWords, loadSources, loadSurah, OfflineError } from '../quran/data.ts';
import { Explain } from './state.svelte.ts';
import { quotedSurahs } from './model.ts';

export type Loaded = { ok: true; explain: Explain } | { ok: false; offline: boolean };

export async function loadExplanation(s: number, a: number): Promise<Loaded> {
  try {
    const [content, sources, hard] = await Promise.all([loadContent(s, a), loadSources(s, a), loadHardWords(s), loadSurah(s)]);
    if (content) await Promise.all(quotedSurahs(content).map((n) => loadSurah(n)));
    // Verse files carry their hard words (finalize.ts copies them); verses without a file read the surah's list.
    const hardWords = content?.hardWords.length ? content.hardWords : (hard[`${s}:${a}`] ?? []);
    return { ok: true, explain: new Explain(s, a, content, sources?.segments ?? [], hardWords) };
  } catch (e) {
    if (e instanceof OfflineError) return { ok: false, offline: true };
    throw e;
  }
}
