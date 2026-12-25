# A4: a topic on every ruling lesson (Tibyan)

You file every ruling under one of the 17 fixed topics in `src/lib/content/topics.ts`. The reader browses rulings by topic in «فهرس» → «أحكام». You work in your own worktree on branch `a4` and commit there. Do the work yourself, without sub-agents or forks.

## Where things are
- **Your worktree:** `../wt/a4`, on branch `a4`, with its own node_modules. Run every command here. Never touch the main checkout or another worktree.
  - Verse files: `content/verses/{s}/{a}.json`. Rulings are lessons with `kind: 'ruling'`: 655 of them in 164 verses.
  - Gate: `nice -n 19 node pipeline/check/verse.ts <keys>`. Node setup: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`.
- **The spec:** `docs/knowledge-layer.md`. Read §0 (K9), §2.2 and §3.7 (the topic table and its notes). The schema field `topic` and the rules `topic-required` and `topic-only-ruling` already exist in your worktree.
- **Check files:** `../work/checks/{s}/{a}.json`. Keep each file's own indent (`2 if text.startswith('{\n  ') else 1`).

## Your work
1. **Dump every ruling** (key, index, `q`, sentences) into a scratch file under `../work/tmp/a4/`.
2. **Classify each one by what the ruling is about,** not by the verse's general subject. For example, a ruling on the oath in a divorce verse is `yamin` if the ruling is about the oath itself.
   - **Tie-breaks,** applied the same way every time:
     - the topic of the act the ruling governs comes first;
     - spending in general is `zakah`;
     - fighting, its rules and the sacred months are `qital`;
     - breastfeeding and the waiting period are `talaq`;
     - the debt-writing and witness rulings of 2:282–283 are `shahada`, and interest and trade are `trade`;
     - a ruling about belief or worship of Allah alone is `aqida`;
     - manners, character, speech and dealing with people are `adab`.
   - Use `other` only when nothing fits; keep it at or under 2% (about 13).
   - Never put a topic on a lesson that isn't a ruling.
3. **Second pass:** read your whole classification sorted by topic, and make sure like rulings are filed alike. Fix the odd ones out.
4. **Write** `topic` on each ruling lesson; nothing else in the file changes.
5. **Don't change the switch** `LAYER_ERRORS['topic-required']`; the coordinator turns it on after merging.

## Rules
- **The topic is only a navigation label;** it never changes the text.
- If you see a ruling that is wrongly a ruling (no legal content), or a text problem, **list it, don't fix it**.
- **House JSON format:** `json.dumps(d,ensure_ascii=False,indent=1)+'\n'`.
- **Log** in each check file a list `a4` of `{where, topic}`.
- **Acceptance:** every ruling has a topic; `other` ≤ 2%; the gate passes every touched verse with no errors and no `topic-*` warnings.
- **Commit with the script, in batches of about 30 verses:** `REPO=../wt/a4 pipeline/tools/commit-verses.sh "Content: A4 ruling topics, 2:x-2:y" <keys>`.
- **Machine and repo hygiene:**
  - Run heavy commands at `nice -n 19`, so the machine stays responsive.
  - Run Python with `-I`.
  - Never use `cd` and `git` in one command; use `git -C`.
  - Never use bare `git stash`.
  - Push nothing.


## Report (reply)
- The count per topic.
- Every `other`, with its heading.
- The 20 hardest calls, with your reason.
- The rulings you think are mis-kinded, and any text problems you noticed.
- The final gate result.
