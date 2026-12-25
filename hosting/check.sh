#!/usr/bin/env bash
# Checks that a host serves Tibyan as docs/hosting.md says, over HTTP: the pages, the reader shell for the reader's
# URLs, real 404s for missing files, the security headers and the caching rules. Run it against any copy:
#   hosting/check.sh https://your-site.example
#   hosting/check.sh http://localhost:4175        (node tests/serve.ts 4175 build)
# Needs bash and curl. Exits non-zero if a check fails.
set -u
base=${1:?usage: hosting/check.sh BASE_URL}
base=${base%/}
body=$(mktemp)
trap 'rm -f "$body"' EXIT
fail=0
nav=()

# check PATH STATUS TYPE_PREFIX [HEADER_PATTERN] [BODY_TEXT]
check() {
  local head status type ok=1
  head=$(curl -s "${nav[@]}" -o "$body" -D - "$base$1" | tr -d '\r')
  status=$(head -1 <<<"$head" | awk '{print $2}')
  type=$(grep -i '^content-type:' <<<"$head" | head -1 | cut -d' ' -f2-)
  [ "$status" = "$2" ] || ok=0
  [[ "$type" == "$3"* ]] || ok=0
  [ -n "${4:-}" ] && { grep -qi -- "$4" <<<"$head" || ok=0; }
  [ -n "${5:-}" ] && { grep -q -- "$5" "$body" || ok=0; }
  if [ $ok = 1 ]; then
    echo "ok    ${nav:+(page visit) }$1 → $status"
  else
    echo "FAIL  ${nav:+(page visit) }$1 → $status ${type:-no type} (wanted $2 ${3:-any type}${4:+, header $4}${5:+, text $5})"
    fail=1
  fi
}

notfound='هذه الصفحة غير موجودة'
csp='content-security-policy:.*frame-ancestors'

# a hashed file, taken from the home page
immutable=$(curl -s "$base/" | grep -o '/_app/immutable/[^"]*\.js' | head -1)

# the pages, and the reader shell for the reader's URLs
check / 200 text/html "x-frame-options: DENY"
check /method 200 text/html "$csp"
check /2 200 text/html "x-content-type-options: nosniff"
check /2/255 200 text/html "$csp"
check /2/intro 200 text/html "referrer-policy: no-referrer"
check /114/6/ 200 text/html
# the data, and real 404s for what does not exist
check /content/verses/2/255.json 200 application/json "x-content-type-options: nosniff"
check /content/verses/2/999.json 404 text/html "$csp" "$notfound"
check /_app/immutable/chunks/gone.js 404 text/html
check /fonts/gone.woff2 404 text/html
check /icons/gone.png 404 text/html
check /gone.png 404 text/html
# caching
check /service-worker.js 200 "" "cache-control: no-cache"
check /manifest.webmanifest 200 application/manifest+json "cache-control: no-cache"
if [ -n "$immutable" ]; then
  check "$immutable" 200 "" "cache-control: public, max-age=31536000, immutable"
else
  echo "FAIL  no /_app/immutable/ file named in the home page"
  fail=1
fi

# the same as a browser's page visit, which some hosts answer differently
nav=(-H 'Sec-Fetch-Mode: navigate' -H 'Sec-Fetch-Dest: document' -H 'Accept: text/html')
check /2/255 200 text/html "$csp"
check /method 200 text/html "x-frame-options: DENY"
check /gone.html 404 text/html "" "$notfound"
check /content/verses/2/999.json 404 text/html "" "$notfound"
nav=()

status=$(curl -s -o /dev/null -w '%{http_code}' -I "$base/2/255")
if [ "$status" = 200 ]; then echo "ok    HEAD /2/255 → 200"; else echo "FAIL  HEAD /2/255 → $status"; fail=1; fi

[ $fail = 0 ] && echo "All checks passed." || echo "Some checks failed."
exit $fail
