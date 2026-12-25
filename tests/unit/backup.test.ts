import { describe, expect, it } from 'vitest';
import { makeBackup, mergedSettings, newer, parseBackup } from '../../src/lib/user/backup.ts';
import { defaults, validSettings } from '../../src/lib/settings.svelte.ts';
import type { Mark } from '../../src/lib/user/db.ts';

const mark = (key: string, updatedAt: number, deleted: 0 | 1 = 0): Mark => {
  const [s, a] = key.split(':').map(Number) as [number, number];
  return { key, s, a, updatedAt, deleted };
};

describe('backup', () => {
  it('round-trips through JSON', () => {
    const b = makeBackup([mark('2:255', 5)], [mark('1:1', 3, 1)], { s: 2, a: 255, view: 'page', at: 9 }, { ...defaults, scale: 1.5 });
    const back = parseBackup(JSON.parse(JSON.stringify(b)));
    expect(back.done).toEqual([{ key: '2:255', updatedAt: 5, deleted: 0 }]);
    expect(back.bookmarks[0]!.deleted).toBe(1);
    expect(back.position).toEqual({ s: 2, a: 255, view: 'page', at: 9 });
    expect(back.settings?.scale).toBe(1.5);
  });

  it('rejects files that are not backups', () => {
    expect(() => parseBackup({ app: 'other' })).toThrow('ليس ملف تقدّم');
    expect(() => parseBackup({ app: 'tibyan', schemaVersion: 1, exportedAt: 'x', done: 'all', bookmarks: [] })).toThrow('ليس ملف تقدّم');
  });

  it('drops bad records one by one and keeps the rest of the file', () => {
    const later = Date.now() + 10 * 86_400_000;
    const back = parseBackup({
      app: 'tibyan',
      schemaVersion: 1,
      exportedAt: 'x',
      done: [
        { key: '2:255', updatedAt: 5 },
        { key: 'bad', updatedAt: 1 },
        { key: '200:1', updatedAt: 1 }, // no surah 200
        { key: '1:8', updatedAt: 1 }, // al-Fatiha has 7 verses
        { key: '2:2', updatedAt: Infinity }, // what JSON.parse makes of 1e999
        { key: '2:3', updatedAt: later }, // a far-future clock would win every later merge
        { key: '2:4', updatedAt: -1 },
      ],
      bookmarks: [{ key: '1:1', updatedAt: 3 }, null],
      position: { s: 999, a: 1, view: 'flow', at: 9 },
      settings: { scale: 1000, speed: 100, theme: 'dark', view: 'foo', reciter: -1, follow: 'yes' },
    });
    expect(back.done).toEqual([{ key: '2:255', updatedAt: 5 }]);
    expect(back.bookmarks).toEqual([{ key: '1:1', updatedAt: 3 }]);
    expect(back.position).toBeNull();
    expect(back.settings).toEqual({ theme: 'dark' });
    expect(back.skipped).toBe(8);
  });

  it('an export of an import imports again (no Infinity turned into null)', () => {
    const first = parseBackup({
      app: 'tibyan',
      schemaVersion: 1,
      exportedAt: 'x',
      done: [
        { key: '2:2', updatedAt: Infinity },
        { key: '2:5', updatedAt: 4 },
      ],
      bookmarks: [],
      position: null,
    });
    const again = parseBackup(
      JSON.parse(
        JSON.stringify(
          makeBackup(
            first.done.map((e) => mark(e.key, e.updatedAt)),
            [],
            null,
            defaults,
          ),
        ),
      ),
    );
    expect(again.done.map((e) => e.key)).toEqual(['2:5']);
    expect(again.skipped).toBe(0);
  });

  it('merges record by record, newest wins', () => {
    const have = [mark('1:1', 10), mark('1:2', 1)];
    const incoming = [
      { key: '1:1', updatedAt: 5 },
      { key: '1:2', updatedAt: 7, deleted: 1 as const },
      { key: '1:3', updatedAt: 2 },
    ];
    expect(newer(have, incoming)).toEqual([mark('1:2', 7, 1), mark('1:3', 2)]);
  });

  it('keeps current settings that the file does not set', () => {
    expect(mergedSettings({ ...defaults, reciter: 3 }, { theme: 'dark' })).toEqual({ ...defaults, reciter: 3, theme: 'dark' });
  });

  it('applies only valid settings, from storage or a file', () => {
    expect(validSettings({ scale: 0, speed: 2, view: 'page', follow: false, extra: 1 })).toEqual({ view: 'page', follow: false });
    // a file from before the Quran had its own size: the one size applies to both
    expect(validSettings({ scale: 1.5, speed: 1.25, reciter: 7 })).toEqual({ scale: 1.5, quranScale: 1.5, speed: 1.25, reciter: 7 });
    expect(validSettings({ scale: 1.5, quranScale: 2, tajweed: true })).toEqual({ scale: 1.5, quranScale: 2, tajweed: true });
    expect(validSettings('nonsense')).toEqual({});
  });
});
