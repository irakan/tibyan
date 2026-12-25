# Brief: mark what «اليسير» kept from Ibn Kathir

«اليسير في اختصار تفسير ابن كثير» (Dar Tafsir, 2021) abridges Ibn Kathir **in his own words**. The committee removed the chains, the weak hadith, repetition and most of the poetry, and added a few linking words in [square brackets] and takhrij notes.

We quote Ibn Kathir from a clean digital full text. Your job is to record, for the al-Yasir pages you're given, **which passages of the full text al-Yasir kept**, so we quote only those.

## Inputs
- **Page images:** `…/sources/al-yasir/pages/pNNNN.png`, PDF page numbers. Open each with the Read tool. The text is Arabic. Each verse or group of verses is printed first, usually in a heading or box, and then the commentary follows.
- **The full Ibn Kathir text** for a verse: `node pipeline/tools/ik-entry.ts 2:3 2:4`, run from the repo root after `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`.
  - The digital entries are split by verse, but imperfectly. An entry can start with the tail of the previous verse's commentary, and entry `2:1` also holds the surah's introduction (virtues of al-Baqara). Look in neighbouring entries when a passage isn't where you expect.

## What to produce
For every commentary passage on your pages, find the same words in the full text and record one item:
```json
{ "verse": "2:3", "entry": "2:3", "start": "<first 6–10 words, copied from the FULL TEXT>", "end": "<last 4–8 words, copied from the FULL TEXT>" }
```
- **`verse`** is the verse whose words the passage explains, from al-Yasir's own layout: the verse printed above the commentary, or the phrase the passage begins with. Use `intro:2` for the surah introduction before verse 1 (virtues, place of revelation), and `intro:1` for al-Fatiha's.
- **`entry`** is the digital entry where you found the words.
- **`start` and `end`** are copied **from the full text output**, not from the image, so they match. The span runs from start to end inclusive.
  - **Make a new item wherever al-Yasir skips something** (a chain, a weak hadith, a repeated report, poetry). One item must never swallow text al-Yasir dropped.
  - When al-Yasir keeps a hadith's wording but drops its chain, start the item after the chain, at the Companion or the wording.
- **Skip** al-Yasir's own additions: bracketed words and the takhrij notes («أخرجه…» added by the editors). These aren't Ibn Kathir's words.
- **Keep the order** in which the passages appear on the pages.
- If a passage really isn't in the digital text (an edition difference), record `{ "verse": "...", "missing": "<the al-Yasir words, as read from the image>" }` instead.

Write one JSON file per batch to `…/sources/al-yasir/kept/pNNNN-pMMMM.json`:
```json
{ "pages": "12-21", "items": [ ... ] }
```

Then **run `node pipeline/tools/yasir-validate.ts <your file>` and fix every problem until it prints «all spans found».** Common fixes: copy the anchors from the full-text output, not the image; shorten an anchor; move to the right entry.

## Quality
- **Completeness matters most.** Every commentary paragraph on your pages must be covered by an item, or by a `missing` record.
- **Exactness comes next.** Don't include anything al-Yasir dropped.
- At the end, report the verses covered, the item count, the missing count, and anything unusual: a page out of order, an unreadable scan, or a verse you couldn't place.
