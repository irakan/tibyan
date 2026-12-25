// Cloudflare Workers with static assets (docs/hosting.md; wrangler.jsonc). Cloudflare serves every file in build/
// itself and runs this script only for a path with no file. The reader's URLs (/2, /2/255, /2/intro) are such paths:
// the browser draws them from the reader shell, 200.html. So a path with no file gets the shell and a 200 when it is
// a page, as tests/serve.ts does, and the body of 404.html with a 404 otherwise. (Cloudflare's own 404 setting is not
// used: with it, a page visit that matches no file gets the 404 without this script ever running.)
// Cloudflare does not apply _headers to a response this script returns, so it sets the headers of _headers' /* rule
// itself (tests/unit/hosting.test.ts keeps the two equal). Netlify and other hosts do not run it.

const HEADERS = {
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; media-src https://download.quranicaudio.com; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Frame-Options': 'DENY',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
};

/**
 * A path the app renders: outside the data and asset folders, with no file extension (as tests/serve.ts decides).
 * @param {string} path
 */
const isPage = (path) => !/^\/(content|fonts|_app|icons)\//.test(path) && !/\.[^/]*$/.test(path);

/**
 * The response, with the headers of _headers' /* rule.
 * @param {Response} res
 * @param {number} [status]
 * @param {ReadableStream | null} [body]
 */
function withHeaders(res, status = res.status, body = res.body) {
  const out = new Response(body, { status, statusText: status === res.status ? res.statusText : '', headers: res.headers });
  for (const [name, value] of Object.entries(HEADERS)) out.headers.set(name, value);
  return out;
}

export default {
  /**
   * @param {Request} request
   * @param {{ ASSETS: { fetch: (request: Request | URL) => Promise<Response> } }} env
   */
  async fetch(request, env) {
    const res = await env.ASSETS.fetch(request);
    if (res.status !== 404) return withHeaders(res);
    // by their extensionless paths: Cloudflare answers /200.html and /404.html with a redirect
    const page = isPage(new URL(request.url).pathname);
    const body = await env.ASSETS.fetch(new URL(page ? '/200' : '/404', request.url));
    if (!body.ok) return withHeaders(res);
    return withHeaders(body, page ? 200 : 404, request.method === 'HEAD' ? null : body.body);
  },
};
