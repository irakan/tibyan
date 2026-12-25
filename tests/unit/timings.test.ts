import { describe, expect, it } from 'vitest';
import { lastStartingBefore, positionAt, type Timings } from '../../src/lib/audio/timings.ts';
import { readFileSync } from 'node:fs';
import { root } from './data.ts';

const t = JSON.parse(readFileSync(`${root}/content/audio/7/2.json`, 'utf8')) as Timings;

describe('timings', () => {
  it('finds the last start at or before t', () => {
    const xs = [0, 10, 20, 30];
    expect([-1, 0, 5, 10, 29, 30, 99].map((v) => lastStartingBefore(xs, v, (x) => x))).toEqual([-1, 0, 0, 1, 2, 3, 3]);
  });

  it('finds the verse and word being recited in the real timings of al-Baqara', () => {
    const v = t.verses[254]!; // 2:255
    const [p, from, to] = v.words[2]!;
    const mid = (from + to) / 2;
    expect(positionAt(t, mid)).toEqual({ verse: 254, word: `2:255:${p}` });
    expect(positionAt(t, v.from)!.verse).toBe(254);
  });

  it('gives no word between words', () => {
    const v = t.verses.find((x) => x.words.length > 2 && x.words[1]![1] > x.words[0]![2])!;
    expect(positionAt(t, v.words[0]![2])?.word).toBeNull();
  });
});
