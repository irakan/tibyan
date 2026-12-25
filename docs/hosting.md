# Hosting Tibyan

Tibyan builds to a folder of static files, `build/` (`pnpm build`). Any static host can serve it, as long as it answers the way `tests/serve.ts` does. That server is what the end-to-end tests and the performance budgets run against.

This repository holds a ready setup for three kinds of host: **Cloudflare** (where the official site is meant to live), **Netlify**, and **a VPS with nginx**. `hosting/check.sh` checks a running copy on any of them.

The official site is on Cloudflare, at <https://tibyan.tibyan-app.workers.dev>, published from `main` by CI (below). Each host's part below is set up from its own documentation, which is linked at the end.

## What any host must do

1. **A page path gets the app, with a 200.**
   - The home, method, search, settings and index pages are prerendered (`index.html`, `method.html`, and so on).
   - The reader's URLs are not files: `/2`, `/2/255` and `/2/intro` are drawn in the browser. They are answered with the reader shell, `200.html`.
   - The router needs this: the reader is `ssr = false` and `prerender = false` (`src/routes/(reader)/+layout.ts`). The shell boots at any path, because every page uses absolute `/_app/` URLs.
2. **A data file or asset that does not exist gets a real 404**, never the shell with a 200. This covers anything under `/content/`, `/_app/`, `/fonts/` and `/icons/`. The body is `404.html`.
   - The app and its service worker treat a 404 as "not there": the originals are shown, or the stored copy is dropped.
   - An HTML page answered with a 200 can only be caught by its type, and only where the app checks.
   - A missing `/_app/` chunk after an update must be a 404, so that SvelteKit reloads the page.
3. **Headers from `build/_headers`** (source: `static/_headers`):
   - the security headers on every response (CSP with `frame-ancestors`, `X-Frame-Options`, `nosniff`, `Referrer-Policy`, `Permissions-Policy`, COOP);
   - `/_app/immutable/*` cached for a year as immutable, since a changed file gets a new hashed name;
   - `no-cache` on `/service-worker.js` and `/manifest.webmanifest`, which decide when an installed app updates.

   Everything else (the pages, `/content/`, the page fonts) is revalidated, which is the hosts' default. The app's content manifest (`/content/manifest.json`) tells installed apps which of their stored copies changed.

   `tests/serve.ts` never lets a 404 be kept. A host that applies the immutable rule to a 404 under `/_app/immutable/` does no harm: a hashed name is never used again.
4. **Compression (Brotli or gzip) and ETag revalidation.** Cloudflare and Netlify do these themselves; the nginx setup turns on gzip, and nginx sends ETags by default.

`static/404.html` is that 404 body. The service worker does not precache it or any host file (`/_headers`).

The service worker asks for the reader shell as `/200`, the way the hosts serve it. Cloudflare answers `/200.html` with a redirect to `/200`, and a stored response that was redirected cannot answer a navigation.

## Cloudflare (Workers with static assets)

Cloudflare's own advice is to use Workers, not Pages, for a new site: "For new static sites and full-stack applications, start with Cloudflare Workers." Pages still works, but new features go to Workers.

Build, then deploy: `pnpm build`, then `npx wrangler deploy`, which reads `wrangler.jsonc`. These files decide what Cloudflare does:

| File | What it does |
|---|---|
| `wrangler.jsonc` | Names the Worker and its script, and makes `build/` its static files. Cloudflare serves a file itself when one matches the path, and runs the script only when none does. It sets no `not_found_handling`, on purpose: with `"404-page"`, a browser's page visit (a request with `Sec-Fetch-Mode: navigate`) that matches no file gets the 404 page without the script ever running. `/2/255` then worked with curl but showed "not found" in a browser; testing with `wrangler dev` caught this. It sets no `run_worker_first` either: files would then run the script too, and lose the headers of `_headers`. |
| `hosting/cloudflare/worker.js` | Runs for a path with no file. A page path (outside `/content/`, `/_app/`, `/fonts/` and `/icons/`, with no file extension) gets the reader shell, fetched as `/200`, with a 200. Anything else gets the body of `404.html`, fetched as `/404`, with a 404. This is the same rule as `tests/serve.ts`. Cloudflare does not apply `_headers` to what the script returns, so the script sets the headers of the `/*` rule itself, and a unit test keeps the two the same. It lives outside `build/`, so it is never published as a file. |
| `_headers` | **Honoured** for the files Cloudflare serves, not for what the script returns. Every rule that matches a path applies, and a header set by two rules gets both values joined with a comma. That is why no path in our file matches two `Cache-Control` rules (a unit test checks this). `wrangler dev` serves the file itself at `/_headers`; Cloudflare's documentation says the live service does not. Either way it holds only what every response's headers already say. |
| `_redirects` | **Deliberately not shipped.** Cloudflare follows its rules whether or not a file matches the path, so a catch-all rewrite to the shell would hide every file. |
| `200.html`, `404.html` | Plain files. The script asks for them as `/200` and `/404`, because Cloudflare answers `/200.html` with a redirect to `/200`. |

Limits on the Free plan: 20,000 files and 25 MiB a file. The build is about 2,900 files today; the whole Quran's explanations and sources would bring it to about 15,000. Requests for files are free and unlimited. Requests that run the script count against the Free plan's 100,000 a day: a visit to a reader URL that the service worker has not stored yet, and a missing file. A site that outgrows this needs the Workers Paid plan.

To put the site behind Cloudflare Access, sign-in redirects are already handled: the service worker hands a redirect or a 401/403 on a navigation to the browser.

### Publishing the official site

The `deploy` job in `.github/workflows/ci.yml` publishes `main`. It runs on a push to `main`, or when the CI workflow is started by hand on `main` from the Actions tab, and only after the `check` and `e2e` jobs have passed. It builds the site and runs `wrangler deploy` at a pinned version. So the live site is always a commit that passed every check.

It runs only where the repository variable `CLOUDFLARE_DEPLOY` is `true`, so a fork publishes nothing until its owner sets it up. The setup, done once:

1. **The site's address:** in the Cloudflare dashboard, Workers & Pages → Account details → Subdomain. The site is served at `tibyan.<subdomain>.workers.dev` (or at your own domain, added later). Cloudflare may propose a subdomain made from the account's email address; change it if that should stay private.
2. **A Cloudflare API token:** in the Cloudflare dashboard, My Profile → API Tokens → Create Token → the "Edit Cloudflare Workers" template, limited to your account.
3. **The secrets:** in the GitHub repository, Settings → Environments → New environment, named `production`, with only `main` allowed to deploy. Add two secrets there: `CLOUDFLARE_API_TOKEN` (the token) and `CLOUDFLARE_ACCOUNT_ID` (shown in the Cloudflare dashboard). Environment secrets are not given to jobs that run for pull requests.
4. **The switch:** Settings → Secrets and variables → Actions → Variables, add `CLOUDFLARE_DEPLOY` with the value `true`.

To publish by hand instead: `npx wrangler login`, then `pnpm build` and `npx wrangler@4.177.0 deploy`.

After a deploy, run `hosting/check.sh` against the site's address.

## Netlify

Deploy from the repository (Git or `netlify deploy` run at the repo root), so that Netlify reads `netlify.toml`. Netlify reads these:

| File | What Netlify does with it |
|---|---|
| `netlify.toml` | **Honoured.** It sets the build (`pnpm build`, publish `build`) and the routing. Node comes from `.nvmrc` (26), and pnpm from `packageManager`. A rule runs only when no file answers the path, because a rule without `!` never shadows a file. So `/content/*`, `/_app/*`, `/fonts/*` and `/icons/*` → `/404.html` with a 404 applies only to files that do not exist. The last rule, `/*` → `/200.html` with a 200, gives every other path the shell. Prerendered pages are files (Netlify serves `method.html` at `/method`), so they are not shadowed. These rules live here and not in `_redirects`, because Cloudflare reads `_redirects` too and would follow them before its files. A folder dragged onto Netlify's dashboard has no `netlify.toml`, and the reader's URLs would then 404. |
| `_headers` | **Honoured**, for the files Netlify serves (rewrites included; not proxied responses or functions). Repeating a header name within one rule joins the values. |
| `404.html` | **Honoured.** Netlify shows it on its own for any path without a file, and the 404 rules above point to it. |
| `200.html` | **Not honoured as a fallback by itself.** The catch-all rule above does the job. |

One difference from `tests/serve.ts`: a missing file at the top level with an extension (`/x.png`) gets the shell and a 200 on Netlify, not a 404. Netlify's rules cannot match by extension. The app never asks for such a file.

## A VPS with nginx

`hosting/nginx/tibyan.conf` is a complete nginx site, and `hosting/nginx/tibyan-headers.conf` holds its security headers.

1. **The files:** copy the contents of `build/` to the server, for example `rsync -a --delete build/ server:/var/www/tibyan/`. The `--delete` matters: an old `/_app/` file must be gone after an update, so that a missing chunk is a 404 and the app reloads.
2. **nginx:** put `tibyan-headers.conf` in `/etc/nginx/snippets/` and `tibyan.conf` in `/etc/nginx/sites-available/`, link it into `sites-enabled/`, set `server_name` (and `root`, if the files are elsewhere), then run `nginx -t` and reload nginx.
3. **HTTPS:** let certbot add the certificate to this server block (`certbot --nginx`, package `python3-certbot-nginx`).

How it answers:

- A page: its file if there is one (`/method` is `method.html`, `/` is `index.html`). Any other path with no file extension gets the reader shell, `200.html`, with a 200.
- `/content/`, `/_app/`, `/fonts/` and `/icons/`: the file, or a real 404. Every 404 has the body of `404.html`.
- The security headers are in a snippet included in the server and in every location that sets a header of its own, because nginx drops the server's `add_header` lines in such a location. A unit test keeps the snippet equal to `_headers`.
- `/_app/immutable/` is cached for a year, and `/service-worker.js` and `/manifest.webmanifest` are always asked for again, as in `_headers`. The immutable rule uses `^~`, so that it wins over the data-and-assets rule.
- nginx 1.18 (Ubuntu 22.04) does not know the type of `.woff2` files, so the fonts location names it.

`hosting/check.sh` passes against this setup with nginx 1.18.

Another server, such as Caddy or Apache, works too if it does what [What any host must do](#what-any-host-must-do) says. `hosting/check.sh` tells you whether it does.

## Checking a copy

`hosting/check.sh BASE_URL` checks a running copy over HTTP, with bash and curl:

- the pages, and the reader shell for the reader's URLs;
- a real 404, with the body of `404.html`, for a data file or asset that does not exist;
- the security headers and the caching rules;
- the same again as a browser's page visit, which some hosts answer differently.

To check locally: `pnpm build`, then `node tests/serve.ts 4175 build`, then `hosting/check.sh http://localhost:4175`. It passes against `tests/serve.ts`, against Cloudflare's local runner (`wrangler dev`, version 4.177.0) and against nginx 1.18.

The unit tests in `tests/unit/hosting.test.ts` cover the headers file, the Cloudflare script and its configuration, the Netlify rules and the nginx setup.

The build also refuses to ship broken Quran data. `vite.content.ts` runs the check in `src/lib/quran/schema.ts` over what it is about to ship, and a malformed, truncated or partial file in `content/quran` fails the build with the file and the problem named.

## Sources

- Cloudflare:
  - [Pages overview (start new sites on Workers)](https://developers.cloudflare.com/pages/)
  - [Workers static assets](https://developers.cloudflare.com/workers/static-assets/)
  - [routing with a Worker script](https://developers.cloudflare.com/workers/static-assets/routing/worker-script/)
  - [the asset binding](https://developers.cloudflare.com/workers/static-assets/binding/)
  - [HTML handling (`/file.html` redirects to `/file`)](https://developers.cloudflare.com/workers/static-assets/routing/advanced/html-handling/)
  - [headers](https://developers.cloudflare.com/workers/static-assets/headers/)
  - [redirects](https://developers.cloudflare.com/workers/static-assets/redirects/)
  - [billing and limits](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)
  - [migrating from Pages](https://developers.cloudflare.com/workers/static-assets/migration-guides/migrate-from-pages/)
  - [deploying from GitHub Actions](https://developers.cloudflare.com/workers/ci-cd/external-cicd/github-actions/)
- Netlify:
  - [rewrites and shadowing](https://docs.netlify.com/routing/redirects/rewrites-proxies/)
  - [redirect options (status codes, 404s, rule order)](https://docs.netlify.com/manage/routing/redirects/redirect-options/)
  - [headers](https://docs.netlify.com/routing/headers/)
- nginx:
  - [`location`](https://nginx.org/en/docs/http/ngx_http_core_module.html#location)
  - [`try_files`](https://nginx.org/en/docs/http/ngx_http_core_module.html#try_files)
  - [`add_header`](https://nginx.org/en/docs/http/ngx_http_headers_module.html#add_header)
  - [`error_page`](https://nginx.org/en/docs/http/ngx_http_core_module.html#error_page)
