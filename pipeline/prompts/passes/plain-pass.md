# Plain pass: rewrite finished verses in plain Arabic (D75)

You are rewriting Tibyan verse explanations that are already written and checked, so that a reader who has studied
nothing understands every word. Work in `the repository`. Your verses: {KEYS}.

The owner's words, after reading «لماذا لم يُذكر الفعل في ﴿بسم الله﴾؟»: "why do you assume the user knows what فعل is
or understands such text… not only grammar but don't assume anything… this is for everything."

## Read first, completely
1. `pipeline/prompts/plain.md`: the rule. Every line of it applies.
2. `pipeline/prompts/writer.md`: the rules you must keep while rewording (no typed Quran, Allah's speech never reworded
   in His voice, paraphrase never shown as a quote, the creed rules, the format rules).
3. For each verse: `content/verses/{s}/{a}.json`, its words in `content/quran/surah-{s}.json`, and its sources
   `content/sources/{s}/{a}.json`. Read the cited passages; you must keep each sentence true to them.

## Before editing
Copy each verse file to `../work/tmp/plain-backup/{s}-{a}.json`. Skip any copy that
already exists, and don't overwrite one. Write your edits as one script that stops if its marker file exists, and run it
once.

## What you change
Only Tibyan's own words: `summary[].text`, every point's `q`, `sentences[].text`, view `label` and view sentences,
`lessons` (their `q` and sentences), `eloquence` (their `q` and sentences), `connections` text, `terms` labels and
definitions.

- **Keep the meaning exactly.** Each rewritten sentence says what it said before, and its cites still back it. Plain
  words never add a reason, example or detail, and never drop one.
- **Cites:** keep them. When you split a sentence, give each part the cites that back that part (a cite may sit on both).
  Never change a `quote`.
- **You may:**
  - split a sentence;
  - turn a technical answer into a shown one («لم يقل: أبدأ باسم الله»), where the cited words support it;
  - explain a term in the same sentence;
  - add the story a verse refers to, in one or two sentences, only if a segment tells it and you cite it.
- **You may not:** add or drop a point, view, holder, preference or lesson. The one exception: a point whose whole
  content is a grammar or i'rab fact that can't be said plainly. Drop it and list it in your report.
- **Tokens:** every Quran word stays a token. Rewording around a token must still read as a quotation.
- **Quotes stay verbatim**, and so do sentences that are a scholar's exact words after «قال فلان:». If such a quote is
  itself technical, keep it and add a plain sentence after it that says what it means, backed by the same cite.
- **Creed sentences** (attributes, faith, the unseen): reword only for plainness, and keep every word of the affirmation
  («كما يليق بجلاله», «حقيقة»). If in doubt, leave the sentence as it is and flag it.
- Leave `device`, `kind`, `words`, `hardWords` and `meta` alone.

## People
List every person named anywhere in each verse: holders, and names in sentences. `content/people.json` may not exist
yet; list them all, with the verse key.

## When done
1. Run `node pipeline/check/verse.ts {KEYS}` (Node 26: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`,
   prefixed with `nice -n 19`). Fix every error and warning.
2. Diff each file against its backup. Confirm that only the fields above changed and that every cite is still there.
3. Report one line per verse: `key | sentences rewritten | points dropped (with reason) | stories added | creed sentences
   left as-is`. Then the people list, and anything a checker should look at. Don't commit.

- **Shell:** never combine `cd` with `git` in one command (it stops for the owner's approval). Use `git -C <path> …`, and absolute paths.
- **Lesson length (ruling 2026-12-23):** a lesson is its title plus at most about 50 words; never more than 60. Short sentences are fine (D75), so the sentence count may pass two. Over 60 words, split it into two lessons or trim. An eloquence point stays at two sentences.
- **al-Dahhak's own sayings through Juwaybir:** he may be a holder of his own view. The weak-chain rule covers the chain going on to Ibn 'Abbas, not al-Dahhak himself.

## What the al-Fatiha pilot's checker caught (avoid these)
- **Lessons over 60 words** (title, views and Quran tokens not counted). Split into two lessons, each with its own question title, or trim. Most pilot failures were this.
- **A plain rewrite that drops a reason or a hedge** the book gives («ولكن استدلالًا», «والله أعلم», «قالوا»), or that goes further than the source («مواضع كثيرة» for «مواطن عدة»). Plain means simpler words, never a different claim.
- **Vowel marks you add** that narrow the book's meaning (المِلك vs المُلك). Leave a word unvowelled if the book does.
- **Terms still unexplained:** sect names (القدرية، الجبرية، المعتزلة), logic words (أعم/أخص: say «أوسع/أضيق»), book idioms («والأمر فيها قريب», «سهام», «لقصد العموم»), and «تعس/صرعته»-type old words. Explain each in the same sentence, or swap it for a plain word.
- **«قيل» / «ولهذا قيل»** reads as "some said", which is how the site opens a view. Don't use it for the book's own statement.
- **A quoted verse whose point the reader can't see.** Add the half-sentence that says why it is quoted.
- **Weak chains** (writer.md): an al-Tabari report through al-'Awfi, Bishr/al-Dahhak or «حُدِّثت عن» is given in indirect speech only («وعن ابن عباس أن معناه…»), never «قال ابن عباس: «…»». The gate's holder-weak-chain rule now fails a holder named only through such a chain. You may not change holders in this pass: list any hit in your report.
- **«قال فلان:» then words that aren't his exactly** fails the gate. Use indirect speech instead.
- **Chains (ruling 2026-12-23):** «علي بن أبي طلحة عن ابن عباس» is accepted (a known, trusted written source). «ابن سيرين عن ابن عباس» has a missing link: like Ibn Jurayj, it doesn't make Ibn 'Abbas a holder alone. The gate's holder-weak-chain rule covers view holders only. Naming someone in a sentence («وبه فسّره الربيع») through such a chain is the same fault, and the checker catches it.
- **Typed Quran (gate warning, 2026-12-24):** the gate now warns when four or more Quran words in a row are typed as text. Fix each one. If the words quote the verse, show them as a ⟦s:a:w-w⟧ token. If they are your own prose that happens to match, reword. Leave one only inside a scholar's exact quoted words, and say so in your report.
- **Abandoned narrators (2026-12-24):** a chain through a narrator the critics abandoned (e.g. حسين بن قيس «حنش») is weak, like those on the weak-chain list. The man at its end is no holder and isn't named in a sentence on it; at most, use unnamed indirect speech. Ibn Jurayj→'Ata' b. Maysara (al-Khurasani) is accepted for 'Ata's own words only.
- **ibn-uthaymin-tafsir for creed (2026-12-24):** it may back a sentence stating the Ahl al-Sunna creed position when his فوائد segment is cut off (2:255, الكرسي). It is still not a meaning source.
- **Juwaybir (2026-12-24):** Juwaybir→al-Dahhak covers al-Dahhak's own words only. What al-Dahhak relays from another (al-Hasan, Ibn 'Abbas) through Juwaybir is a weak chain.
- **Ibn Jurayj→Mujahid (2026-12-24):** accepted; Mujahid may hold views through it. Only Ibn Jurayj→Ibn 'Abbas directly is a missing link.
- **«غريب» (2026-12-24):** in a hadith grade it may be glossed plainly as «أي: تفرّد بروايته راوٍ واحد في بعض إسناده». Abu Bakr al-Hudhali is abandoned.
- **Thuwayr b. Abi Fakhita (2026-12-24):** abandoned (Sufyan: «ركن من أركان الكذب»; al-Daraqutni: متروك). A view resting only on him has no named holder.
- **'Amr b. Thabit (Ibn Abi al-Miqdam) (2026-12-24):** abandoned (al-Nasa'i: متروك).
- **View length (2026-12-24):** about 50 words is the soft target for every view (meaning, lesson or eloquence). A view over 80 words must be trimmed by removing repetition and side detail, never a distinct argument or a cite's claim.
- **Holders are shown, so don't list them again (2026-12-24):** the app prints every view's holders under it («قال به: …», with a «مَن هؤلاء؟» card). A sentence whose only job is to list holders («وبه قال عمر وأبو الدرداء وعائشة…», «وهو قول مالك والشافعي وأحمد…») repeats that line: drop it, and move its cites onto the sentence that states the view they hold. Name a holder in a sentence only when it says something of his own: his words, his exception, his reason, or a qualifier like «في رواية عنه». Several holders who share a qualifier go in one short sentence («ورُوي مثله عن علي وابن عباس في رواية عنهما»).
- **A preferring scholar's argument goes in the point, not the view (2026-12-24):** when al-Tabari or Ibn Kathir argues for the view he prefers, his argument goes in the point's own `sentences`, right after the sentence saying he prefers it, with its cites. The view keeps what its holders said. This is how a view stays at 80 words or under without dropping an argument.
- **Names (2026-12-24):** content/people.json now exists. Spell a holder in full when the short form is ambiguous: «محمد بن الحسن», not «محمد»; «إسحاق بن راهويه», not «إسحاق». Run `node pipeline/tools/people-check.ts` after writing; every holder must resolve to the right card. Yusuf b. Khalid al-Samti is abandoned.

- **Reader red-team rulings (2026-12-24)**, from fresh readers who found these faults in fully checked verses:
  - **Every claim names its speaker.** After a split, the next sentence must not read as Tibyan stating a fact: a view-holder's premise, a scholar's verdict, or the Jews' or polytheists' claim names its speaker again or opens with «وذكر», «وعنده», «وزعموا», «ويرى». Claims of the People of the Book or the polytheists are never stated as fact.
  - **Creed sentences stand alone.** Each sentence about Allah, faith and sin, the Fire, kufr, or the Companions must be right read by itself, with its condition in the same sentence («من جحد بعض الشريعة، أي أنكره، فقد كفر بها كلها», never «الكفر ببعض الشريعة كفر بجميعها»).
  - **Name views, never count them.** Write «ورجّح الطبري أنها الطهر» or «ورجّح الطبري قول من قال: …», never «رجّح الطبري الأول/الثالث» or «قولين آخرين». A lesson read alone never says «هؤلاء» or «بعضهم» without saying who.
  - **Say it once.** The same fact is not restated across summary, points, lessons and connections. A lesson must add something the points don't already say. A creed guard is stated in full once; elsewhere it gets one line.
  - **No second person from the source.** A scholar addressing his audience or the Jews («عليكم», «حدّثتموهم», «أيها اليهود») is turned into the third person in Tibyan's voice («عليهم», «حدّثوهم»), unless it is inside an exact quote.
  - **The summary names the views.** When the verse's key word is disputed, the summary doesn't stop at «وللعلماء في معنى X قولان»: it names the main views in a few words («قيل: الطهر، وقيل: الحيض»), so the first screen says what the word may mean.
