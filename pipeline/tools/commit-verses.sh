#!/usr/bin/env bash
# Usage: [REPO=/path/to/worktree] pipeline/tools/commit-verses.sh "<commit subject>" 3:1 3:2 ...
# REPO defaults to this checkout; a content worktree passes its own path. The working folder (checker verdicts,
# work/samarrai-pass.json) is TIBYAN_WORK, by default ../work beside this checkout (pipeline/lib/paths.ts).
# Refuses verses citing al-Samarra'i that his pass checker has not passed, verses whose check is not
# passing, and verses the gate fails now; then finalizes and commits them.
set -euo pipefail
subject=$1; shift
here=$(cd "$(dirname "$0")/../.." && pwd)
# the pipeline finds the working folders beside the checkout unless told: a worktree elsewhere must use the main ones
export TIBYAN_WORK=${TIBYAN_WORK:-$here/../work} TIBYAN_SOURCES=${TIBYAN_SOURCES:-$here/../sources}
cd "${REPO:-$here}"
export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh" >/dev/null; nvm use 26 >/dev/null
files=()
for k in "$@"; do f="content/verses/${k%%:*}/${k##*:}.json"; files+=("$f"); done
# al-Samarra'i cites only after his pass checker passed the verse (work/samarrai-pass.json "passed")
for k in "$@"; do
  f="content/verses/${k%%:*}/${k##*:}.json"
  if grep -q '"samarrai-' "$f"; then
    python3 -I -c "import json,sys; sys.exit(0 if sys.argv[2] in json.load(open(sys.argv[1])).get('passed',[]) else 1)" \
      "$TIBYAN_WORK/samarrai-pass.json" "$k" \
      || { echo "refused: $k cites al-Samarra'i but his pass checker has not passed it" >&2; exit 1; }
  fi
done
# finalize moves any verse whose check fails to work/rejected/, so refuse before it runs
for k in "$@"; do
  c="$TIBYAN_WORK/checks/${k%%:*}/${k##*:}.json"
  python3 -I -c "import json,sys; d=json.load(open(sys.argv[1])); sys.exit(0 if all(d[x]['pass'] for x in ('backing','completeness','attributes')) else 1)" "$c" \
    || { echo "refused: $k check is not passing yet ($c)" >&2; exit 1; }
done
# the gate must pass (no errors) on every verse as it stands now: the rules tighten while verses wait
gate=$(nice -n 19 node pipeline/check/verse.ts "$@" 2>/dev/null || true)
bad=$(printf '%s\n' "$gate" | python3 -I -c "import sys,json; print(' '.join(r['key'] for r in map(json.loads, filter(str.strip, sys.stdin)) if not r['pass']))")
[ -z "$bad" ] || { echo "refused: the gate fails $bad" >&2; exit 1; }
out=$(nice -n 19 node pipeline/check/finalize.ts "$@")
printf '%s\n' "$out"
# finalize turns a failing verse into an "originals" stub (its draft goes to work/rejected/): never commit a stub
if printf '%s\n' "$out" | grep -q $'\toriginals'; then
  echo "refused: finalize rejected a verse (its draft is in work/rejected/); restore it, fix, and retry" >&2; exit 1
fi
git add "${files[@]}"
git commit -q -m "$subject

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git log --oneline -1
