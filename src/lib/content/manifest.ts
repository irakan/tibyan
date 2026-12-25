// The content-hash manifest. The build writes it (vite.content.ts); the service worker reads it when a new version
// activates, to drop the stored copies of files that changed and keep the rest (no re-download of what did not).
// Files are grouped by folder (/content/sources/2/…: «sources/2»); /content/manifest.json maps each group to a
// hash of its file list, and /content/manifest/{group}.json lists each file's hash, fetched only for groups that
// changed and have copies on the device.

export const MANIFEST = '/content/manifest.json';
/** The response header that carries a stored copy's hash. */
export const HASH_HEADER = 'x-tibyan-hash';

export type Groups = Record<string, string>;
export type Files = Record<string, string>;

/** The group of a URL path, or null for files outside the manifest. */
export function groupOf(path: string): string | null {
  if (path.startsWith('/content/manifest')) return null;
  const m = /^\/content\/([^/]+)\/(?:([^/]+)\/)?[^/]+$/.exec(path);
  if (m) return m[2] ? `${m[1]}/${m[2]}` : m[1]!;
  if (/^\/fonts\/qcf\/[^/]+$/.test(path)) return 'fonts/qcf';
  return null;
}

export const groupUrl = (group: string) => `/content/manifest/${group.replaceAll('/', '-')}.json`;

/** A file's hash: SHA-1, base64url, 12 characters (the same in the build and in the service worker). */
export async function hashOf(data: BufferSource): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-1', data));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .slice(0, 12);
}

/** The manifest of a set of files (URL path → bytes): the group hashes, and each group's file list. */
export async function buildManifest(files: Map<string, BufferSource>): Promise<{ groups: Groups; lists: Map<string, Files> }> {
  const lists = new Map<string, Files>();
  for (const [path, data] of [...files].toSorted(([x], [y]) => (x < y ? -1 : 1))) {
    const g = groupOf(path);
    if (!g) continue;
    const list = lists.get(g) ?? {};
    list[path] = await hashOf(data);
    lists.set(g, list);
  }
  const groups: Groups = {};
  for (const [g, list] of lists) groups[g] = await hashOf(new TextEncoder().encode(JSON.stringify(list)));
  return { groups, lists };
}

/** The stored copies to drop: those whose hash differs from the file list's, or that are no longer listed. */
export function changed(stored: { path: string; hash: string | null }[], list: Files): string[] {
  return stored.filter((x) => !x.hash || list[x.path] !== x.hash).map((x) => x.path);
}
