# Decisions

Each record here is one decision that is hard to reverse, would surprise a newcomer, and was a real trade-off: what was decided and why, in a few sentences. The detailed content rules that follow from them are in the AI briefs (`pipeline/prompts/`) and the content check (`pipeline/check/`).

- [0001](0001-the-app-calls-no-ai.md): The app calls no AI: explanations are written in advance, checked, and shipped as files
- [0002](0002-the-verse-is-the-unit.md): The verse is the unit
- [0003](0003-every-sentence-rests-on-a-book.md): Every sentence rests on the exact words of a book
- [0004](0004-checks-decide-what-is-published.md): Automatic checks, not a human reviewer, decide what is published
- [0005](0005-every-source-follows-the-salaf.md): Every source follows the Salaf in creed
- [0006](0006-al-samarrai-for-word-choice-only.md): One exception: al-Samarra'i, for word choice only
- [0007](0007-allahs-attributes-are-affirmed.md): Allah's attributes are affirmed; a view that explains one away is not shown
- [0008](0008-ibn-kathir-only-through-al-yasir.md): Ibn Kathir only through «اليسير في اختصار تفسير ابن كثير»
- [0009](0009-a-hadith-needs-a-printed-source.md): A hadith is told only with a collection or grade that our books print
- [0010](0010-stories-and-what-the-quran-leaves-unnamed.md): Stories from the People of the Book, and what the Quran leaves unnamed
- [0011](0011-reasons-for-revelation-from-al-muharrar.md): Reasons for revelation come only from «المحرر في أسباب نزول القرآن»
- [0012](0012-a-reason-names-the-scholar.md): A reason for Allah's wording always names the scholar who gave it
- [0013](0013-plain-arabic.md): Plain Arabic for a reader who has studied nothing
- [0014](0014-arabic-only.md): Arabic only
- [0015](0015-rhetoric-names-from-a-closed-list.md): Rhetoric names come from a closed list, and none of them is «مجاز»
- [0016](0016-lists-and-cards-come-from-checked-content.md): The index's lists and cards come from the checked content
- [0017](0017-the-quran-text-is-never-typed.md): The Quran text is never typed
- [0018](0018-nothing-is-drawn-on-the-quran.md): Nothing is drawn on the Quran, and the verse is not coloured
- [0019](0019-red-means-this-explains.md): Red means only "this explains"
- [0020](0020-a-static-site-with-no-accounts.md): A static site that works offline, with no accounts and no server
- [0021](0021-under-60-kb-of-javascript.md): Under 60 KB of JavaScript for each main screen
- [0022](0022-licences.md): Code under MIT, the explanations under CC BY-ND, the books with their owners
- [0023](0023-links-are-marked-never-guessed.md): Links are marked by the writer, never guessed from the words
- [0024](0024-the-glossary-tells-the-checks.md): The glossary tells the checks which words are creed and which are field terms

## Decision numbers in the code

Comments and briefs cite decisions as `D` numbers (`D82`, `D47`). They come from the project's working log, kept outside this repository. This table says what each one cited here means, and which record covers it.

| Number | What it decided | Record |
|---|---|---|
| D3 | Each quote is tied to the verse words it explains, and those words are highlighted. | [0003](0003-every-sentence-rests-on-a-book.md) |
| D10 | Progress stays on the device, with export and import as a file. | [0020](0020-a-static-site-with-no-accounts.md) |
| D11 | A verse counts as understood when the reader taps «فهمتُها»; the reading place is saved by itself. | [0020](0020-a-static-site-with-no-accounts.md) |
| D12 | A verse without an explanation shows the books' texts and «لم يُعدّ الشرح بعد». | [0004](0004-checks-decide-what-is-published.md) |
| D13 | Recitation: Alafasy by default, a choice of reciters, and the word being recited highlighted. | the brief or code where it is cited |
| D15 | Tapping a hard word shows its meaning from the books on the Quran's rare words. | [0018](0018-nothing-is-drawn-on-the-quran.md) |
| D16 | Each verse has a section on its wording, without grammar terms. | [0012](0012-a-reason-names-the-scholar.md), [0015](0015-rhetoric-names-from-a-closed-list.md) |
| D17 | Each verse links to the verse before it and to the verses the scholars use to explain it. | the brief or code where it is cited |
| D18 | Rulings and lessons have their own section, and each names the scholar who drew it. | [0012](0012-a-reason-names-the-scholar.md) |
| D18a | The method page («كيف كُتب الشرح») lists every book, the AI's rules and the checks, built from the same settings the pipeline uses. | [0004](0004-checks-decide-what-is-published.md) |
| D20 | «تبيان» is a working name, kept in one settings file. | the brief or code where it is cited |
| D21 | What the AI may and may not do with the books' words. | [0003](0003-every-sentence-rests-on-a-book.md) |
| D21a | Another reading is shown only when it changes the meaning, marked «وفي قراءة أخرى». | the brief or code where it is cited |
| D22 | Simple standard Arabic, with no grammar. | [0013](0013-plain-arabic.md) |
| D23 | Religious terms are kept and can be tapped for a definition from the books. | [0003](0003-every-sentence-rests-on-a-book.md) |
| D25 | The summary comes first, then each point under a question heading. | the brief or code where it is cited |
| D26 | A disagreement names its views and their holders; a scholar's preference is shown as his; the summary never hides a disagreement. | [0003](0003-every-sentence-rests-on-a-book.md) |
| D28 | Allah's names and attributes are affirmed as they came. | [0007](0007-allahs-attributes-are-affirmed.md) |
| D29 | The verses on Allah's attributes are still explained, under extra rules and an extra check. | [0007](0007-allahs-attributes-are-affirmed.md) |
| D30 | Every source follows the Salaf in creed. | [0005](0005-every-source-follows-the-salaf.md) |
| D32 | Ibn Kathir is quoted through «اليسير في اختصار تفسير ابن كثير». | [0008](0008-ibn-kathir-only-through-al-yasir.md) |
| D34 | The checks a verse must pass before it is published. | [0004](0004-checks-decide-what-is-published.md) |
| D36 | Up to three writing attempts; after that, the books' texts only. | [0004](0004-checks-decide-what-is-published.md) |
| D37 | The Quran text is never typed or generated. | [0017](0017-the-quran-text-is-never-typed.md) |
| D40 | The quality bar: measured performance budgets. | [0021](0021-under-60-kb-of-javascript.md) |
| D41 | The repository holds only the product; research and downloaded books stay outside it. | the brief or code where it is cited |
| D42 | Books may be fetched from any public source; each download records its address, date and checksum, outside the repository. | the brief or code where it is cited |
| D45 | The books chosen for each role. | [0005](0005-every-source-follows-the-salaf.md) |
| D46 | When a hadith may be told. | [0009](0009-a-hadith-needs-a-printed-source.md) |
| D47 | Story details from the People of the Book. | [0010](0010-stories-and-what-the-quran-leaves-unnamed.md) |
| D48 | A term can be tapped only when one of the books defines it, and the definition quotes that book. | [0003](0003-every-sentence-rests-on-a-book.md) |
| D56 | Rulings from the first batches of al-Baqara: creed covers Allah's actions too; hadith attributed by a book to al-Bukhari or Muslim; views a book quotes from an excluded author; readings; «نزلت في»; names. | [0005](0005-every-source-follows-the-salaf.md), [0007](0007-allahs-attributes-are-affirmed.md), [0009](0009-a-hadith-needs-a-printed-source.md), [0011](0011-reasons-for-revelation-from-al-muharrar.md) |
| D57 | Ibn 'Uthaymin's text is taken verse by verse. | the brief or code where it is cited |
| D61 | A book's passage is filed under the verse it explains, not where the website put it. | [0002](0002-the-verse-is-the-unit.md) |
| D62 | Smaller content rules: a gloss that puts another word in place of an attribute is left out; Ibn Hajar and al-Nawawi are not named as holders. | [0005](0005-every-source-follows-the-salaf.md), [0007](0007-allahs-attributes-are-affirmed.md) |
| D63 | Ibn Hazm counts with the excluded authors; a reading that our books reject as not allowed is left out. | [0005](0005-every-source-follows-the-salaf.md) |
| D64 | Rhetoric names, and tags computed from the checked content. | [0015](0015-rhetoric-names-from-a-closed-list.md), [0016](0016-lists-and-cards-come-from-checked-content.md) |
| D66 | A Salaf reading that a verse speaks of something else is not explaining away. | [0007](0007-allahs-attributes-are-affirmed.md) |
| D67 | The explanation's style: one merged answer per point; names only where they carry meaning; «قال فلان:» only before his exact words. | [0012](0012-a-reason-names-the-scholar.md) |
| D68 | The layout of the explanation page: long verses fold to their questions; one source line per point; the AI line on every point. | the brief or code where it is cited |
| D69 | The editions of the books, and two narrow additions: Ibn 'Uthaymin's «التفسير» section and al-Shinqiti's «دفع إيهام الاضطراب عن آيات الكتاب». | [0005](0005-every-source-follows-the-salaf.md) |
| D71 | Withdrawn by D82 (quoting Ibn Kathir's full text for a hadith's collection). | [0008](0008-ibn-kathir-only-through-al-yasir.md) |
| D72 | al-Samarra'i's printed books, for points on the wording only. | [0006](0006-al-samarrai-for-word-choice-only.md) |
| D74 | Ibn 'Ashur, Abu Hayyan, al-Jurjani, al-Zarkashi, al-Suyuti and al-Alusi are excluded as well. | [0005](0005-every-source-follows-the-salaf.md) |
| D75 | Plain Arabic: assume the reader knows nothing. | [0013](0013-plain-arabic.md) |
| D79 | al-Harith al-A'war is weak and al-Furat b. al-Sa'ib abandoned: a report through either alone makes no one a holder. | [0009](0009-a-hadith-needs-a-printed-source.md) |
| D80 | Ibn 'Uthaymin's own reasoned positions in his «التفسير» section may be quoted. | [0005](0005-every-source-follows-the-salaf.md) |
| D81 | Ibrahim al-Nakha'i's reports from Ibn Mas'ud are accepted. | [0009](0009-a-hadith-needs-a-printed-source.md) |
| D82 | Nothing from Ibn Kathir's full text: only what al-Yasir prints. | [0008](0008-ibn-kathir-only-through-al-yasir.md) |
| D83 | Never confuse the reader. | [0013](0013-plain-arabic.md) |
| D85 | The index: its lists, cards, ruling topics and the list of verses that may seem to conflict. | [0010](0010-stories-and-what-the-quran-leaves-unnamed.md), [0011](0011-reasons-for-revelation-from-al-muharrar.md), [0016](0016-lists-and-cards-come-from-checked-content.md) |
| D86 | A point on the wording is one to three short sentences; the Ibn Kathir passages must equal what al-Yasir prints. | [0008](0008-ibn-kathir-only-through-al-yasir.md) |
| D88 | A reason for Allah's wording names the scholar who gave it. | [0012](0012-a-reason-names-the-scholar.md) |
| D92 | Rules are general: links are marked by the writer, never guessed; a check's fixed list is never the only guard. | [0023](0023-links-are-marked-never-guessed.md) |
| D93 | No word on al-Samarra'i's creed, either way. | [0006](0006-al-samarrai-for-word-choice-only.md) |
| D98 | The logo's red vowel dots at every size, the app icons and the browser tab included; one ink (al-Khalil's strokes) only where colour is impossible. | `docs/design.md`, «The name and the logo» |
| D99 | The groups list holds every group the verses name or speak to by religion or people (the believers and disbelievers included), plus the angels; a quality is not a group. Each surah gets an index audit by an outside AI before release. | `docs/knowledge-layer.md` §4.4, `docs/new-surah.md` step 6 |
| D100 | The arrow on a screen's bar does what the phone's Back does: back to the screen it was opened from, named after it, with no new history entry; a screen opened from outside the app goes to its parent. Lists come back open where they were; a card opened from another steps back to it on Back. | `src/lib/nav/back.ts`, `tests/e2e/back.spec.ts` |
