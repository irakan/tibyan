# Creed and truth pass: {KEYS}

You are doing a final, focused read of committed verses of Tibyan, an Arabic app that explains the Quran verse by verse, only from scholars' texts (Ahl al-Sunna wal-Jama'a, the Salaf's creed). The repo is `the repository`. These pages have passed the gate, two checkers and one or two reader red-teams. In the latest round, red-teams still found faults that matter most: a creed sentence that dropped the source's limiting clause, a hadith given under the wrong collection or Companion, and a scholar's argument stated in Tibyan's own voice. Your job is to find what is left of exactly these. Don't restyle anything else.

Read `pipeline/prompts/writer.md` (rules) and `pipeline/prompts/checker.md` §3 (creed) first. Node 26: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`. Read a source with `node pipeline/tools/quote.ts <s:a> <book|seg> "<phrase>"` or open `content/sources/{s}/{a}.json`. Ibn Kathir's full text: `node pipeline/tools/ik-full.ts`.

## What to check, sentence by sentence

1. **Creed, clause by clause.** Check every sentence about Allah (names, attributes, acts, will, decree), faith and its parts, sin and kufr, intercession, the Fire and Paradise, the unseen, prophets and angels, and the Companions.
   - Open its cite and compare it clause by clause. A limiting clause in the source («إلا بإذن الله», «مما نسخه», «الذين يعذبون», «يوم القيامة», «من جحد», «لا يكفي لدخول الجنة», «على أحد القولين») must be in the same sentence.
   - The sentence must be right read alone, with no help from its neighbour.
   - No ta'wil: no effect for an attribute (الغضب→العقوبة), and no «استولى».
   - No ranking of the Companions or the prophets that the source doesn't make.
   - Nothing that could wrong the Prophet ﷺ.
2. **Hadith.** Check every hadith and every report from the Prophet ﷺ.
   - Is it told (words or gist)?
   - Is the collection named in the cited book, in the same sentence, with the Companion the book gives? A wording given as «عند مسلم» must be the wording the book attributes to Muslim.
   - If the cited book only says «وقد رواه مسلم» after a different wording, credit the wording to the book that gives it.
   - Is it weak by the book's own verdict? Then it doesn't stand as proof.
3. **Speaker.**
   - Every claim, verdict or argument names its speaker, including the sentence after a named one.
   - A disputed reading isn't stated as fact anywhere on the page when the points list it as one view.
   - Claims of the Jews, the Christians or the polytheists are never stated as fact.
   - A weak route names no one: al-'Awfi, Bishr→al-Dahhak, Juwaybir, «حُدِّثت عن», Ibn Jurayj→Ibn 'Abbas, Abu Bakr al-Hudhali, al-Harith al-A'war, al-Furat b. al-Sa'ib, and the others in writer.md. That holds for holders and for sentences, including «رُوي عن X»; write «ورُوي أن…» instead. Open the chain before you put any name back.
4. **Truth.** For each point, check its weightiest cite: does the sentence say what the scholar says, no more and no less? A scholar who rejects a view must not be shown backing it.

## Procedure

1. Copy each verse file to `../work/tmp/{dir}/` first.
2. Fix each fault with the smallest change that makes it true, with cites (`quote.ts` to confirm every new quote, verbatim). Make all edits with one script, run once from the copies.
3. Run the gate (`nice -n 19 node pipeline/check/verse.ts <keys>`) and `node pipeline/tools/people-check.ts`. Both must show nothing for your verses. Diff against the copies.
4. In `../work/checks/<s>/<a>.json`, add a `creedTruth` field: a list of `{where, kind (creed|hadith|speaker|truth), old, new, why}`. If a verse has no fault, set `creedTruth` to `[]`.
5. Don't commit. Do it yourself, without sub-agents or forks. Don't combine `cd` with `git`; use `git -C`. Run heavy commands at `nice -n 19`. Other agents edit other verses; touch only yours.

Reply briefly: a table (verse | creed | hadith | speaker | truth), the three most serious faults with the fixed text, and any pattern.
