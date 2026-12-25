# A2: al-Muharrar's verdict on every reason point (Tibyan)

You add the `reason` field, al-Muharrar's verdict, to every reason point except 2:219's, which A1 does. You work in your own worktree on branch `a2` and commit there. Do the work yourself, without sub-agents or forks.

## Where things are
- **Your worktree:** `../wt/a2`, on branch `a2`, with its own node_modules. Run every command here. Never touch the main checkout or another worktree.
  - Verse files: `content/verses/{s}/{a}.json`. Source texts: `content/sources/{s}/{a}.json`; al-Muharrar's segments start `muharrar-asbab:`.
  - Gate: `nice -n 19 node pipeline/check/verse.ts <keys>`. Quote tool: `node pipeline/tools/quote.ts <s:a> <seg> "<phrase>"`.
  - Node setup: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`.
- **The spec:** `docs/knowledge-layer.md`. Read §0 (K1), §2.2 (`ReasonVerdict`), §3.1 (all of it) and §5 (`reason-verdict`). The schema (`src/lib/content/schema.ts`) and the rule (`pipeline/check/rules.ts`) already exist in your worktree.
- **Decisions:** `docs/adr/README.md` (what each D number means). D45 says reasons come from al-Muharrar only. D85 amends D77: the label «سبب نزول الآية» shows only where al-Muharrar establishes the reason.
- **Check files:** `../work/checks/{s}/{a}.json`. Keep each file's own indent (`2 if text.startswith('{\n  ') else 1`).
- **The current flag list:** the `reason-verdict` section of `../work/specs/knowledge-c8/gate-c8.md`. It lists 30 points in 29 verses; skip 2:219.

## Your work
1. **For every reason point** (`kind: 'reason'`), read al-Muharrar's own discussion of the verse in the segment, to the end. Decide whether he establishes the reason:
   - **established:** he accepts it, including a weak chain he strengthens by other routes («يتقوى», «بمجموع»), and a second report he also accepts (2:187);
   - **not-established:** he says it is not sound or not explicit («لم يثبت», «لا يصح», «ليس صريحًا…»).
   The spec measured 27 established verses and 2 not established (2:115, 2:219). Confirm each one from the text; don't trust the count.
2. **Write** `reason: {verdict, cite: {seg, quote}}`, where the quote is al-Muharrar's verdict sentence, checked with quote.ts.
3. **If a point's text disagrees with the verdict** (it says «صحّ» where he says it is not explicit, or the other way round), fix the text with the smallest edit, from his words. Log it.
4. **A not-established point must not sit under a heading that presupposes an event** («ما الحادثة التي نزلت…», «ما سبب نزول…»). Reword such a heading to «هل ثبتت رواية في سبب نزول الآية؟» and log it.
5. **Don't change the switch** `LAYER_ERRORS['reason-verdict']`; the coordinator turns it on after merging A1.

## Rules
- **Creed first** (Ahl al-Sunna wal-Jama'a); **no confusion** (D83): full book names, «المحرر في أسباب نزول القرآن», never a short name.
- **House JSON format:** `json.dumps(d,ensure_ascii=False,indent=1)+'\n'`.
- **Log every change** in the check file under a new list `a2`, as `{where, old, new, why}`. For the field alone, `old` is null.
- **Acceptance:** every reason point except 2:219 has a valid `reason`; the gate passes all touched verses with no `reason-verdict` warning and no errors.
- **Commit with the script:** `REPO=../wt/a2 pipeline/tools/commit-verses.sh "Content: A2 al-Muharrar's verdict on reason points …" <keys>`.
- **Machine and repo hygiene:**
  - Run heavy commands at `nice -n 19`, so the machine stays responsive.
  - Run Python with `-I`.
  - Never use `cd` and `git` in one command; use `git -C`.
  - Never use bare `git stash`.
  - Push nothing.


## Report (reply)
- A table of the points: key and point, verdict, the quote.
- Every verdict that differs from the spec's count, and every text or heading you changed, old → new.
- The final gate result.
