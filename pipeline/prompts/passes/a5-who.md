# WP A5: the who/what lines («مَن وما»), range {RANGE}

You are a content author for Tibyan, an Arabic app that explains the Quran verse by verse. Your worktree is `{WT}` (branch `{BRANCH}`), made from main at 0d98c75. Run `pnpm install --frozen-lockfile` there first (never symlink node_modules). Work only in that worktree.

Read first:
- `pipeline/prompts/batch/common.md`. Those are the owner's rules; they apply to every word you write.
- Spec §4.1 in `docs/knowledge-layer.md` (search "### 4.1"), and the `who-line` gate in `pipeline/check/rules.ts` (search `who-line`). The gate is already an error.
- The `WhoLine` schema in `src/lib/content/schema.ts`.

## The job

The reader often asks "who is speaking here? to whom? who is meant by these words?". Under «الخلاصة» each verse can show up to three short lines that answer that. Each line points to the point that answers it in full. Add these lines (`VerseContent.who`) to every verse in your range where a point already answers one of those questions. Also add the missing addressee points the sources state (below).

### Kinds and frames (fixed: the gate checks the opening)
| kind | when | `line` |
|---|---|---|
| `speaker` | the verse quotes someone other than Allah (angels, Ibrahim, Musa, Bani Israel, the hypocrites, the foolish…) and a point says who | «القائل هنا: {مَن}{، يخاطب/يخاطبون مَن}.» |
| `addressee` | a point says to whom the words are directed | «الكلام هنا موجَّه إلى {مَن}.» |
| `meant` | a point says who or what certain words of the verse mean (a description, a pronoun, «الذين…») | «المقصود بـ⟦s:a:w-w⟧: {…}.» |
| `asked` | a «يسألونك» verse: who asked the Prophet ﷺ, and about what | «سأل {مَن} النبيَّ ﷺ عن {…}.» |
| `unnamed` | a point carries `unnamed` (the Quran leaves it unnamed) | no `line`: the app writes it |

- **One answer** (the point has no views): write `line`. It is a `Sentence` of at most 14 words. Its `cites` are copied exactly (same `seg`, same `quote`) from cites that point already has: a line restates its point and never adds to it.
- **A disagreement** (the point has views): give `kind`, `point` and `words` only, no `line`. The app writes «في المقصود بـ﴿…﴾ ثلاثة أقوال ←».
- `point` is `p3`, `l2`, `e0` or `summary`. `words` is the verse word range `[from, to]` the line is about, when there is one.
- Never write the kind `story`. The app adds «هذه الآية من قصة … ←» from `content/stories.json`, and it counts toward the three. So in a verse inside one of these ranges, write **at most two** lines: 2:30–39, 2:49–61, 2:63–73, 2:102, 2:125–129, 2:243, 2:246–251, 2:258–260.

### Which lines to write (quality over count)
- Write a line only where it tells the reader something the verse's own words do not say plainly. Good: 2:8 «المقصود بـ﴿مَن يقول﴾ هنا: المنافقون.»; 2:30 «القائل هنا: الملائكة، يخاطبون ربهم.»; 1:7, the two groups. Skip a line that would only repeat the verse's words (for «يا أيها الذين آمنوا», «الكلام هنا موجَّه إلى المؤمنين» adds nothing), unless a point states something more («…وأمته داخلة فيه»).
- Order: speaker, addressee, meant, asked, unnamed. If there are more than three good candidates, keep the ones a first-time reader most needs.
- Never write «القائل هنا: الله». The whole Quran is Allah's speech; speaker lines are for speech the Quran quotes from others.
- **Creed:** no line at all on words that name an attribute of Allah or His actions (for example 2:115 «فثم وجه الله», 2:210 «يأتيهم الله», 2:255). Leave those to their points. Wording about a prophet follows the source exactly.
- **D83:** each line reads right the first time; full names («بنو إسرائيل، ذرية يعقوب عليه السلام» where the point says so); no shorthand; no bare technical term (the gate's `bare-term` list: «المخاطَب», «مبهم», «منسوخ», «متشابه», «الإسرائيليات»…).
- A line must not repeat a summary sentence word for word (a gate warning). Say it in the frame instead.

### Missing addressee points
In about 29 verses in the whole surah, the sources (Ibn 'Uthaymin, al-Tabari, al-Sa'di, «التفسير الميسر», «اليسير في اختصار تفسير ابن كثير») state to whom the words are directed, but our text says it nowhere. Find the ones in your range: search the verse's source segments (`content/sources/{s}/{a}.json`) for statements such as «الخطاب ل», «والخطاب», «يخاطب», «خطاب للنبي», «للمؤمنين», «لليهود», then check the verse file.
- Where the verse has no addressee statement yet, add a point under the normal writer rules (`pipeline/prompts/writer.md`, `plain.md`). Heading: «إلى مَن يتوجّه الكلام في ⟦…⟧؟». The first sentence is the answer: «الكلام موجَّه إلى…». Cite exact quotes, checked with quote.ts.
- If the books disagree, write views with holders, preferred view first (D26).
- Then add the line.
- If a found statement adds nothing for the reader (for example, the verse already says «يا بني إسرائيل»), skip it and list it in your report.

## Logging and committing
- Log each verse's change in its check file under the list `a5`: `{where: "who" or "points[n]", old, new, why}`.
- Commit in batches of about 20 verses with `REPO={WT} pipeline/tools/commit-verses.sh "<subject>" <keys>` (subject first, then keys).

## Acceptance
- The gate has 0 errors on every verse in your range (run it on the whole range at the end).
- `pnpm vitest run` passes.
- `node pipeline/check/cards.ts` has no new errors.

## Report (plain English, short)
- Counts: verses with lines, and lines by kind.
- Every new addressee point, in full: heading and sentences, with each cite's segment and quote.
- Every line that touches creed or a prophet, in full.
- Candidates you skipped on purpose, one line each with the reason.
- Anything in the gate or schema that blocked a good line. Don't change the gate; report it.
