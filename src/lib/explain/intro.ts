// A surah's introduction (Intro.svelte), in the shape the explanation's parts draw. Pure functions, unit-tested
// (tests/unit/explain.test.ts).
import type { SurahIntro, VerseContent } from '../content/schema.ts';

/** A surah introduction in the shape of a verse's content: its points render and cite the same way. */
export function introContent(intro: SurahIntro): VerseContent {
  return {
    key: `${intro.surah}:0`,
    status: intro.status,
    summary: [],
    points: intro.points,
    lessons: [],
    eloquence: [],
    connections: { verses: [] },
    terms: [],
    hardWords: [],
    meta: intro.meta,
  };
}
