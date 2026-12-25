import { describe, expect, it } from 'vitest';
import { coverage } from '../../src/lib/fihris/coverage.ts';

describe('the index says which surahs it holds', () => {
  it('names one, two, or the range of the explained surahs, in plain words', () => {
    expect(coverage(1)).toBe('تجد هنا ما في سورة الفاتحة فقط، لأنها ما شُرح حتى الآن. وستُضاف بقية السور بعد شرحها.');
    expect(coverage(2)).toBe('تجد هنا ما في سورة الفاتحة وسورة البقرة فقط، لأنهما ما شُرح حتى الآن. وستُضاف بقية السور بعد شرحها.');
    expect(coverage(3)).toBe('تجد هنا ما في السور من سورة الفاتحة إلى سورة آل عمران فقط، لأنها ما شُرح حتى الآن. وستُضاف بقية السور بعد شرحها.');
  });
  it('says nothing once every surah is explained', () => expect(coverage(114)).toBe(''));
});
