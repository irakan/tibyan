# AGENTS.md

Tibyan is an Arabic web app (SvelteKit, static) that gathers what the scholars said about each verse, across their books, into one plain explanation worded by AI, with every sentence tied to the exact words of its book.

Node 26 and pnpm (`corepack enable`).

```sh
pnpm check && pnpm lint && pnpm test   # types, lint and format, unit tests
pnpm test:e2e                          # browser tests
node pipeline/check/verse.ts 2:255     # the content check for one verse
```

- **Before changing anything under `content/`:** read `pipeline/prompts/writer.md` (the content rules) and run the
  content check on every verse you touched. Quran words in content are references to `content/quran/`, never typed.
- **The project's words**, such as segment, cite, holder and wording point: `GLOSSARY.md`.
- **Why things are the way they are**, and what a `D` number in a comment means: `docs/adr/README.md`.
- **How the pieces fit:** `docs/architecture.md`.
- **Writing the next surah,** from the books to the release: `docs/new-surah.md`.
- **In a pull request,** say that an AI agent made the change, and which one.
