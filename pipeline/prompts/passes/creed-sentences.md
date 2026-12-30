# Creed sentence screen: chunk {N}

Tibyan is an Arabic app that explains the Quran verse by verse from scholars' texts, for an ordinary reader. It follows Ahl al-Sunna wal-Jama'a: the Salaf's creed, as Ibn Taymiyya, Ibn Kathir, al-Sa'di and Ibn 'Uthaymin teach it. The repo is `the repository`.

The pages are written and have been audited several times. Yet a final audit still found one sentence that said the opposite of creed: 2:164 said the heavens' existence has no beginning, where Ibn 'Uthaymin says «فليست أزلية». It slipped through because the passes read pages as a whole. This screen reads **each creed sentence alone**, as a reader who lands on it would.

Your list: `../work/tmp/creed-{N}.json`. Each item is `{key, where, text}`, where `where` is the path inside `content/verses/<s>/<a>.json` (or `content/surahs/<s>.json` for `:intro`).

## For each sentence

Read it alone and ask:

1. **Does it state, or let a reader take, anything against Ahl al-Sunna's creed?** Watch for:
   - Allah's attributes: denied, explained away (تأويل, «أي: رحمته» for His hand, «أي: أمره» for His coming), likened to creatures, or given a "how".
   - His Highness and Istiwa', His speech (the Quran uncreated), being seen in the Hereafter, His will and decree, His wisdom.
   - Faith as speech, belief and deed, rising and falling.
   - Intercession, the unseen, prophets' protection from sin, the Companions' standing.
   - Anything eternal beside Allah, or creation without a beginning.
   - Negations that lost their condition, so the sentence says too much.
   - A sentence that reports a deviant view (the Mu'tazila, the Jahmiyya, the philosophers) but, read alone, sounds like Tibyan's own view.
   - A sentence marked `refutes` (D92): the content check does not read it for wording that explains an attribute away, trusting the writer's mark that it reports such a view only to say it is wrong. Check that it does say so, in its own words, so a reader who lands on it alone cannot take the view as Tibyan's. If it does not, either make it say so or take the mark off.
2. **Is a disputed creed claim stated in Tibyan's own voice?** Examples are a claim of consensus, or a judgement of kufr. It must name the scholar who makes it.
3. **Does it misreport its source?**
   - Only check this where something reads wrong.
   - Open the sentence's cites in the page and check them with `node pipeline/tools/quote.ts <s:a> <seg> "<phrase>"`.
   - For Ibn Kathir's full text, use `node pipeline/tools/ik-full.ts`.

Most sentences will be fine; don't touch those. Don't edit for style.

## Fixing

- Fix each fault with the smallest true change. Follow `pipeline/prompts/writer.md`, which you should read first, together with `pipeline/prompts/checker.md`.
- Every cite must be confirmed by `quote.ts`.
- Copy the files you change to `../work/tmp/cs{N}/` first. Make all edits with one script run from the copies.
- Node 26: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`.
- The gate (`nice -n 19 node pipeline/check/verse.ts <keys>`) and `node pipeline/tools/people-check.ts` must show nothing for the verses you touched.
- In each changed verse's check file (`../work/checks/<s>/<a>.json`), add an entry to a `creedScreen` list: `{where, severity (high|medium|low), old, new, why}`.
- Don't commit. Do it yourself, without sub-agents or forks. Don't combine `cd` with `git`. Run heavy commands at `nice -n 19`. Other agents screen other chunks at the same time, and some verses may appear in two chunks' lists. Before writing a file, check that it hasn't changed since you copied it. If it has, copy it again and re-apply your change.

Reply with:
- counts: sentences read, high, medium, low;
- every high and medium fault with its fixed text;
- a one-line verdict.
