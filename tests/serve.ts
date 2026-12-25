// A static server for build/, configured as the app is meant to be hosted (docs/hosting.md: Cloudflare, Netlify
// and the VPS configurations are set up to answer the same way): compression, long-lived caching of hashed files, revalidation (ETag)
// of the rest, the reader shell (200.html) with a 200 for any other path that is not a file, a real 404 (body
// 404.html) for a data file or asset that does not exist, and the response headers of build/_headers (security
// headers, caching). The end-to-end tests and the performance budgets run against it, so they measure the real
// artifact.
// Usage: node tests/serve.ts [port] [dir]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

const port = Number(process.argv[2] ?? process.env.PORT ?? 4173);
const root = path.resolve(import.meta.dirname, '..', process.argv[3] ?? 'build');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
};
/** The rules of a _headers file (Cloudflare and Netlify format): a path pattern, then indented «Name: value» lines. */
function headerRules(source: string): { pattern: RegExp; headers: [string, string][] }[] {
  if (!existsSync(source)) return [];
  const rules: { pattern: RegExp; headers: [string, string][] }[] = [];
  for (const line of readFileSync(source, 'utf8').split('\n')) {
    if (!line.trim() || line.trimStart().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      const glob = line
        .trim()
        .replace(/[.+?^${}()|[\]\\]/g, '\\$&')
        .replaceAll('*', '.*');
      rules.push({ pattern: new RegExp(`^${glob}$`), headers: [] });
    } else {
      const at = line.indexOf(':');
      rules.at(-1)?.headers.push([line.slice(0, at).trim().toLowerCase(), line.slice(at + 1).trim()]);
    }
  }
  return rules;
}
const rules = headerRules(path.join(root, '_headers'));

const COMPRESSIBLE = new Set(['.html', '.js', '.css', '.json', '.webmanifest', '.txt', '.svg']);
const cache = new Map<string, { br: Buffer; gz: Buffer }>();
const etags = new Map<string, string>();

function file(urlPath: string): string | null {
  const clean = path.normalize(decodeURIComponent(urlPath)).replace(/^(\.\.[/\\])+/, '');
  for (const candidate of [clean, `${clean}.html`, path.join(clean, 'index.html')]) {
    const f = path.join(root, candidate);
    if (f.startsWith(root) && existsSync(f) && statSync(f).isFile()) return f;
  }
  return null;
}

createServer((req, res) => {
  const url = new URL(req.url ?? '/', 'http://localhost');
  let f: string | null;
  try {
    f = file(url.pathname);
  } catch {
    res.writeHead(400).end(); // a malformed path (bad percent-encoding)
    return;
  }
  let status = 200;
  const hostFile = /^\/(_headers|_redirects)$/.test(url.pathname); // the hosts' configuration
  if (hostFile) f = null;
  if (!f) {
    // data and assets that do not exist are 404s; any other path is a page the app renders
    if (hostFile || /^\/(content|fonts|_app|icons)\//.test(url.pathname) || path.extname(url.pathname)) {
      status = 404;
      f = path.join(root, '404.html');
    } else f = path.join(root, '200.html');
  }
  if (!existsSync(f)) {
    res.writeHead(status === 200 ? 500 : status).end();
    return;
  }
  const ext = path.extname(f);
  const headers: Record<string, string> = { 'content-type': TYPES[ext] ?? 'application/octet-stream' };
  headers['cache-control'] = url.pathname.startsWith('/_app/immutable/') ? 'public, max-age=31536000, immutable' : 'no-cache';
  if (url.pathname === '/service-worker.js') headers['service-worker-allowed'] = '/';
  for (const r of rules) if (r.pattern.test(url.pathname)) for (const [k, v] of r.headers) headers[k] = v;
  if (status !== 200) headers['cache-control'] = 'no-cache'; // a 404 is not kept, not even at a hashed path
  let body: Buffer = readFileSync(f);
  let etag = etags.get(f);
  if (!etag) {
    etag = `"${createHash('sha1').update(body).digest('base64url').slice(0, 16)}"`;
    etags.set(f, etag);
  }
  headers['etag'] = etag;
  if (status === 200 && req.headers['if-none-match'] === etag) {
    res.writeHead(304, headers).end();
    return;
  }
  const accept = String(req.headers['accept-encoding'] ?? '');
  if (COMPRESSIBLE.has(ext)) {
    let c = cache.get(f);
    if (!c) {
      c = { br: brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }), gz: gzipSync(body, { level: 9 }) };
      cache.set(f, c);
    }
    if (accept.includes('br')) {
      body = c.br;
      headers['content-encoding'] = 'br';
    } else if (accept.includes('gzip')) {
      body = c.gz;
      headers['content-encoding'] = 'gzip';
    }
    headers['vary'] = 'accept-encoding';
  }
  res.writeHead(status, headers).end(req.method === 'HEAD' ? undefined : body);
}).listen(port, () => console.log(`serving ${root} on http://localhost:${port}`));
