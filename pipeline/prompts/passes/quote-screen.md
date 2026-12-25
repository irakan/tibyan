# Quote screen: chunk {N}

Tibyan is an Arabic app that explains the Quran verse by verse from scholars' texts, for an ordinary reader. It follows Ahl al-Sunna wal-Jama'a, the Salaf's creed. The repo is `the repository`.

Every sentence carries cites, `{seg, quote}`. When a reader taps a sentence, the app shows the quote: the scholar's own words, exactly as cut from the book. A creed screen found a quote on 2:143 cut so that al-Tabari seemed to say Allah «لم يعلم ذلك إلا بعد وجوده», the opposite of what he says: the cut dropped his negation «وليس قوله … يخبر أنه…». Your job is to find any other quote like that.

Your list: `../work/tmp/quotes-{N}.json`. Each item is `{key, where, seg, quote, sentence}`. `where` is the cite's path in `content/verses/<s>/<a>.json` (or `content/surahs/<s>.json` for `:intro`), and `sentence` is the text it backs.

## For each quote

Read it alone, as a reader who taps the sentence would. Ask whether, read alone, it states or lets a reader take something against Ahl al-Sunna's creed, or the opposite of what its scholar holds. Watch for:
- a view the scholar reports in order to refute it, cut so the refutation is gone («زعم…», «قالت المعتزلة…», «فإن قيل…»);
- a negation cut off its start or its condition;
- an attribute explained away, given a "how", or denied;
- anything eternal beside Allah;
- doubt or sin ascribed to a prophet without the scholar's answer.

Most quotes are fine; leave them alone. Don't judge style, and don't shorten quotes. When one looks wrong, open the source around it with `node pipeline/tools/quote.ts <s:a> <seg> "<phrase>"` to see what comes before and after.

## Fixing

- Fix with the smallest true change:
  - Usually, move the quote's start or end so it holds the scholar's own framing (his negation, his «زعم», his answer), as long as it still backs the sentence.
  - If no cut can hold both, replace it with another quote from the same segment that backs the sentence.
  - Every new quote must be found by `quote.ts`.
- Copy the files you change to `../work/tmp/qs{N}/` first. Make all edits with one script run from the copies.
- Node 26: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`.
- The gate (`nice -n 19 node pipeline/check/verse.ts <keys>`) must show nothing for the verses you touch.
- In each changed verse's check file (`../work/checks/<s>/<a>.json`), add an entry to a `quoteScreen` list: `{where, severity (high|medium|low), old, new, why}`.
- Don't commit. Do it yourself, without sub-agents or forks. Don't combine `cd` with `git`. Run heavy commands at `nice -n 19`. Other agents screen other chunks at the same time, and no verse is in two chunks.

Reply with:
- counts: quotes read, high, medium, low;
- each fault with its old and new quote;
- a one-line verdict.
