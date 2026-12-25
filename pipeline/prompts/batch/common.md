# Shared rules for every Tibyan content package

**The owner's rules, in order:**
1. **Ahl al-Sunna wal-Jama'a (Salaf creed) above everything.**
   - Never explain away an attribute of Allah: no «يده: قدرته», no مجاز for an attribute.
   - Keep the scholar's affirming words («بما يليق بجلاله»، «حقيقة»).
   - In a creed question, Ahl al-Sunna's position comes first.
   - A report from the books of the Jews and Christians never reads as fact (D47; spec K6).
   - Nothing may lessen a prophet's standing: wording about prophets follows the source exactly, with the source's own defence where it gives one.
2. **Never confuse the reader (D83).**
   - Reads right the first time; main point first; nothing that reads two ways.
   - Full book names, never short ones: «التفسير الميسر», «اليسير في اختصار تفسير ابن كثير», «المحرر في أسباب نزول القرآن».
   - No shorthand. No pronoun whose referent is outside the sentence.
3. **Plain Arabic, assume nothing (D75).** A technical word is explained the first time it appears, or replaced. Sentences ≤35 words. Lessons ≤60 words, views ≤80, eloquence one to three short sentences (D86).
4. **Every sentence is backed by its cites.** A cite is an exact quote from the verse's own source segments, or a same-surah segment where the book discusses this verse (D52). Check every quote with quote.ts. Add no fact, verdict or holder that no cite carries.
   - **Ibn Kathir:** only al-Yasir's abridgement (the `ibn-kathir:` segments), never the full text (D82).
   - **Committee brackets:** words in al-Yasir's [ ] and its opening «روى فلان / أخرج فلان» are the committee's, not Ibn Kathir's (`docs/yasir-method.md`). Never write «قال ابن كثير» for them.
   - **al-Samarra'i** is for wording only (D72, D74). A verse citing him needs his pass checker (`work/samarrai-pass.json`), so prefer not to add new al-Samarra'i cites.

**Where things are** (paths are in your worktree; run every command there, never in the main checkout `the repository`, never in another worktree):
- Verse files: `content/verses/{s}/{a}.json`. Intros: `content/surahs/{s}.json`. Sources: `content/sources/{s}/{a}.json`. People: `content/people.json`.
- Briefs: `pipeline/prompts/writer.md`, `plain.md`, `checker.md`. Read plain.md fully.
- Spec: `docs/knowledge-layer.md`. Decisions: `docs/adr/README.md` (what each D number means) (D45–D87).
- Check files: `../work/checks/{s}/{a}.json`. Keep each file's own indent (`2 if text.startswith('{\n  ') else 1`).
- **Environment, always:**
  ```
  export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26
  # the working folders sit beside the repo (../work, ../sources); set TIBYAN_WORK / TIBYAN_SOURCES to put them elsewhere
  ```
- **Tools:**
  - Gate: `nice -n 19 node pipeline/check/verse.ts <keys>`. An intro's key is `1:intro`.
  - Quote tool: `node pipeline/tools/quote.ts <s:a> <seg> "<phrase>"`.
  - Cards: `nice -n 19 node pipeline/check/cards.ts`. People: `nice -n 19 node pipeline/tools/people-check.ts`.
- **House JSON format:** `json.dumps(d,ensure_ascii=False,indent=1)+'\n'`.
- **Commit verses:** `REPO=<your worktree> pipeline/tools/commit-verses.sh "<subject>" <keys>`.
  - It refuses a verse whose check is not passing, and runs the gate and finalize.
  - Intros: run `node pipeline/check/finalize.ts 1:intro`, then `git -C <wt> add content/surahs/1.json` and commit.
  - Other files: `git -C <wt> add …` and commit.
  - Every commit message ends with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **Acceptance for every touched key:** the gate passes with 0 errors, and no warning you were asked to clear is left without a reason in your report.

**Hygiene:**
- Do the work yourself, without sub-agents or forks.
- Run heavy commands at `nice -n 19`, so the machine stays responsive.
- Run Python with `-I`.
- Never use `cd` and `git` in one command; use `git -C`.
- Never use bare `git stash`. Push nothing.
- Web fetches (Shamela only, when needed) use a generic User-Agent and send no personal details.
- **Log every change** in the verse's check file, under the list named in your brief, as `{where, old, new, why}`.
