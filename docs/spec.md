# Tibyan («تِبْيَان»): product spec, v1

The working name can change at any time. It lives in `src/lib/config.ts`.

## What it is
Tibyan is a phone-first, installable web app for **understanding** the Quran verse by verse, in Arabic only, right to left.

The surah reads like a mushaf. Each verse opens an explanation written in simple Arabic by AI **only from named scholars' books**, with the scholars' original words right beneath it. It is free, for anyone.

## v1 scope
- **The whole mushaf** (604 pages) is readable and listenable in both views.
- **Explanations and originals** cover al-Fatiha and al-Baqara: pages 1–49, 293 verses.
- **Every other verse** shows «لم يُعدّ الشرح بعد» with the originals available for it (D12).

## Core rules (non-negotiable)
1. **The Quran text is never typed by hand.** It is always rendered from `content/quran/*`. In content, Quran words appear only as tokens such as `⟦2:3:1-4⟧`.
2. **Every AI sentence cites exact substrings of source segments.** Tapping a sentence highlights those substrings in the originals, and the verse words it explains in the verse.
3. **Every explanation says that its wording is AI's,** in one line: «الشرح بعبارة الذكاء الاصطناعي، أُخذ من كتب العلماء. اضغط أي جملة لترى نصّ الكتاب الذي أُخذت منه.» The books are named in each point's source line and on the method page.
4. **A verse with `status: "originals"`** shows only the originals, with a quiet note. An unprepared verse shows «لم يُعدّ الشرح بعد».
5. **All sources follow the Salaf's approach** (D30). The method page lists them, generated from `src/lib/content/books.ts`.

## Screens and behaviour

### Reader (the main screen)
- **Two views with a switch, remembered between visits:**
  - **Flowing:** verses flow as continuous text in the **Digital Khatt** font, with verse-end markers. A surah header and basmala sit between surahs.
  - **Page:** the real 1441 AH Madinah page, with 15 lines drawn with that page's **QCF V4** font (`/fonts/qcf-v4/colrv1/p{N}.woff2`; Firefox in dark mode uses `ot-svg/dark`). Lines missing from `page-{N}.json` are the surah-name banner and the basmala; draw those yourself.
- **Navigation:** by surah, juz', hizb and page; swipe or arrow keys between pages; tap a verse number to jump.
- **The reading position is saved automatically** (D11).
- **Tapping a verse** opens its **explanation**. On phones it is its own page (route `/{s}/{a}`), and Back returns to the mushaf at the same spot, as in Quran.com Study Mode. On wide screens it is a side panel next to the mushaf that follows the verse being read or played. Short layers (word card, term card, reciter picker) are dialogs or popovers that Back closes.
- **Tapping a hard word** (in either view) opens a popover with the gloss, verbatim, and the book's name. A word that is both a hard word and a term shows both in one popover.
- **Highlighting:** words a selected sentence explains get a background and underline. The word being recited gets a distinct, calm highlight. Letters are never coloured; the page fonts keep their own colours.

### Explanation panel (order)
1. The verse, the row of hard words under it («معاني الكلمات»), and the AI line.
2. **«صلتها بما قبلها»**: the link to the previous verse; then **«الخلاصة»**: the summary sentences.
3. **«تفصيل المعاني»**: the points, each under its question heading (`q`).
   - **Disagreement points** show «للعلماء فيها أكثر من قول», then each view with its holders. A scholar's own preference is shown as his, e.g. «واختاره الطبري».
   - **Reading points** («وفي قراءة أخرى») are clearly marked as not the reading you recite.
4. **«ما استنبطه العلماء من الآية»**: rulings and lessons, each naming the scholar who drew it (ADR 0012).
5. **«ما قاله العلماء في ألفاظ الآية»**: points on the wording, each naming the scholar (ADR 0012). Hidden when empty.
6. **«آيات استشهد بها العلماء»**: the verses the scholars use to explain this one (a verse of the same meaning, or one cited as evidence or an example; each note says which), as chips that open the linked verse in place, with a back control.
7. **«نصوص الكتب»**: one collapsible block per book, showing the author, the book, and «ج/ص» (volume/page). Cited spans are marked faintly. The spans of the tapped sentence are strongly highlighted and scrolled into view.
8. The **«فهمتُها»** button, which can be undone, and the bookmark toggle.

**Terms:** `⟦t:id⟧…⟦/t⟧` renders as a tappable term, and its popover shows the definition sentences with their sources.

### Audio
- **The player:** play/pause, previous and next verse, a reciter picker (from `content/audio/reciters.json`; the default is 7, العفاسي), speed (0.75–1.5), and follow mode (auto-scroll and auto-turn pages).
- **Word highlighting** comes from the word timings. A reciter with `wordTimings: false` highlights the verse only.
- **Media Session:** title, artist and artwork, with lock-screen controls.
- **Audio keeps playing while navigating** (client-side routing; the player is in the root layout).

### Other screens
- **Home:**
  - "Continue reading";
  - progress per surah and for the whole Quran (verses marked «فهمتُها»);
  - bookmarks;
  - the surah list.
- **Search:**
  - verse text, diacritic-insensitive (normalise as in `src/lib/text/normalise.ts`);
  - surah names;
  - results open the verse.
- **Settings:**
  - theme (system, light, dark);
  - text size;
  - view;
  - tajweed colours (off by default);
  - recitation: reciter and speed;
  - reading offline;
  - export and import of progress (JSON).
- **«كيف كُتب الشرح»** (the method page): generated from `books.ts` and the rules. It lists every book (author, death date, edition, role), what the AI may and may not do, the checks, and what failure and unprepared verses look like.

## Data (all static JSON, built by `pipeline/`)

| Path | What |
|---|---|
| `content/quran/surah-{s}.json` | `{s, verses:[{key,s,a,id,page,words:[{p,dk,t,g,page,line,end?}]}]}`, where `dk` is the Digital Khatt text, `t` the KFGQPC Hafs text and `g` the QCF glyph |
| `content/quran/page-{p}.json` | `{page, lines:[{line, words:[{key,p}]}]}` |
| `content/quran/meta.json` | surah names, revelation type, verse counts, juz/hizb/page starts |
| `content/verses/{s}/{a}.json` | `VerseContent` (see `src/lib/content/schema.ts`) |
| `content/sources/{s}/{a}.json` | `VerseSources`: verbatim segments with book, vol and page |
| `content/surahs/{s}.json` | the surah introduction: the same `Point[]` format and rules |
| `content/audio/reciters.json`, `content/audio/{id}/{s}.json` | the mp3 URL, plus verse and word timings in ms (`words: [pos, from, to]`) |

Content is served from `/content/…` and cached by the service worker.

## Quality bar (D40)

**Budgets**, checked by the browser tests (`tests/e2e/budgets.spec.ts`) on a throttled mid-range phone profile. CI skips the timing budgets, because shared machines are too noisy to time; the bytes do not depend on the machine, so CI checks them on every push (`tests/e2e/first-load.spec.ts`):
- LCP ≤ 1.8 s on a repeat visit (the installed app)
- INP ≤ 100 ms
- CLS ≤ 0.02
- First-load JS ≤ 60 KB gzip; CSS ≤ 20 KB gzip
- Word highlighting during audio drops no frames: it is O(1) DOM work per word, with no layout thrash.

**Accessibility:** WCAG 2.2 AA, touch targets ≥ 44 px, and both themes meeting contrast. Reduced motion is respected, text works at 200%, and screen readers get sensible labels (verse reference and section names).

**Offline:** the app shell is precached, and opened pages, content and fonts are cached at runtime. The interface makes it clear when something isn't available offline.

**No layout shift** when fonts load: reserve the line boxes and swap invisibly.

## Stack
The reasons behind the main choices are in [docs/adr/](adr/README.md).
- **SvelteKit 3 + Svelte 5** with `adapter-static`: prerender what's static, with an SPA fallback.
- **Vite 8**, TypeScript 7.1, Node 26 and pnpm 12.
- Vanilla CSS with tokens, logical properties and `light-dark()`.
- IndexedDB directly, without a library, for user data (ADR 0021).
- A hand-written service worker.
- Vitest and Playwright (Chromium and WebKit, mobile profiles).
