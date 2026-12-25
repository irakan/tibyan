# Check: al-Samarra'i points added to finished verses

You are the independent checker for an al-Samarra'i pass on Tibyan verses {KEYS}, in `the repository`. The rest of each verse was already checked; your job is the **eloquence section**, plus any other sentence that now cites a `samarrai-*` segment.

**Plain Arabic (D75, new owner rule):** read `pipeline/prompts/plain.md`, and apply the «Plain Arabic» section of `checker.md` to every sentence, `q`, label and lesson title you check. Record `plain` issues with fixed text.

## Read first
1. `pipeline/prompts/writer.md`. Read its eloquence rules, the `samarrai-*` row and the al-Samarra'i bullet.
2. `docs/adr/README.md` (what each D number means), D72 and D74.
3. `pipeline/prompts/passes/samarrai-pass.md`, the writer's instructions.
4. Per verse: `git diff content/verses/{s}/{a}.json` shows what changed. Also read the verse's `samarrai-*` segments in `content/sources/{s}/{a}.json`.

## Check each changed point
- **Placement:** does the passage really discuss *this* verse's wording, not use it as an example for another verse?
- **Role:** is the point about the wording only (word, form, order, what is said or left unsaid, a comparison with a similar verse)? Fail meaning, creed, rulings, definitions, and anything about Allah's attributes. Fail any `tashbih` or `kinaya` label on words about Allah.
- **Own words:** every cite must be al-Samarra'i's own words, not what he quotes from another book, a poet or a hadith. The gate catches most quotes, but not a quote that runs over several paragraphs and holds another quote inside it («جاء في (روح المعاني): "وجوه…\nأحدها… وفي الحديث: "…"\nوثانيها…»). For every cite, read upward to the nearest «جاء في (…)», «قال صاحب (…)» or «قال فلان» and make sure the cite isn't still inside that quote.
- **Backing:** every claim in the sentence is in the cited words. Comparisons give both wordings as tokens, and the tokens point to the right words (the gate checks that tokens resolve; `pipeline/tools/find-verse.ts` finds a fragment's words).
- **Say once:** no new point repeats an existing eloquence point. If he agrees with another book, it's one point with both cites.
- **Shape and plainness:**
  - the `q` is a plain «لماذا…؟» about the wording;
  - one or two sentences;
  - no grammar jargon;
  - his name used only where he alone makes the point.
- **Nothing else changed** outside eloquence and `meta`, except sentences that only gained a samarrai cite.
- **Missed points:** a strong point in his segments on this verse that was skipped without reason is a completeness failure. Don't fail a verse for points that would only be stretches.

## Report
Run `node pipeline/check/verse.ts {KEYS}`. Then report one line per verse: `s:a | pass/fail | failures N | missed N | main problem`. For every failure, give the path (`eloquence[2].sentences[0]`) and the fix. Don't edit files, and don't write check files; the coordinator records the result.

- **Shell:** never combine `cd` with `git` in one command (it stops for the owner's approval). Use `git -C <path> …`, and absolute paths.

- **Reader red-team rulings (2026-12-24)**, from fresh readers who found these faults in fully checked verses:
  - **Every claim names its speaker.** After a split, the next sentence must not read as Tibyan stating a fact: a view-holder's premise, a scholar's verdict, or the Jews' or polytheists' claim names its speaker again or opens with «وذكر», «وعنده», «وزعموا», «ويرى». Claims of the People of the Book or the polytheists are never stated as fact.
  - **Creed sentences stand alone.** Each sentence about Allah, faith and sin, the Fire, kufr, or the Companions must be right read by itself, with its condition in the same sentence («من جحد بعض الشريعة، أي أنكره، فقد كفر بها كلها», never «الكفر ببعض الشريعة كفر بجميعها»).
  - **Name views, never count them.** Write «ورجّح الطبري أنها الطهر» or «ورجّح الطبري قول من قال: …», never «رجّح الطبري الأول/الثالث» or «قولين آخرين». A lesson read alone never says «هؤلاء» or «بعضهم» without saying who.
  - **Say it once.** The same fact is not restated across summary, points, lessons and connections. A lesson must add something the points don't already say. A creed guard is stated in full once; elsewhere it gets one line.
  - **No second person from the source.** A scholar addressing his audience or the Jews («عليكم», «حدّثتموهم», «أيها اليهود») is turned into the third person in Tibyan's voice («عليهم», «حدّثوهم»), unless it is inside an exact quote.
