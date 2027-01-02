# Writing the next surah

How al-Fatiha and al-Baqara were made, step by step, so the work can go on from a fresh clone. Each step names its
command; the rules themselves are in `pipeline/prompts/writer.md` and `checker.md`, and the content check enforces
them.

## Setup

Node 26 and pnpm (`corepack enable`), then `pnpm install`. The pipeline keeps its working folders beside the
checkout, not in it (`pipeline/lib/paths.ts`): `../sources` for the downloaded books and `../work` for checker
verdicts and drafts. Set `TIBYAN_SOURCES` and `TIBYAN_WORK` to put them elsewhere. The al-Yasir step also needs
Tesseract 5 with the Arabic `tessdata_best` model.

## Steps for surah `S`

1. **Get the books** (into `../sources`):
   ```sh
   node pipeline/fetch/tafsirapp.ts --surahs S tabari saadi muyassar mukhtasar ibn-uthaymeen adwaa-albayan ibn-katheer almuyassar-ghareeb
   node pipeline/fetch/quranpedia.ts tafsir-book-3 tafsir-book-4 tafsir-book-32 tafsir-book-136 tafsir-book-27804 asbab-book-460 meanings
   node pipeline/fetch/shamela.ts 544 69-1347
   node pipeline/fetch/shamela.ts 95559 191-296
   node pipeline/fetch/shamela.ts 18102 8-10
   node pipeline/fetch/audio.ts S
   ```
   al-Yasir («اليسير في اختصار تفسير ابن كثير») comes from its PDF, rendered and read by OCR with
   `pipeline/py/render_pages.py` and `pipeline/py/ocr_pages.sh`.
2. **Cut the books into each verse's texts** (`content/sources/S/`):
   ```sh
   node pipeline/build/sources.ts S
   node pipeline/build/ibn-kathir.ts 1 2 S
   node pipeline/build/hardwords.ts S
   node pipeline/build/samarrai.ts S     # only once al-Samarra'i's index for S exists
   node pipeline/check/quotes.ts --near  # the books' Quran quotations against the mushaf
   ```
   Each quotation the last command lists is a slip, which goes in `pipeline/build/quote-fixes.json` (the builds above
   correct it; `node pipeline/tools/apply-quote-fixes.ts` corrects the texts already built), or a difference the author
   meant, such as a reading he names, which goes with its reason in `pipeline/check/quotes-allow.json`.
3. **Write**, a few verses per batch: an AI writer with `pipeline/prompts/batch/writer-batch.md` (fill in the
   verses), which builds on `writer.md`, `plain.md` and `batch/common.md`. The surah's introduction uses
   `pipeline/prompts/intro.md`.
4. **Check by script** until every verse passes: `node pipeline/check/verse.ts S:1 S:2 …`.
5. **Check by a second AI**, which did not write the text: `pipeline/prompts/batch/checker-batch.md`. It writes
   `../work/checks/S/{a}.json`. The writer fixes what it finds, up to three rounds.
6. **The passes** that gave surahs 1 and 2 their quality: plain Arabic, al-Samarra'i's wording points, the creed
   and quote checks, a reader red team, and the knowledge layer (reasons for revelation, topics, who is meant,
   lists, cards). Their briefs, as used for surahs 1 and 2, are in `pipeline/prompts/passes/`; the knowledge layer's
   rules are in `docs/knowledge-layer.md`. Any pass that rewords sentences or changes their cites ends with
   two checks again, on every sentence it changed (`git diff` since the pass began), each by an AI that did not make
   the change: the creed check, and the backing check (`pipeline/prompts/checker.md`, Check 1: the quotes under the
   sentence say what it says). The gate cannot see a qualifier dropped. In surah 2
   a reworded summary lost «من أشرك بالله» and read as if a Muslim who dies with a major sin stays in the Fire forever
   (2:81); only reading it against the book caught it. Last, every sentence on creed or a grave ruling is read against the
   settled positions of the books of creed named on the method page (`creed-books.md`; their words and pages are
   gathered in `../research/creed-reference.md`). The lists read marks and fields only, never words (D92, ADR 0023), so the
   lists pass also fills: on each person's (kind `quran`) and group's card, `named`, the verses and words
   where the Quran names it (`cards.ts` warns of an alias it finds in a finished verse that `named` does not list);
   `against` on every point that reconciles two texts; `compares` on every wording point that compares its verse's words with another verse's; `lists: ['virtue']` on the introduction's «ما ورد في فضلها؟»;
   and, on a point about why a verse ends with one of Allah's names, `device: ['khatm']` (wording points) or
   `lists: ['names']` (other points). An `asked` who line gives the words of the question. Then
   `node pipeline/tools/people-check.ts`, `node pipeline/check/cards.ts` and `node pipeline/check/definitions.ts`.
   **Last, the index audit** (D99): AIs that wrote none of it build every list (`buildLists`, as
   `tests/unit/knowledge-lists.test.ts` does) and read each one against the surah's verses and books. They look for a row
   the list's name does not promise, a verse it promises that is missing, a group, person or place the verses speak
   of that has no card (`docs/knowledge-layer.md` §4.4), and a list name or group title that does not read on its own.
   The checks cannot do this: they test the marks that exist, never a mark or a card that should exist and does not.
   Surah 2 had this audit only after release, and it found the believers and the disbelievers with no group card.
7. **Finalize and commit** each verse: `pipeline/tools/commit-verses.sh "<subject>" S:1 S:2 …`. It refuses a verse
   the second AI has not passed or the script check fails.
8. **Release:** set `releasedSurahs` in `src/lib/config.ts`, then update the progress in the README (its test,
   `tests/unit/readme.test.ts`, says what to write) and the places the browser tests and the app name the
   released surahs. A push to `main` that passes every check publishes the site.

## The index

«الفهرس» is built from the finished verse files when the site is built, not from `releasedSurahs`: every finished
verse on `main` appears in it and on its own page. Writing gives it the questions and the names of the rhetorical
devices; the rest (reasons for revelation, topics, who is meant, the lists and the cards) comes only from the passes
in step 6. So write a surah on its own branch, and merge it into `main` in one go, after step 6 and the release
step: every push to `main` publishes the site.

Where a batch brief and `writer.md` disagree, `writer.md` wins: the batch briefs carry rulings made along the way.

## Known gaps before surah 3 (Al Imran)

These were built for surahs 1 and 2 only, and need work first:

- **Ibn 'Uthaymin:** the editions used (Quranpedia 27804, Shamela 544) do not cover Al Imran. A new edition, and its
  entry in `src/lib/content/books.ts` and `pipeline/build/sources.ts`, are needed.
- **al-Muharrar and al-Mukhtasar pages:** the Shamela pages in step 1 (books 95559 and 18102) cover surahs 1 and 2.
  Fetch the surah's pages the same way, their page ids from each book's table of contents on Shamela: a line not
  found there gets no page.
- **al-Yasir:** the OCR covers its pages to 320, and its hadith sources and print fixes
  (`pipeline/build/yasir-takhrij.json`, `yasir-print.json`) were typed by hand from the page images up to page 307.
  Al Imran needs the same for its pages. `pipeline/check/yasir-print.ts` and `pipeline/build/ibn-kathir.ts` also
  assume surahs 1 and 2 in places.
- **al-Samarra'i:** his passages were found by reading his books' scans; the index for Al Imran is to be made the
  same way. Without it, skip `samarrai.ts`: it stops rather than drop his passages.
- **The names list's two exceptions** (`NOT_HIS` in `src/lib/content/lists.ts`): 44:49 and 100:7 end in words that
  are names of Allah but are not said of Him there. They were set aside from the wording alone; before surahs 44 and 100
  are written, each needs the scholars' words for it, quoted in its verse, and the list's comment pointed at them.
- **The raw downloads are not in the repository** (they are large, and others own them). Everything in step 1
  downloads again; only the hand-made files above cannot.
