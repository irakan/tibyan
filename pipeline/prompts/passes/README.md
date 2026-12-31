# Passes

The briefs of the passes run on al-Fatiha and al-Baqara after writing and checking (`docs/new-surah.md`, step 6),
kept as they were used. Adapt them before a new surah: their verse lists, the worktree names (`../wt/…`) and
`../work/tmp/` folders were those runs' own, and `ik-full.ts`, named in the creed passes, has since been removed
(the full Ibn Kathir text is read through `pipeline/lib/sources.ts`).

| Brief | What it does |
|---|---|
| `plain-pass.md`, `plain-check.md` | rewrites the text in plain Arabic (D75), then checks it |
| `samarrai-pass.md`, `samarrai-check.md` | adds al-Samarra'i's points on word choice, then checks them |
| `creed-truth.md`, `creed-sentences.md` | checks every sentence on Allah's attributes and other creed points against the books |
| `creed-books.md` | checks every creed sentence and grave ruling against the settled positions of the books of creed (no scholar reviews the text; these books stand in) |
| `quote-screen.md` | checks that each quote backs its sentence |
| `reader-redteam.md` | reads the explanations as a reader would, to find what confuses |
| `a2-reason.md` | reasons for revelation, with «المحرر في أسباب نزول القرآن»'s verdicts |
| `a4-topics.md` | the topics of rulings |
| `a5-who.md` | who or what a verse means, where the Quran leaves it unnamed |
| `a6-a9-lists.md` | the lists: prayers, stories, Allah's names that end verses |
| `a7-cards.md` | the cards of people, groups and places |
