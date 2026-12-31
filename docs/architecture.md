# How Tibyan works

Tibyan is a website that gathers what the scholars said about each verse, across their books, into one plain
explanation. The explanations are worded by AI ahead of time, only from those books, checked, and then shipped as plain
files; the app itself calls no AI and needs no server.

The big picture comes first, then three closer looks: how a sentence gets from a book into the app, the shape of a
verse's explanation, and what runs on the reader's device. At the end: what must never happen, and the stack.

## The big picture

```mermaid
flowchart LR
  reader(["Reader<br/>on a phone or a computer"])
  maintainer(["Maintainer"])

  subgraph outside["Sources"]
    books["Scholars' books<br/>tafsir.app, Quranpedia, al-Maktaba al-Shamila,<br/>scans of the printed books"]
    quran["The Quran<br/>King Fahd Complex text and pages (QUL),<br/>Quran.com fonts and recitation timings"]
  end

  subgraph tibyan["Tibyan"]
    pipeline["Content pipeline<br/>fetch, build, write, check<br/>(run by the maintainer)"]
    repo[("This repository<br/>the code and the checked content")]
    app["The app<br/>a static website"]
  end

  ai["AI model (Claude)<br/>one run writes, a separate run checks"]
  host["Static hosting<br/>(Cloudflare Workers)"]
  audio["QuranicAudio<br/>recitations"]

  maintainer --> pipeline
  books --> pipeline
  quran --> pipeline
  pipeline <--> ai
  pipeline --> repo
  repo -->|pnpm build| host
  host --> app
  reader --> app
  app -.->|recitation only| audio
```

The AI is used only while the content is made, on the maintainer's computer. What a reader gets is files: the app,
the Quran data and the checked explanations. The one thing the app fetches from elsewhere is the recitation audio.

## 1. From the books to the reader

Nothing reaches the reader unchecked. A sentence the checks refuse is never shown; the verse falls back to the
scholars' own texts.

```mermaid
flowchart TD
  subgraph S["1. The sources"]
    A["Book texts<br/>tafsir.app, Quranpedia, al-Maktaba al-Shamila,<br/>page images of the printed books"]
    Q["The Quran<br/>King Fahd Complex text and pages (QUL),<br/>fonts and recitation timings"]
  end
  A -->|"pipeline/fetch, pipeline/build"| SEG["content/sources/{s}/{a}.json<br/>each book's text for each verse"]
  Q -->|"pipeline/fetch, pipeline/build"| QD["content/quran/<br/>words, pages, fonts"]

  subgraph W["2. Writing (AI)"]
    WR["Writer model<br/>pipeline/prompts/writer.md, plain.md"] --> DR["Draft: content/verses/{s}/{a}.json<br/>every sentence carries its citations"]
  end
  SEG --> WR

  subgraph C["3. Checking"]
    DR --> G["Content check: pipeline/check/verse.ts<br/>schema, exact quotes, creed, naming, plain words"]
    DR --> CK["Checker model (a second AI)<br/>pipeline/prompts/checker.md: does each quote back its sentence?"]
    G --> F{"pipeline/check/finalize.ts<br/>both pass?"}
    CK --> F
  end

  F -->|yes| R["status: ready<br/>the explanation is published"]
  F -->|no| O["status: originals<br/>only the books' texts are shown"]

  R --> B["pnpm build<br/>a static site with a service worker"]
  O --> B
  QD --> B
  B --> U(["The reader's phone or browser"])
```

## 2. The shape of a verse's explanation

Each verse is one JSON file, `content/verses/{s}/{a}.json`; its contract is `src/lib/content/schema.ts`. The
smallest unit is the sentence, and every sentence points to the exact words of a book.

```mermaid
flowchart LR
  V["Verse<br/>content/verses/2/255.json"] --> SU["summary<br/>the meaning in a few sentences"]
  V --> P["points<br/>«تفصيل المعاني»: questions and answers"]
  V --> L["lessons<br/>«ما استنبطه العلماء من الآية»"]
  V --> E["eloquence<br/>«ما قاله العلماء في ألفاظ الآية»"]
  V --> X["links, hard words, occasion of revelation"]

  P --> VW["views<br/>where the scholars differ: each view with its holders"]
  P --> SN["sentences"]
  VW --> SN
  L --> SN
  E --> SN
  SU --> SN

  SN --> CI["cites<br/>{ seg, quote }"]
  CI --> SG["segment<br/>content/sources/2/255.json<br/>e.g. tabari:2:255"]
  CI -. "the quote must be found<br/>word for word in the segment" .-> SG
```

A sentence looks like this:

```json
{
  "text": "ذكر السعدي أنه ذكّرهم بذلك ليجعله دليلًا على أن عبادته وحده واجبة.",
  "cites": [{ "seg": "saadi:2:22", "quote": "ثم استدل على وجوب عبادته وحده بأنه ربكم الذي رباكم بأصناف النعم" }],
  "words": [4, 9]
}
```

This one is from the explanation of al-Baqara 21: the citation is al-Sa'di's own words, and `words` marks the verse
words the sentence explains, which light up when the sentence is tapped.

Quran words inside a sentence are never typed: they are tokens such as `⟦2:183:10-12⟧`, drawn from
`content/quran/` with the verse font.

## 3. On the reader's device

```mermaid
flowchart LR
  H["Static host<br/>(Cloudflare Workers)"] -->|"first visit"| SW["Service worker<br/>src/service-worker/"]
  SW --> C["Cache<br/>the app, fonts, the Quran,<br/>and each explanation once read"]
  C -->|"offline, or a repeat visit"| APP["The app<br/>SvelteKit, Svelte 5"]
  SW --> APP
  APP --> IDB["On the device only<br/>IndexedDB: bookmarks, «فهمتُها»<br/>localStorage: settings, reading place"]
  APP -. "only when a recitation plays" .-> AU["download.quranicaudio.com"]
```

- No accounts and no analytics: what the reader saves never leaves the device.
- The first load of each main screen stays under 60 KB of compressed JavaScript; a browser test counts it on every
  push (`tests/e2e/first-load.spec.ts`), and [ADR 0021](adr/0021-under-60-kb-of-javascript.md) says how it is kept.
- The hosting rules (which paths get the app, which get a real 404, the headers) are in [hosting.md](hosting.md).

## What must never happen

These are the project's invariants. Most are about something being absent, so the code alone will not show them.

- **The app never calls an AI, and never sends the reader's data anywhere.** Its only request outside its own site is
  the recitation audio ([0001](adr/0001-the-app-calls-no-ai.md), [0020](adr/0020-a-static-site-with-no-accounts.md)).
- **No Quran word is ever typed.** Content holds references to the Quran data, never its letters
  ([0017](adr/0017-the-quran-text-is-never-typed.md)).
- **No sentence reaches a reader without the exact words of its book behind it,** found by the content check and
  backed by the checker ([0003](adr/0003-every-sentence-rests-on-a-book.md),
  [0004](adr/0004-checks-decide-what-is-published.md)).
- **No excluded author is quoted or named** ([0005](adr/0005-every-source-follows-the-salaf.md)).
- **Nothing is drawn on the Quran text** ([0018](adr/0018-nothing-is-drawn-on-the-quran.md)).

## The stack

The exact versions are in `package.json`.

| Part | What we use | Why |
| --- | --- | --- |
| The app | SvelteKit with Svelte 5, built as a static site | prerendered pages and little JavaScript ([0021](adr/0021-under-60-kb-of-javascript.md)) |
| Language | TypeScript | the app and the pipeline share one set of types |
| Styles | Plain CSS with design tokens | nothing extra to download ([design.md](design.md)) |
| Offline | A service worker written by hand | full control over what is cached, at no cost in size |
| The reader's data | IndexedDB and localStorage, used directly | no library, no server ([0020](adr/0020-a-static-site-with-no-accounts.md)) |
| Checking data | valibot | every content file is checked against the schema |
| Build | Vite, pnpm, Node | |
| Tests | Vitest for units; Playwright for the browser, accessibility and performance budgets | |
| Lint and format | Oxlint and Prettier | |
| CI | GitHub Actions | the same checks on every pull request |
| Content pipeline | Node scripts in TypeScript; Tesseract OCR for the pages of «اليسير في اختصار تفسير ابن كثير» | |
| AI | Claude (Anthropic), run in Claude Code: one run writes, a separate run checks | used only while making the content ([0001](adr/0001-the-app-calls-no-ai.md)) |
| Hosting | Cloudflare Workers (static assets); Netlify or a VPS work too | ([hosting.md](hosting.md)) |
