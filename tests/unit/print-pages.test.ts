// Locating a book's lines on its printed pages (pipeline/lib/sources.ts): each line's page is where its words are
// found in the page-by-page copy.
import { describe, expect, it } from 'vitest';
import { PageIndex, printMarks } from '../../pipeline/lib/sources.ts';

const pages = [
  { vol: '1', page: 259, text: 'الثاني: أن لفظة ثم للترتيب الذكري بمعنى عطف جملة على جملة وترتيبها عليها في مطلق الذكر، كقول الشاعر:' },
  {
    vol: '1',
    page: 260,
    text: 'إن من ساد ثم ساد أبوه ... ثم قد ساد قبل ذلك جده قاله الشنقيطي. اهـ واختاره أكثر المفسرين. الثالث: أن المعنى فإذا أفضتم من عرفات.',
  },
];

describe('printed pages', () => {
  it('finds a line whose digital copy runs two words together', () => {
    // al-Muharrar 2:199: the digital copy sets the verse's two halves as «أبوهثم», the print «أبوه ... ثم»
    const line = 'إن من ساد ثم ساد أبوهثم قد ساد قبل ذلك جدهقاله الشنقيطي). اه واختاره أكثر المفسرين.';
    expect(PageIndex.fromPages(pages).locate(line)).toEqual({ vol: '1', page: 260 });
  });

  it('starts the next page at that line, not at the next line found', () => {
    const text = [
      'الثاني: (أن لفظة ثم للترتيب الذكري بمعنى عطف جملة على جملة وترتيبها عليها في مطلق الذكر، كقول الشاعر:',
      'إن من ساد ثم ساد أبوهثم قد ساد قبل ذلك جدهقاله الشنقيطي). اه واختاره أكثر المفسرين.',
      'الثالث: (أن المعنى فإذا أفضتم من عرفات.',
    ].join('\n');
    const second = text.indexOf('إن من ساد');
    expect(printMarks(text, PageIndex.fromPages(pages)).marks).toEqual([
      { at: 0, vol: '1', page: 259 },
      { at: second, vol: '1', page: 260 },
    ]);
  });

  it('still finds nothing for a line that is not in the pages', () => {
    expect(PageIndex.fromPages(pages).locate('وهذا سطر لا يوجد في أي صفحة من صفحات الكتاب المطبوع')).toBeNull();
  });
});
