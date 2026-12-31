// The gate's early warning for a name the cards do not list (named.ts, cards.ts named-unlisted; D92): real verses from
// content/quran.
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { namedIn } from './named.ts';
import { quranData } from '../../vite.content.ts';

const quran = quranData(path.join(import.meta.dirname, '../../content'));

describe('namedIn', () => {
  it('finds a name in the verse’s own words, after a clitic, «لل» or a call’s «يا», with every word of a longer name', () => {
    expect(namedIn(quran.verse('2:51'), ['موسى'])).toEqual([3, 3]); // «مُوسَىٰٓ», the mushaf’s long «ى»
    expect(namedIn(quran.verse('2:124'), ['إبراهيم'])).not.toBeNull(); // «إِبۡرَٰهِـۧمَ», the small yeh
    expect(namedIn(quran.verse('2:34'), ['الملائكة'])).toEqual([3, 3]); // «لِلۡمَلَـٰٓئِكَةِ»
    expect(namedIn(quran.verse('2:33'), ['آدم'])).toEqual([2, 2]); // «يَٰٓـَٔادَمُ»
    expect(namedIn(quran.verse('2:40'), ['بني إسرائيل'])).toEqual([1, 2]); // «يَٰبَنِيٓ إِسۡرَٰٓءِيلَ»
  });
  it('leaves a person’s name that is a people’s («بني إسرائيل» is not يعقوب), and a name the verse does not hold', () => {
    expect(namedIn(quran.verse('2:40'), ['إسرائيل'])).toBeNull();
    expect(namedIn(quran.verse('2:2'), ['موسى', 'بابل'])).toBeNull();
  });
});
