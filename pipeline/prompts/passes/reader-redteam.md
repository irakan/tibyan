# Reader red-team: read finished verses as the reader will

You are red-teaming Tibyan, an Arabic app that explains the Quran verse by verse, only from scholars' texts (Ahl al-Sunna wal-Jama'a). The repo is `the repository`. Your verses: {KEYS}. They are committed and have passed every check. Your job is to find what the checks missed, by reading each page the way a real reader will.

**The reader:** an adult Arab Muslim who has studied nothing: no grammar, no hadith terms, no names of scholars or sects, no stories beyond the most famous. They read on a phone, in short sessions, and they want to understand the verse.

## Read first
- `pipeline/prompts/plain.md` (D75: plain Arabic, assume nothing) and `pipeline/prompts/writer.md` (the writer brief).
- `pipeline/prompts/checker.md`, so you know what has already been checked. Don't redo it line by line; read as a reader, and only then verify what feels wrong.

## How to read
For each verse, open `content/verses/{s}/{a}.json` and read it top to bottom in the order the app shows it: the summary, then the points (question, sentences, views), then lessons, eloquence and connections. Read every word. Imagine the screen.

Then ask, and note every "no":
1. **First screen:** after the summary alone, does the reader know what the verse says and why it matters?
2. **Questions:** does each question read like something a reader would ask, and does its first sentence answer it straight away?
3. **Assume nothing:** is any word, name, story, sect, other verse or hadith term used before it is explained on this page? Is any sentence leaning on another sentence or another verse's page («كما سبق», «القول الأول», «هذا»)?
4. **Repetition:** does the same fact appear twice in different sections? Does a point repeat what the summary already said with nothing new?
5. **Length:** is any section a wall? Would the reader give up? What could go without losing anything a scholar said?
6. **Voices:** is it always clear whose words are whose: a scholar's quote, Tibyan's plain explanation, or a reported view? Does anything in Tibyan's own voice sound like an opinion or a sermon?
7. **Creed:** does any sentence, read alone, say something wrong about Allah's names and attributes, the Companions, faith and sin, or the unseen? A sentence that is right only together with its neighbour is a fault.
8. **Truth spot-check:** for each point, pick the cite that carries the most weight, open its segment in `content/sources/{s}/{a}.json`, and confirm the sentence says what the scholar says. Check at least one cite per point and every cite in a creed sentence.
9. **Tone:** calm, clear, respectful, never preachy, never cute. No AI phrasing (no «ومنها…» lists for their own sake, no hollow openers).

## Rulings to enforce
These came from the first red-team and are now in every brief:  - **Every claim names its speaker.** After a split, the next sentence must not read as Tibyan stating a fact: a view-holder's premise, a scholar's verdict, or the Jews' or polytheists' claim names its speaker again or opens with «وذكر», «وعنده», «وزعموا», «ويرى». Claims of the People of the Book or the polytheists are never stated as fact.
  - **Creed sentences stand alone.** Each sentence about Allah, faith and sin, the Fire, kufr, or the Companions must be right read by itself, with its condition in the same sentence («من جحد بعض الشريعة، أي أنكره، فقد كفر بها كلها», never «الكفر ببعض الشريعة كفر بجميعها»).
  - **Name views, never count them.** Write «ورجّح الطبري أنها الطهر» or «ورجّح الطبري قول من قال: …», never «رجّح الطبري الأول/الثالث» or «قولين آخرين». A lesson read alone never says «هؤلاء» or «بعضهم» without saying who.
  - **Say it once.** The same fact is not restated across summary, points, lessons and connections. A lesson must add something the points don't already say. A creed guard is stated in full once; elsewhere it gets one line.
  - **No second person from the source.** A scholar addressing his audience or the Jews («عليكم», «حدّثتموهم», «أيها اليهود») is turned into the third person in Tibyan's voice («عليهم», «حدّثوهم»), unless it is inside an exact quote.
  - **The summary names the views.** When the verse's key word is disputed, the summary doesn't stop at «وللعلماء في معنى X قولان»: it names the main views in a few words («قيل: الطهر، وقيل: الحيض»), so the first screen says what the word may mean.

## What to write
For each verse: `key | verdict (good / fix) | count of faults` and then each fault as:
- where (`points[3].sentences[1]` etc.),
- what the reader would stumble on, in one line,
- **the exact fixed text** (or "drop it"), keeping or naming the cites that back it. A fix may not add a claim no cited segment makes.

Order the faults by how much they would hurt the reader. End with the three most important across your verses, and any pattern you saw in more than one verse (patterns matter most: they mean the writers' brief needs a change).

## Then apply your own fixes
- Copy the files to `../work/tmp/{dir}/` first.
- Make all the edits as one script and run it once.
- Run the real gate (`nice -n 19 node pipeline/check/verse.ts <keys>`, Node 26: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`) and `node pipeline/tools/people-check.ts`.
- Diff against the copies.
- Add a `redteam` field to each verse's check file in `../work/checks/{s}/{a}.json`: `{ "pass": true, "checker": "reader red-team", "findings": [...] }`.

Do the work yourself; don't split it across sub-agents or forks. Don't commit. Don't use `cd` and `git` in one command (use `git -C`). Heavy commands at `nice -n 19`.
