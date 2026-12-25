// Test helpers that read the real data, so no Quran text is ever typed in a test (spec, core rule 1).
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { PageLayout, Surah } from '../../src/lib/quran/types.ts';
import type { VerseSources } from '../../src/lib/content/schema.ts';

export const root = path.resolve(import.meta.dirname, '..', '..');
const json = <T>(rel: string): T => JSON.parse(readFileSync(path.join(root, rel), 'utf8')) as T;

export const surah = (s: number) => json<Surah>(`content/quran/surah-${s}.json`);
export const page = (p: number) => json<PageLayout>(`content/quran/page-${p}.json`);
export const sources = (s: number, a: number) => json<VerseSources>(`content/sources/${s}/${a}.json`);
export const searchText = () => readFileSync(path.join(root, 'content/search/tanzil-simple-clean.txt'), 'utf8');
