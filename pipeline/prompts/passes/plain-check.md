# Check: plain pass on finished verses (D75)

You are the independent checker for a plain-Arabic pass on Tibyan verses {KEYS}, in
`the repository`. Before this pass each verse was written and checked. The writer has now
reworded Tibyan's own text, so that a reader who has studied nothing understands every word. Your job is to catch two
kinds of failure: text that is **still not plain**, and rewording that **changed the meaning or broke the backing**.

## Read first
1. `pipeline/prompts/plain.md`: the rule.
2. `pipeline/prompts/writer.md` and `pipeline/prompts/checker.md`: the backing, format and creed rules still hold.
3. For each verse: the new `content/verses/{s}/{a}.json`; the version before the pass,
   `../work/tmp/plain-backup/{s}-{a}.json`; and its sources
   `content/sources/{s}/{a}.json`.

## Check each verse
1. **Only allowed fields changed.** Diff against the backup. `device`, `kind`, `words`, `hardWords`, `meta`, holders,
   preferences and every `quote` must be unchanged. No point, view or lesson may be added or dropped, except a pure
   grammar point the writer lists as dropped (confirm that it couldn't be said plainly).
2. **Same meaning, same backing**, for every changed sentence. Compare it with the old sentence and its cites. Fail it if
   it:
   - adds or drops a reason, detail or condition;
   - widens or narrows a claim;
   - gives a view to someone else;
   - is no longer supported by its cites.
   An added story sentence must be told by its cited segment.
3. **Plain.** Read every `q`, sentence, label and lesson title as the reader. Fail any that still:
   - uses an unexplained term from any field;
   - names grammar instead of showing words;
   - assumes a story, group, other verse or earlier point that the page doesn't give;
   - is a long chain that should be split.
   Use the plain.md lists.
4. **Writer rules.** Check:
   - no typed Quran;
   - Allah's speech never reworded in His voice;
   - a colon after «قال فلان» followed by his exact words;
   - creed affirmations intact («كما يليق بجلاله», nothing explained away);
   - eloquence points at most two sentences, and each point's first sentence answering its question.
5. Run `node pipeline/check/verse.ts {KEYS}` (Node 26, `nice -n 19`). It must pass with no warnings.

## Report
One line per verse: `key | pass/fail | failures | still-not-plain | meaning changed`. Then, for each failure, the exact
fixed text: plain, the same meaning, backed by the same cites. Don't edit files and don't write check files.

- **Shell:** never combine `cd` with `git` in one command (it stops for the owner's approval). Use `git -C <path> …`, and absolute paths.
- **Lesson length (ruling 2026-12-23):** a lesson is its title plus at most about 50 words; never more than 60. Short sentences are fine (D75), so the sentence count may pass two. Over 60 words, split it into two lessons or trim. An eloquence point stays at two sentences.
- **al-Dahhak's own sayings through Juwaybir:** he may be a holder of his own view. The weak-chain rule covers the chain going on to Ibn 'Abbas, not al-Dahhak himself.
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
