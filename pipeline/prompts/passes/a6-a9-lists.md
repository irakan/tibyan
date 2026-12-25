# A6 and A9: list marks, prayers, stories, and why a verse ends with its divine names (Tibyan)

Read `pipeline/prompts/batch/common.md` first. It holds the owner's rules, paths, tools and hygiene, and all of it applies.

- **Worktree:** `../wt/a6`, on branch `a6`.
- **Range:** all verses, but only the fields named below. Two cleanup agents are editing sentence text in parallel, so don't reword text outside this brief. Where a heading must change for uniformity (step 3), change only that `q`.
- **Log list name:** `a6`.

## Read in the spec
- §0 K2, K3 and K10;
- §1, the baseline counts;
- §2.2 (`lists`, `prayers`) and §2.3;
- §3.2 virtues, §3.3 parables, §3.4 prayers, §3.5 names at verse ends (A9), §3.6 abrogation, §3.8 stories, §3.11 seeming conflicts;
- §5 (list-mark, conflict-mark, prayer-span, story-file);
- §7, rows A6 and A9.

The schema and rules already exist in your worktree. The derived lists are in `src/lib/content/lists.ts` and pinned in `tests/unit/knowledge-lists.test.ts`.

## Your work
1. **`lists` marks** on the cited points, as §3 defines each list: virtue, parable, abrogation, conflict (lessons only), story.
   - Mark only a point whose cited text is really that thing.
   - The checker's test: would a reader opening the list from «فهرس» agree this point belongs there?
2. **`prayers` spans** (§3.4): the verse words of each prayer the Quran itself states, with the point that explains it.
   - Exclude 2:200's quoted prayer, which the verse criticises (§8 Q17).
3. **Heading uniformity** for virtue points and conflict points, as §3.2 and §3.11 say.
   - Conflict points use «كيف يُجمع بين ⟦…⟧ و…؟».
   - Clear the 6 `conflict-heading` warnings (2:2 p1, p4 and p8; 2:6 p3; 2:178 p1; 2:228 p2).
4. **`content/stories.json`** (§3.8): the stories, each with a plain title («قصة البقرة»), its verse range, and its points.
5. **The seeming-conflicts list** (item 11, K10): check its completeness against `the maintainers\' note saidan-jam.md (not in the repository)`, a checklist only.
   - For each of al-Saidan's pairs, look in our own books at that verse.
   - If our book answers it, the point should exist and carry the mark.
   - If our text lacks the point but our book has it, list it for the coordinator; don't author new points.
   - al-Saidan is never cited.
6. **al-Tarhuni cross-check** (§3.2, Q8): report only. If you can't reach his book, say so.
7. **A9** (§3.5): "why does the verse end with these names" points, for the 12 candidate verses, only where a library book at that verse really discusses the ending.
   - Write each point as an eloquence point under writer.md's rules: «لماذا خُتمت الآية بـ⟦…⟧؟», one to three short sentences, with cites.
   - Prefer Ibn 'Uthaymin, al-Sa'di and al-Tabari. Don't add al-Samarra'i cites.
   - Where no book discusses it, add nothing and say so.
8. **Pin the new counts** in `tests/unit/knowledge-lists.test.ts`, then run `pnpm vitest run` and `pnpm check`.

## Report (reply)
- The counts per list against §1.
- Every mark you were unsure of.
- The conflict checklist result.
- The al-Tarhuni result.
- The A9 points added, in full Arabic.
- The final gate (all keys) and test results.
