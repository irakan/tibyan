# Contributing to Tibyan

Thank you for helping. Corrections to the content are the most valuable contribution of all.

## Reporting a mistake

Open an issue with:
- the verse (for example «البقرة ٢٥٥»);
- the sentence you think is wrong;
- why, ideally with the book and page that show it.

## The content rules

Every change to `content/` must keep these rules. The content check enforces most of them, and a change that fails
it is not accepted.

1. **Creed:** every source follows the way of the Salaf, Ahl al-Sunna wa al-Jama'a. Books by Ash'ari or Mu'tazili
   authors are not used, with one exception: Fadil al-Samarra'i's books, used only for the choice of words.
2. **Every sentence is backed by the books:** it carries citations, and each citation is the book's exact words,
   found in `content/sources/`. Nothing is added from memory.
3. **A scholar's reasoning is his:** a reason, a wisdom or a deduction names the scholar who gave it and keeps his
   hedges. The app never claims to know why Allah said something.
4. **Plain Arabic:** the reader is an adult who reads Arabic and has studied nothing. No unexplained term, no
   shorthand, nothing that can be read two ways. A book is named by its full title.

Check a verse after changing it:

```sh
node pipeline/check/verse.ts 2:255
node pipeline/check/cards.ts
```

Two parts of the content check need the raw book files, which are not in this repository: the comparison of Ibn
Kathir's text with the printed pages of «اليسير في اختصار تفسير ابن كثير», and settling one rule about weak chains of
narration. Without those files the check says which parts it skipped, and the maintainers run them in full before a
change is merged.

## Code changes

Before opening a pull request, run:

```sh
pnpm check && pnpm lint && pnpm test
pnpm test:e2e
```

The browser tests include performance budgets: the first load of each main screen stays under 60 KB of compressed
JavaScript. A change that breaks a budget needs a reason.

## Using AI

Tibyan itself is built with AI: the explanations are worded by AI from the books, and the code was written with AI
coding agents. AI help in contributions is welcome, on three conditions:

1. **Say so.** Name the tool in the pull request description, and add an `Assisted-by: <tool>` line to the commit
   message.
2. **A person checks it.** You have read every line you submit, understand it, and have run the checks above. Don't
   open pull requests or reply to reviews with unreviewed AI output.
3. **The content rules don't bend.** An AI-written sentence is held to the same rules as any other: every sentence is
   backed by the exact words of its book, and the content check must pass.

AI agents working in this repository should read [AGENTS.md](AGENTS.md). How a surah is written, from the
books to the release, is in [docs/new-surah.md](docs/new-surah.md). The project's own words are defined in
[GLOSSARY.md](GLOSSARY.md), and the reasons behind its main choices are in [docs/adr/](docs/adr/README.md).

## Licence of contributions

Code you contribute is licensed under [MIT](LICENSE). Changes to the explanations are licensed under
[CC BY-ND 4.0](LICENSE-CONTENT.md).
