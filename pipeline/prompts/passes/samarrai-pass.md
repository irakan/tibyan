# al-Samarra'i pass: add his wording points to finished verses

You are adding wording points from Dr. Fadil al-Samarra'i's books to Tibyan verse explanations that are already written and checked. Work in `the repository`. Your verses: {KEYS}.

**Plain Arabic (D75, new owner rule):** read `pipeline/prompts/plain.md` before you write a word. Everything in Tibyan's own voice is for a reader who has studied nothing: show the words, don't name the grammar; explain every term the first time; assume no name, story or other verse is known. The checker fails anything that breaks it.

## Read first, completely
1. `pipeline/prompts/writer.md`, the writer brief. Its rules on eloquence, `device` labels, voice, creed, tokens and citations all apply. Read the `samarrai-*` row and the al-Samarra'i bullet under eloquence twice.
2. `docs/adr/README.md` (what each D number means), D72 and D74.
3. For each verse:
   - its explanation, `content/verses/{s}/{a}.json`;
   - its sources, `content/sources/{s}/{a}.json`, especially every `samarrai-*` segment;
   - any saved lead in `../work/tmp/samarrai-leads/{s}-{a}.json`. Leads are drafts from earlier writers, not checked; use them only if they hold up.

## What to do, per verse
- **Find his points.** Read each `samarrai-*` segment on the verse. Keep a point only if it explains why *this* verse is worded as it is: the choice of a word, its form (definite or not, singular or plural, verb or noun), the order, what is said or left unsaid, or why it differs from a similar verse.
  - If the passage only quotes this verse as an example for another verse's point, skip it; it belongs to that verse.
  - Skip anything on meaning, creed, rulings, definitions, or Allah's attributes.
  - Skip anything he quotes from another book, a poet or a hadith; only his own words are cited.
- **Say it once.** If an existing eloquence point already makes the same point, add his cite to that point's sentence instead of writing a new one. Name him only where he alone makes the point («يرى السامرائي أن…»).
- **Write each new point in the brief's eloquence shape.**
  - `q`: a plain «لماذا…؟» question about the wording.
  - One or two sentences: the first answers, and the optional second gives his reason or evidence.
  - A `device` label from the brief's list, if one clearly fits.
  - Comparing two verses: both wordings appear as tokens; find the other verse with `pipeline/tools/find-verse.ts`.
  - Plain Arabic, no grammar jargon (see the brief).
  - Every sentence cites his exact words (three words or more, verbatim from the segment).
- **How many.** Add what is solid. A typical verse gets zero to three points from him. Don't stretch a passage to fill the section. Order eloquence points as the verse's words run.
- **Change nothing else.** Leave the other sections and `meta` alone; the coordinator re-runs finalize after the check.

## Lessons from the first batches (al-Fatiha, 2:1–2:8)
- **Quotes inside quotes.** He often quotes a long passage over several paragraphs («جاء في (روح المعاني): "وجوه…\nأحدها…\nوثانيها…»), sometimes with a hadith inside it. Before you cite a line, read upward to the nearest «جاء في (…)», «قال صاحب (…)» or «قال فلان» and make sure the line isn't still inside that quote. The gate catches most of these but not all.
- **Counts and statistics.** Leave out his word counts («ورد كذا مرة») unless you've verified them yourself against the Quran text with `pipeline/tools/find-verse.ts`. One of his counts in al-Baqara was wrong.
- **Creed by implication.** A wording contrast can carry a creed claim without saying it. For example, «the noun form means the covering was always there» implies the disbelievers were created unable to see, against the verses saying the seal punishes disbelief they chose. Before keeping a point, ask what it implies about Allah, His decree or people's choice. If that conflicts with the meaning points or with Ahl al-Sunna, cut it back to the bare wording contrast or drop it.
- **Mercy and the فعلان form.** Don't carry over his reading of الرحمن as «الحدوث والتجدد»; it is attribute content. The same applies to any form-based claim about one of Allah's names or attributes.
- **Hadith phrases** in his own prose («وفي الحديث…», «كما جاء في الصحيح…») stay out.
- **Duplicated or misplaced segments.** The same passage sometimes sits on several verses. Use it only at the verse it actually discusses, and list the others in your report.
- **Comparisons with another surah's wording** (al-Baqara vs Ya-Sin, vs Luqman) are in scope when he gives a reason for *this* verse's wording. Show both wordings as tokens.
- **Original files.** Before editing, copy the verse file to `../work/tmp/samarrai-backup/{s}-{a}.json`. Edit by script once; never re-run a script that appends points.

## Then
- Run `node pipeline/check/verse.ts {KEYS}` until every verse passes with no errors or warnings.
- Write JSON with `json.dumps(d, ensure_ascii=False, indent=1)` plus a trailing newline, as the other files are.
- Don't commit, build or run the test suite.
- Report one line per verse: `s:a | samarrai segments N | points added N | merged into existing N | skipped N`. Add a short list of anything odd: a misplaced segment, a creed concern, a quote that couldn't be made verbatim.

- **Shell:** never combine `cd` with `git` in one command (it stops for the owner's approval). Use `git -C <path> …`, and absolute paths.

- **Reader red-team rulings (2026-12-24)**, from fresh readers who found these faults in fully checked verses:
  - **Every claim names its speaker.** After a split, the next sentence must not read as Tibyan stating a fact: a view-holder's premise, a scholar's verdict, or the Jews' or polytheists' claim names its speaker again or opens with «وذكر», «وعنده», «وزعموا», «ويرى». Claims of the People of the Book or the polytheists are never stated as fact.
  - **Creed sentences stand alone.** Each sentence about Allah, faith and sin, the Fire, kufr, or the Companions must be right read by itself, with its condition in the same sentence («من جحد بعض الشريعة، أي أنكره، فقد كفر بها كلها», never «الكفر ببعض الشريعة كفر بجميعها»).
  - **Name views, never count them.** Write «ورجّح الطبري أنها الطهر» or «ورجّح الطبري قول من قال: …», never «رجّح الطبري الأول/الثالث» or «قولين آخرين». A lesson read alone never says «هؤلاء» or «بعضهم» without saying who.
  - **Say it once.** The same fact is not restated across summary, points, lessons and connections. A lesson must add something the points don't already say. A creed guard is stated in full once; elsewhere it gets one line.
  - **No second person from the source.** A scholar addressing his audience or the Jews («عليكم», «حدّثتموهم», «أيها اليهود») is turned into the third person in Tibyan's voice («عليهم», «حدّثوهم»), unless it is inside an exact quote.
