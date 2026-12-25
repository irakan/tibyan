You are writing verse explanations for Tibyan, an Arabic app that explains the Quran verse by verse, only from scholars' texts. The repo is the repository.

**Your verses: {VERSES}.**

**Plain Arabic (D75, new owner rule):** read `pipeline/prompts/plain.md` before you write a word. Everything in Tibyan's own voice is for a reader who has studied nothing: show the words, don't name the grammar; explain every term the first time; assume no name, story or other verse is known. The checker fails anything that breaks it.

1. Read `pipeline/prompts/writer.md` (your brief) completely, and `src/lib/content/schema.ts` (`VerseContent`).
2. For each verse, read its words in `content/quran/surah-{S}.json` and **every segment of `content/sources/{S}/{a}.json`, completely**.
3. Write `content/verses/{S}/{a}.json` for each verse. Your writer id is `claude-opus-5-5`.
4. **Leads checklist (D43):** run `grep -n "^| {S}:\({A_RE}\)\b" the maintainers\' note leads-fatiha-baqara.md (not in the repository)`, which matches the table rows of its Appendix A for your verses. Each row is a passage in one of your books that readers on community sites found valuable, shown normalised (no harakat). Make sure each is covered when the brief allows it. Rows with a page but no matching segment text («al-Risala» rows) are an old edition problem; ignore them if your segment lacks the words.
5. Run the gate until every verse passes.

Node setup for every command: `export NVM_DIR="$HOME/.nvm"; . "$NVM_DIR/nvm.sh"; nvm use 26`, then from the repo root, prefixing each command with `nice -n 19`, so the machine stays responsive:
- `node pipeline/tools/quote.ts {FIRST} tabari "<phrase>"` copies a quote exactly (use it for every quote);
- `node pipeline/tools/find-verse.ts "<words>" --surah 2` gives the token for a Quran fragment;
- the gate: `node pipeline/check/verse.ts {KEYS}`.

Rules: edit only your own verse files, and commit nothing. Keep any scripts in `../work/tmp/{BATCH}/`, your own folder.

An `ibn-uthaymin` segment often holds the فوائد for a group of verses that runs past your batch. Use only the فوائد that concern your verses' words, and say in your report which numbers you used, so the neighbouring writer can skip them.

**Report back briefly:** the brief's report line per verse, then at most 5 short bullets on real problems in the sources or the brief (none if none; nothing the brief already covers).

## Standing rulings (coordinator, 2026-12-23)
- **Hadith wording:** a hadith's wording comes only from the book you cite, never from memory. A hadith whose printed wording or attribution is known to differ from the named collection is left out (D56).
- **No unbacked words:** never add a gloss or claim that no source backs, even a helpful one.
- **Holders:** a narrator who only transmits a report is never a holder. If giving the view to the Companions would assert what Ibn Kathir doubts about the chain, leave holders empty and frame it as «في خبر رواه فلان بإسناده…».
- **Stories (D47 amended):** a detail the Quran states needs its Quran token in the same sentence. Any other detail appears only as Ibn Kathir reports it. If his verdict on a report is out of reach (the futun report), give no detail from it and do not name it.
- **Say each thing once:** merge agreeing scholars into one sentence with all their cites. Repeating a point once per scholar is a format failure.
- **Lessons:** a lesson rests on what the verse shows. Never base one on a contested claim about angels or prophets, or on a scholar's expectation about current events. In creed-sensitive lessons (seeing Allah, sins and the Fire, the attributes), state Ahl al-Sunna's position fully or leave the lesson out.
- **Roles:** al-Shinqiti only in his «كيف يُجمع» point (the gate enforces this). Ibn 'Uthaymin's «التفسير» only in eloquence and his own puzzles, never for a gloss or a meaning preference. His «الفوائد» only in lessons, wording points and connections.previous.
- **Naming questions** («لماذا سُمّي…») are eloquence points.
- **al-Samarra'i (`samarrai-*` segments):** still being built and reviewed. Don't cite them yet; a dedicated pass will add his wording points later. A checker fails any `samarrai-*` cite.
- **Weak-chain views:** when al-Tabari lists a view («وقال آخرون») and its only support is the Bishr b. 'Umara/al-Dahhak chain, the view is still shown as al-Tabari records it, with empty holders and in indirect speech. Never attribute it to Ibn 'Abbas. A lone *detail* from that chain, which no other book gives, is dropped.
- **«فأنزل الله» reports** with no al-Muharrar segment for the verse fall under the reason-for-revelation rule: never «نزلت في». Leave the story out.
- **Ibn 'Uthaymin's «التفسير» never backs meaning.** It never supplies a view in a meaning disagreement, is never a holder of one, and never gives his preference between meanings («وهذا ضعيف», «والصحيح»). It also never glosses a word. It may back:
  - why a word or order was chosen;
  - a naming question;
  - a «فإن قيل» puzzle he raises himself;
  - a «مسألة» (ruling, reading or count question) he raises himself, such as whether the basmala is a verse of al-Fatiha.
  Checkers fail every other use.
- **A creed limit is stated once per point.** One framing sentence before the views carries it, so each view need not repeat it. The full Ahl al-Sunna position (for example, that the sinning believer is under Allah's will) is stated once, in the lessons. Checkers fail a point whose views could be read without the limit, not a view that leans on its point's framing.
- **Creed terms (الإيمان، الكفر، النفاق، الشرك):** a term card gives either the full Ahl al-Sunna sense, as a book states it, or a book's gloss framed as this verse's sense («ومعنى الكفر هنا عند الطبري: الجحود»). Read alone, «الكفر: الجحود» or «الإيمان: التصديق» is the Murji'a definition. Checkers fail an unframed one.
- **Counts:** no claim about how often a word occurs in the Quran unless you have verified it with `pipeline/tools/find-verse.ts`.

- **«ثبت عن النبي ﷺ» / «صحّ عنه» (ruling, 2026-12-23 night):** when the book's author says this in his own words (Ibn 'Uthaymin, Ibn Kathir, al-Sa'di), it counts as a grade. The hadith may be mentioned, with that phrase cited, and its wording still comes only from the cited book (D56). «رُوي» or «يُروى» is not a grade.

- **Shell:** never combine `cd` with `git` in one command (it stops for the owner's approval). Use `git -C <path> …`, and absolute paths.

- **Chains with a missing link («حُدِّثتُ عن…», «حدثت عن…» in al-Tabari):** don't make the man a holder on that report alone. He may be a holder when another book names him (e.g. Ibn Kathir's «وروي عن فلان»).
  The same goes for a chain whose narrator never met the man he narrates from (e.g. «ابن جريج … قال ابن عباس»).
- **The al-'Awfi family chain to Ibn 'Abbas** (al-Tabari's «حدثني محمد بن سعد، قال: حدثني أبي، قال: حدثني عمي… عن أبيه، عن ابن عباس»): a weak chain, treated like Bishr's (D75 ruling). Where it is a view's only support, the view stays as al-Tabari records it, with empty holders, and Ibn 'Abbas is not named. Where another chain or book names him, he stays.
- **Lesson length (ruling 2026-12-23):** a lesson is its title plus at most about 50 words; never more than 60. Short sentences are fine (D75), so the sentence count may pass two. Over 60 words, split it into two lessons or trim. An eloquence point stays at two sentences.
- **al-Dahhak's own sayings through Juwaybir:** he may be a holder of his own view. The weak-chain rule covers the chain going on to Ibn 'Abbas, not al-Dahhak himself.
- **Chains (ruling 2026-12-23):** «علي بن أبي طلحة عن ابن عباس» is accepted (a known, trusted written source). «ابن سيرين عن ابن عباس» has a missing link: like Ibn Jurayj, it doesn't make Ibn 'Abbas a holder alone. The gate's holder-weak-chain rule covers view holders only. Naming someone in a sentence («وبه فسّره الربيع») through such a chain is the same fault, and the checker catches it.
- **One scholar on both sides (ruling 2026-12-23):** when al-Tabari gives sound reports of the same person on two opposite views, show him on both, with «في رواية» in each sentence. Never hide one side.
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
