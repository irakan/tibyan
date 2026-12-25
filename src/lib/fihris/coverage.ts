// The sentence that says what the index holds while only some surahs are explained, so no reader wonders why a story
// or a person is missing (D83). It names the released surahs (config.ts), which run from al-Fatiha.
import { releasedSurahs } from '../config.ts';
import { surahInfo } from '../quran/surahs.ts';

/** «تجد هنا ما في سورة الفاتحة وسورة البقرة فقط…»; empty once every surah is explained */
export function coverage(n: number = releasedSurahs): string {
  if (n >= 114) return '';
  const name = (s: number) => `سورة ${surahInfo(s).name}`;
  const which = n === 1 ? name(1) : n === 2 ? `${name(1)} و${name(2)}` : `السور من ${name(1)} إلى ${name(n)}`;
  return `تجد هنا ما في ${which} فقط، ${n === 2 ? 'لأنهما' : 'لأنها'} ما شُرح حتى الآن. وستُضاف بقية السور بعد شرحها.`;
}
