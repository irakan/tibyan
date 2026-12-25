// Arabic lists of names: «و» before every item after the first (the coordinator's review of phase 2).
import { describe, expect, it } from 'vitest';
import { andList, andSep, andSplit } from '../../src/lib/text/lists.ts';

describe('andList', () => {
  it('leaves one name as it is', () => {
    expect(andList(['ابن عباس'])).toBe('ابن عباس');
    expect(andList([])).toBe('');
  });
  it('joins two with «و» and no comma', () => {
    expect(andList(['الحسن', 'ابن إسحاق'])).toBe('الحسن وابن إسحاق');
  });
  it('puts «، و» before every name after the first in a holder line', () => {
    expect(andList(['ابن عباس', 'قتادة', 'أبو الجلد', 'سعيد بن المسيب', 'مجاهد', 'الشعبي'])).toBe(
      'ابن عباس، وقتادة، وأبو الجلد، وسعيد بن المسيب، ومجاهد، والشعبي',
    );
  });
  it('runs on with «و» alone inside a sentence', () => {
    expect(andList(['ابن عباس', 'مجاهد', 'الشعبي'], false)).toBe('ابن عباس ومجاهد والشعبي');
  });
  it('gives the separator for item i of n, for lists drawn item by item', () => {
    expect([0, 1, 2].map((i) => andSep(i, 3))).toEqual(['', '، و', '، و']);
    expect([0, 1].map((i) => andSep(i, 2))).toEqual(['', ' و']);
  });
  it('cuts the separator where a line may break, so the «و» stays with a button after it', () => {
    expect([0, 1, 2].map((i) => andSplit(i, 3))).toEqual([
      ['', ''],
      ['، ', 'و'],
      ['، ', 'و'],
    ]);
    expect(andSplit(1, 2)).toEqual([' ', 'و']);
    expect(andSplit(1, 3, false)).toEqual([' ', 'و']);
  });
});
