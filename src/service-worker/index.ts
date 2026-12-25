// The service worker (hand-written, stack.md §6):
// - precache: the app shell (built JS/CSS, the prerendered pages, the reader shell) and the UI font; the Quran
//   fonts too, unless the device is short of space (then they are fetched on use);
// - runtime: Quran data and page fonts cache-first; explanations, sources, timings and the search text
//   stale-while-revalidate. Only a real copy is kept: status 200, the expected type, JSON that parses; a host's
//   HTML page where a data file was asked for (an SPA fallback, a sign-in page) is never stored as data, and a
//   file the server no longer has (404) is dropped;
// - a new version drops the stored copies of files that changed since they were stored (content/manifest.ts),
//   so corrections reach installed apps, and keeps the rest;
// - navigations: network first (3 s at most when a cached copy exists, for flaky connections), falling back to
//   the cached page or the reader shell, so any reader URL opens offline. A redirect or refusal from the site's
//   sign-in (Cloudflare Access, when the session expires) goes to the browser, which then shows the sign-in page.
/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
import { version } from '$app/env';
import { assets, immutable, prerendered } from '$app/manifest';
import { changed, groupOf, groupUrl, HASH_HEADER, hashOf, MANIFEST, type Files, type Groups } from '../lib/content/manifest.ts';

const sw = self as unknown as ServiceWorkerGlobalScope;
const SHELL = `shell-${version}`;
const DATA = 'data-v2';
const CONTENT = 'content-v2';
const FONTS = 'fonts-v2';
/** what the device holds of the manifest: group → hash, as of the last check */
const META = 'meta-v1';
const KEEP = new Set([SHELL, DATA, CONTENT, FONTS, META]);
const LIE_FI_MS = 3000;

/**
 * The empty shell that renders any reader URL in the browser (ssr = false): 200.html, asked for without its
 * extension, as the hosts serve it (Cloudflare answers /200.html with a redirect to /200, and a stored redirected
 * response cannot answer a navigation).
 */
const READER_SHELL = '/200';
const abs = (p: string) => `/${p.replace(/^\//, '')}`;
/** the hosts' files: their configuration (_headers) and the body of their 404s */
const hostFile = (f: string) => f.startsWith('/_') || f === '/404.html';
const precache = [
  ...immutable.map((f) => abs(f.path)),
  // not the shared link's picture (og.png): only the apps that show a link fetch it
  ...assets.map((f) => abs(f.path)).filter((f) => !f.startsWith('/fonts/qcf/') && !f.startsWith('/icons/maskable') && f !== '/og.png' && !hostFile(f)),
  ...prerendered.map((f) => abs(f.path)),
  READER_SHELL,
];
/** large and not needed to start: stored if there is room, fetched on use otherwise. The interface face is needed
 *  to start; so is Naskh, the scholars' face, which every explanation shows. */
const optional = precache.filter((p) => p.startsWith('/fonts/') && p !== '/fonts/sans.woff2' && p !== '/fonts/naskh.woff2');

sw.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL);
      // if this fails (no space), the install fails and the browser tries again at the next visit; open pages
      // are told why, and the settings screen says that offline use is not set up (routes/settings)
      try {
        await cache.addAll(precache.filter((p) => !optional.includes(p)));
      } catch (e) {
        const full = e instanceof DOMException && e.name === 'QuotaExceededError';
        // (a Client's postMessage has no target origin: the lint rule is about window.postMessage)
        // oxlint-disable-next-line require-post-message-target-origin
        for (const c of await sw.clients.matchAll({ includeUncontrolled: true, type: 'window' })) c.postMessage({ type: 'install-failed', full });
        throw e;
      }
      await Promise.allSettled(optional.map((p) => cache.add(p)));
      await sw.skipWaiting();
    })(),
  );
});

let refreshing: Promise<void> | null = null;

sw.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !KEEP.has(k)).map((k) => caches.delete(k))))
      .then(() => sw.clients.claim()),
  );
  // after activation, not during it: fetches wait for activation, and this needs the network
  refreshing = forgetChanged().catch(() => {});
});

const json = (data: unknown) => new Response(JSON.stringify(data), { headers: { 'content-type': 'application/json' } });

/** Drops the stored copies of files that changed since they were stored (content/manifest.ts). */
async function forgetChanged(): Promise<void> {
  const res = await fetch(MANIFEST, { cache: 'no-store' });
  if (!res.ok || !res.headers.get('content-type')?.includes('json')) return;
  const groups = ((await res.json()) as { groups: Groups }).groups;
  const meta = await caches.open(META);
  const seen = ((await (await meta.match(MANIFEST))?.json()) ?? {}) as Groups;
  const held = new Map<string, { cache: Cache; req: Request }[]>();
  const stores = await Promise.all([DATA, CONTENT, FONTS].map(async (name) => ({ cache: await caches.open(name), keys: [] as readonly Request[] })));
  await Promise.all(stores.map(async (x) => (x.keys = await x.cache.keys())));
  for (const { cache, keys } of stores) {
    for (const req of keys) {
      const g = groupOf(new URL(req.url).pathname);
      if (g) held.set(g, [...(held.get(g) ?? []), { cache, req }]);
    }
  }
  const now: Groups = {};
  for (const g of Object.keys(groups)) if (!held.has(g) || groups[g] === seen[g]) now[g] = groups[g]!;
  await Promise.all(
    [...held].map(async ([g, copies]) => {
      if (now[g]) return;
      let list: Files = {};
      if (groups[g]) {
        const r = await fetch(groupUrl(g), { cache: 'no-store' }).catch(() => null);
        if (!r?.ok) return; // checked again at the next version
        list = (await r.json()) as Files;
      }
      const stored = await Promise.all(
        copies.map(async (c) => ({ ...c, path: new URL(c.req.url).pathname, hash: (await c.cache.match(c.req))?.headers.get(HASH_HEADER) ?? null })),
      );
      const drop = new Set(changed(stored, list));
      await Promise.all(stored.filter((x) => drop.has(x.path)).map((x) => x.cache.delete(x.req)));
      if (groups[g]) now[g] = groups[g];
    }),
  );
  await meta.put(MANIFEST, json(now));
}

/** Whether a response is a real copy of the file at `path`, worth keeping. */
async function genuine(res: Response, path: string): Promise<ArrayBuffer | null> {
  if (res.status !== 200 || res.redirected) return null;
  const type = res.headers.get('content-type') ?? '';
  const ok = path.endsWith('.json')
    ? type.includes('json')
    : path.endsWith('.txt')
      ? type.startsWith('text/plain')
      : path.endsWith('.woff2')
        ? !type.includes('html')
        : true;
  if (!ok) return null;
  const body = await res.clone().arrayBuffer();
  if (path.endsWith('.json')) {
    try {
      JSON.parse(new TextDecoder().decode(body));
    } catch {
      return null;
    }
  }
  return body;
}

/** Stores a copy with its hash (for forgetChanged); returns whether it was kept. */
async function keep(cache: Cache, req: Request, res: Response): Promise<boolean> {
  const body = await genuine(res, new URL(req.url).pathname);
  if (!body) return false;
  const headers = new Headers(res.headers);
  headers.set(HASH_HEADER, await hashOf(body));
  await cache.put(req, new Response(body, { status: 200, headers }));
  return true;
}

/** Waits a little for the version check, so a changed file is not served from an old copy right after an update. */
const settled = () => (refreshing ? Promise.race([refreshing, new Promise((r) => setTimeout(r, 1500))]) : null);

async function cacheFirst(req: Request, name: string, event: FetchEvent): Promise<Response> {
  if (name !== SHELL) await settled();
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  event.waitUntil(keep(cache, req, res.clone()));
  return res;
}

async function staleWhileRevalidate(req: Request, name: string, event: FetchEvent): Promise<Response> {
  await settled();
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  const fresh = fetch(req).then(
    async (res) => {
      // a file the server no longer has, or answers with something else (an HTML page): drop the old copy
      if (!(await keep(cache, req, res.clone())) && (res.status === 404 || res.status === 200)) await cache.delete(req);
      return res;
    },
    () => null,
  );
  if (hit) {
    event.waitUntil(fresh);
    return hit;
  }
  return (await fresh) ?? Response.error();
}

async function cachedPage(url: URL): Promise<Response | undefined> {
  const shell = await caches.open(SHELL);
  return (await shell.match(url.pathname)) ?? (await shell.match(`${url.pathname}.html`)) ?? (await shell.match(READER_SHELL));
}

async function navigate(req: Request, event: FetchEvent): Promise<Response> {
  const url = new URL(req.url);
  const network = fetch(req).then((res) => {
    // the site's sign-in (a redirect, or a refusal): the browser must see it, or the app looks offline for good
    if (res.ok || res.type === 'opaqueredirect' || res.status === 401 || res.status === 403) return res;
    throw new Error(String(res.status));
  });
  event.waitUntil(network.catch(() => {}));
  const slow = new Promise<Response | undefined>((resolve) => setTimeout(() => resolve(cachedPage(url)), LIE_FI_MS));
  try {
    // a connection that hangs (lie-fi) gets the cached page after 3 s; without one, the network has all the time
    return await Promise.race([network, slow.then((page) => page ?? network)]);
  } catch {
    return (await cachedPage(url)) ?? Response.error();
  }
}

sw.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // recitation audio streams from its own host
  if (refreshing) event.waitUntil(refreshing);
  if (req.mode === 'navigate') return event.respondWith(navigate(req, event));
  const path = url.pathname;
  if (path.startsWith('/content/manifest')) return; // always from the network
  if (path.startsWith('/content/quran/')) return event.respondWith(cacheFirst(req, DATA, event));
  if (path.startsWith('/fonts/qcf/')) return event.respondWith(cacheFirst(req, FONTS, event));
  if (path.startsWith('/content/')) return event.respondWith(staleWhileRevalidate(req, CONTENT, event));
  if (precache.includes(path)) return event.respondWith(cacheFirst(req, SHELL, event));
});
