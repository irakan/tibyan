// Recitation timings (content/audio/{reciter}/{surah}.json): one audio file per surah, verse ranges and
// word segments in ms (`words: [position, from, to]`). Lookups are binary searches, so a tick costs O(log n).

export type VerseTiming = { key: string; from: number; to: number; words: [number, number, number][] };
export type Timings = { url: string; verses: VerseTiming[] };
export type Reciter = { id: number; name: string; nameEn: string; style: string | null; wordTimings: boolean };

/** Index of the last item whose start is ≤ t (-1 if t is before the first). */
export function lastStartingBefore<T>(items: T[], t: number, start: (x: T) => number): number {
  let lo = 0;
  let hi = items.length - 1;
  let found = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (start(items[mid]!) <= t) {
      found = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return found;
}

/** The verse and word playing at time t (ms). The word is null between words or without word timings. */
export function positionAt(timings: Timings, t: number): { verse: number; word: string | null } | null {
  const vi = lastStartingBefore(timings.verses, t, (v) => v.from);
  const v = timings.verses[Math.max(vi, 0)];
  if (!v) return null;
  const wi = lastStartingBefore(v.words, t, (w) => w[1]);
  const w = v.words[wi];
  return { verse: Math.max(vi, 0), word: w && t < w[2] ? `${v.key}:${w[0]}` : null };
}

const STYLES: Record<string, string> = { Murattal: 'مرتّل', Mujawwad: 'مجوّد', Muallim: 'معلّم' };

/** «مرتّل» etc., or '' when the source gives no style. */
export const styleName = (style: string | null) => (style ? (STYLES[style] ?? '') : '');
