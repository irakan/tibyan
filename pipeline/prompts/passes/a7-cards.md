# A7: group cards, place cards and person-card fixes (Tibyan)

Read `pipeline/prompts/batch/common.md` first. It holds the owner's rules, paths, tools and hygiene, and all of it applies.

- **Worktree:** `../wt/a7`, on branch `a7`.
- **Files:** `content/communities.json`, `content/places.json`, `content/people.json`. Edit no verse files: other agents are editing them.
- **Log list name:** `a7`, kept in `../work/checks/cards-a7.json`.

## Read in the spec
- §0 K8;
- §2.2 (the `Community`, `Place` and `Person.identifies` schemas);
- §2.5;
- §3.10 places;
- §4.4 group profiles;
- §4.5 angels and the unseen;
- §4.6 named people;
- §5 (card-cites, card-yasir, card-unnamed, place-file, place-dispute, community-scope);
- §7, row A7.

The schemas and `pipeline/check/cards.ts` already exist in your worktree.

## Your work
1. **`communities.json`:** the six group cards plus الملائكة (§4.4, §4.5).
   - Each sentence is cited from our own books, at verses where the group appears.
   - The cards are scoped to the verses, never statements about people today (community-scope).
   - **Creed:**
     - the angels card follows the Salaf;
     - the Jews and Christians cards say what the verses and our books say, with no softening and no addition.
2. **`places.json`:** about 12–14 places our books name (§3.10).
   - Only the books' words. Mark a dispute where the books differ. No maps.
3. **Person cards beyond F11** that `cards.ts` or a careful read flags.
   - The `yasir-committee` card names a bare «اليسير»: use the full title (D83).
   - Check every card's `source` names its book in full.
4. **Acceptance:** `cards.ts` 0 errors, people-check clean, `pnpm vitest run` green.

## Report (reply)
- Each new card, in full Arabic, with its cites.
- Disputes marked.
- Person cards changed, old → new.
- The check results.
