// The content-hash manifest: how files are grouped, hashed (as the service worker hashes them), and which stored
// copies a new version drops.
import { describe, expect, it } from 'vitest';
import { buildManifest, changed, groupOf, groupUrl, hashOf } from '../../src/lib/content/manifest.ts';

const bytes = (s: string) => new TextEncoder().encode(s);

describe('content manifest', () => {
  it('groups files by folder, and leaves itself and the app out', () => {
    expect(groupOf('/content/quran/surah-2.json')).toBe('quran');
    expect(groupOf('/content/sources/2/255.json')).toBe('sources/2');
    expect(groupOf('/content/fihris/tag/ruling.json')).toBe('fihris/tag');
    expect(groupOf('/fonts/qcf/p604.woff2')).toBe('fonts/qcf');
    expect(groupOf('/content/manifest.json')).toBeNull();
    expect(groupOf('/content/manifest/quran.json')).toBeNull();
    expect(groupOf('/_app/immutable/x.js')).toBeNull();
    expect(groupUrl('sources/2')).toBe('/content/manifest/sources-2.json');
  });

  it('hashes contents: same bytes, same hash; a change in one file changes its group only', async () => {
    expect(await hashOf(bytes('a'))).toBe(await hashOf(bytes('a')));
    expect(await hashOf(bytes('a'))).not.toBe(await hashOf(bytes('b')));
    const one = await buildManifest(
      new Map([
        ['/content/quran/surah-1.json', bytes('1')],
        ['/content/verses/2/1.json', bytes('x')],
      ]),
    );
    const two = await buildManifest(
      new Map([
        ['/content/quran/surah-1.json', bytes('1')],
        ['/content/verses/2/1.json', bytes('y')],
      ]),
    );
    expect(two.groups['quran']).toBe(one.groups['quran']);
    expect(two.groups['verses/2']).not.toBe(one.groups['verses/2']);
    expect(Object.keys(two.lists.get('verses/2')!)).toEqual(['/content/verses/2/1.json']);
  });

  it('drops the copies that changed or are gone, and keeps the rest', async () => {
    const { lists } = await buildManifest(
      new Map([
        ['/content/verses/2/1.json', bytes('new')],
        ['/content/verses/2/2.json', bytes('same')],
      ]),
    );
    const list = lists.get('verses/2')!;
    const stored = [
      { path: '/content/verses/2/1.json', hash: await hashOf(bytes('old')) },
      { path: '/content/verses/2/2.json', hash: await hashOf(bytes('same')) },
      { path: '/content/verses/2/3.json', hash: await hashOf(bytes('withdrawn')) },
      { path: '/content/verses/2/4.json', hash: null }, // stored by an older worker, without a hash
    ];
    expect(changed(stored, list)).toEqual(['/content/verses/2/1.json', '/content/verses/2/3.json', '/content/verses/2/4.json']);
  });
});
