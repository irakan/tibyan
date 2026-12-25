import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { excludedAt } from '../../pipeline/check/rules.ts';

// Ibn Kathir 2:30 (al-Yasir): three «وقيل» answers closed by «ذكرها فخر الدين مع غيرها من الأجوبة».
const seg = JSON.parse(readFileSync(new URL('../../content/sources/2/30.json', import.meta.url), 'utf8')).segments.find(
  (s: { id: string }) => s.id === 'ibn-kathir:2:30',
).text as string;
const at = (q: string) => excludedAt(seg, q, '', 'ibn-kathir');

describe('a closing attribution after a run of «وقيل» answers', () => {
  it('owns the first answer, not only the nearest', () => {
    expect(at('أَنَّ لِي حِكْمَةً مُفَصَّلَةً فِي خَلْقِ هَؤُلَاءِ')).toMatch(/فخر الدين/);
  });
  it('owns the middle answer', () => {
    expect(at('مِنْ وُجُودِ إِبْلِيسَ بَيْنَكُمْ')).toMatch(/فخر الدين/);
  });
  it('leaves Ibn Kathir\u2019s own sentence before the run alone', () => {
    expect(at('فَقَوْلُهُمْ: أَتَيْنَاهُمْ وَهُمْ يُصَلُّونَ وَتَرَكْنَاهُمْ وَهُمْ يُصَلُّونَ')).toBeNull();
  });
});
