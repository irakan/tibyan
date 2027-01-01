# Tibyan knowledge layer: build spec (v1)

- **Date:** 2026-12-24.
- **Scope:** the owner's ten items, item 11 (verses that seem to conflict with another verse or a hadith, added by the coordinator), and the who/what layer.
- **Status:** design only. Nothing in the repo was edited or committed, and the design-a worktree was only read.
- **Measured on:** a snapshot of `tibyan/content` at HEAD `4ce4809` (2026-12-24 11:07 +03:00): 293 verse files, all `ready`. Sixteen content files (2:131–2:145, plus `pipeline/build/ibn-kathir.ts`) were being rewritten by other agents at the time, so counts on those verses may move.
- **The content has moved since:** by the time this spec was written, the repo was at `23316ec` with 364 changed files, because the plain-language pass was running. Every A package re-runs the scripts on current content before it starts.
- **Scripts:** `../work/tmp/kl/`, all run as `python3 -I`. A durable copy, without the content snapshot, is in `work/specs/knowledge-layer-measure/`.
- **Words used here:**
  - A **point** is a question heading with its answer. Points live in the sections «تفصيل المعاني» (points), «ما يُؤخذ من الآية» (lessons) and «لماذا قال هكذا؟» (eloquence).
  - A **cite** is `{seg, quote}`.
  - **al-Yasir** is «اليسير في اختصار تفسير ابن كثير». Per D82, Ibn Kathir is used only through it.
  - **al-Muharrar** is «المحرر في أسباب نزول القرآن» by خالد المزيني.

---

## 0. Main decisions

The layer adds **no new book** for per-verse explanation. It makes what our books already say findable and clear, fixes what breaks the owner's rules, and adds three small kinds of cards: groups, places and explainer cards.

**K1. The reason-of-revelation label becomes «سبب نزول الآية», but only where al-Muharrar establishes the reason.**
- Each reason point gets a cited verdict field: `reason: {verdict, cite}`, where the cite is al-Muharrar's own words.
- **Tagged:** 27 verses (28 points), in the «في هذه الآية» line, on the point, and in «فهرس».
- **Not tagged:** 2:115 and 2:219, where al-Muharrar finds no sound report that states a reason. In «فهرس» they get their own small group, «رُوي فيها سبب نزول، ولم يثبت».
- **Why this answers D77:** D77 chose «ما رُوي في سبب نزولها» because a tag stood over verses with no proven report. With the verdict gate, no tag stands over such a verse any more.
- **Until the verdicts are written** (WP A2), a reason point with no verdict keeps the old wording. The new label is never shown without a verdict.

**K2. Findability comes from «فهرس» lists, not from new marks on the verse.**
- The «في هذه الآية» line keeps at most its two rare tags («سبب نزول الآية», «قراءة أخرى»). D68 and VES §6.3 stand.
- A verse belongs to lists. The bottom of the explanation says which: «هذه الآية في قوائم الفهرس: الأدعية · الأمثال».
- Arriving at a verse from a list shows a bar with «السابقة / التالية».

**K3. Derived where the text allows; otherwise authored marks from controlled lists.**
- **Derived from the Quran text** (literal, testable):
  - calls («يا أيها الذين آمنوا»…);
  - «يسألونك»;
  - Allah's names at verse ends;
  - named places.
- **Derived from content we already have:**
  - reason points;
  - the al-Shinqiti conflict points;
  - the al-Samarra'i similar-wording points;
  - ruling lessons.
- **Authored, from controlled id lists** (the app's classification):
  - virtue, parable, prayer span, abrogation, story, ruling topic;
  - the «لم يسمّه القرآن» fold;
  - the isra'iliyyat mark;
  - who/what lines.
- **Precedent:** D64's device labels. The label is the app's own, but what it labels is always a cited point, and the checker verifies the label against that point.
- **Never:** a free-text tag, or a subject index from outside books. D64 and VES §3 stand.

**K4. The who/what layer is at most three short lines under «الخلاصة». Each line points to a cited point.**
- **The lines are plain sentences:**
  - «الكلام هنا موجَّه إلى بني إسرائيل.»
  - «القائل هنا: الملائكة، يخاطبون ربهم.»
  - «المقصود بـ﴿هُمۡ﴾ هنا: المنافقون.»
- **They never use a bare label** such as «المخاطَب:».
- **Where the books disagree,** the line is derived, not written: «في المقصود بـ﴿…﴾ قولان ←».
- **A written line may cite only quotes that its own point already cites.**

**K5. «لم يسمّه القرآن»: a fold for people and things the Quran leaves unnamed.**
- **First comes the answer,** written as a cited sentence: the Quran did not name it, and knowing it brings no benefit. The verdicts come from our own books at that verse: al-Tabari, Ibn 'Uthaymin, al-Yasir.
- **The reported identifications come after, folded,** under «الأقوال التي رُويت في تعيينه (٦)».
- **The summary never lists those identifications.**
- **The wording follows Ibn Taymiyya:** «مما أبهمه الله في القرآن، مما لا فائدة في تعيينه تعود على المكلفين في دنياهم ولا دينهم، ولكن نقل الخلاف عنهم في ذلك جائز» («مقدمة في أصول التفسير», Shamela 12081/42). In the same passage he names our own cases: «أسماء الطيور التي أحياها الله لإبراهيم، وتعيين البعض الذي ضرب به القتيل من البقرة» (/41).

**K6. Isra'iliyyat: one fixed tag, «منقول من كتب اليهود والنصارى», and D47 read strictly.**
- **A story detail the Quran does not state stays only when both hold:**
  - al-Yasir reports it;
  - the same point carries a cited verdict. That is Ibn Kathir's own where al-Yasir keeps one; otherwise another library book's verdict at that verse (Ibn 'Uthaymin's «أبهمه الله», al-Tabari's «يزعم» or «لا خبر فيه عند المسلمين»), or the narrator's own words («عن بعض علماء بني إسرائيل»).
- **Without both, it goes** to the originals only.
- **This removes** the whole point 2:246 p0 (Wahb's account) and the sentence 2:69 p4 s1 (Wahb's sun-ray detail).

**K7. Explainer cards: Ibn 'Uthaymin's «أصول في التفسير» (already a library book) plus Ibn Taymiyya's «مقدمة في أصول التفسير», for definitions only.**
- Five cards, each answering a question:
  - unnamed things;
  - reports from the books of the Jews and Christians;
  - «المحكم والمتشابه»;
  - verses that seem to conflict;
  - abrogation.
- **Never a per-verse «متشابه» label.**
- Ibn al-Qayyim's parables and al-Tarhuni's virtues stay in v1.1 (D69, D70). For v1, al-Tarhuni is a hidden cross-check only.

**K8. New cards:**
- six **group** cards: المنافقون، أهل الكتاب، بنو إسرائيل، اليهود، النصارى، المشركون;
- about fourteen **place** cards, for places our books name;
- the five **explainer** cards.

Each card's sentences are cited, as `Sentence[]`. Person cards gain `identifies` for unnamed figures such as أورميا and عزير, and `isr` for the men whose cards say most of what they tell is from the books of the Jews and Christians (وهب بن منبه، كعب الأحبار): the content check reads it where it read their names.

**K9. Rulings by topic** use a controlled list of 17 plain topic names. Each of the 655 ruling lessons gets one topic, classified in a checked pass like devices.

**K10. Item 11 (verses that seem to conflict) is already rich: 40 verses, 43 points.**
- It becomes a «فهرس» list titled «آيات قد يبدو أنها تخالف غيرها», with the subtitle «وكيف جمع العلماء بينها، فلا اختلاف في القرآن».
- It gets one explainer card, «هل يمكن أن تختلف آيات القرآن؟», quoting Ibn 'Uthaymin, who names al-Shinqiti's book.

**K11. New gate rules.** Errors:
- bare technical terms in headings and labels;
- who-lines without a cited point;
- detail disagreements in the summary;
- isra'iliyyat source phrases without the mark and a verdict;
- reason verdicts;
- al-Yasir credit on person cards.

Warnings, for the checker to decide:
- unnamed-fold candidates;
- Wahb or Ka'b as the sole holder of a view.

**K12. First fixes land before any of this.** They are listed in §6:
- 2:73, 2:35, 2:69, 2:246, 2:219, 2:243, 2:248, 2:259, 2:260, 2:71;
- the person cards أورميا، عزير، نمروذ، حواء;
- 16 person cards that do not credit al-Yasir.

---

## 1. What exists now: the measured baseline

| # | Item | What the content already has | Gap |
|---|---|---|---|
| 1 | Reason of revelation | 30 reason points in 29 verses (2:97–98, 115, 125, 142–144, 158, 187 ×2, 189, 195–199, 219–220, 222–223, 228–229, 231–232, 238, 256, 267, 272, 285–286). Each cites al-Muharrar (gate rule `reason-source`). Grade words in them: sound only in 22; sound and weak in 6; weak only in 1; one says a report "is not explicitly a reason". 2:115 asks «هل نزلت الآية بسبب حادثة معيّنة؟» and answers «لم تثبت رواية صحيحة…». 2:219's heading «ما الحادثة التي نزلت الآية بسببها؟» presupposes an event that al-Muharrar does not establish | Verdict field; the label; 2:219 heading |
| 2 | Virtues | A handful of real items: 2:255 p0 «ما فضل هذه الآية؟»; 2:285 p8 (al-Bukhari and Muslim «كفتاه»); 2:286 p9; 2:201 l0/l1 (Anas in al-Bukhari, via al-Yasir); 2:156 l3; the surah introductions («ما ورد في فضلها؟» for al-Fatiha and al-Baqara) | Mark them; make a list. No new book |
| 3 | Parables | Twelve verses contain the word مثل; four of these (2:113, 118, 228, 233) mean "like" or "the same". Real parables: 2:17–20, 26, 171, 214, 261, 264–266. Each is already explained (e.g. 2:19 p0 «لمن ضُرب هذا المثل؟»). Our books call them parables at those verses (`m7`, parable grep) | Mark them; make a list |
| 4 | Prayers | Prayer wording in the verse text: 1:6–7, 2:126–129, 2:156, 2:201, 2:250, 2:260, 2:285–286. Of the keyword matches, 2:139 is not a prayer, and 2:200 quotes a prayer the verse criticises | Mark prayer spans; make a list |
| 5 | Allah's names at verse ends | **67 verses** end with a divine name (`m6_names.py`). 48 have a "why it ends so" point (device `khatm`, or a heading asking it); 10 have only a lesson on the name; **9 have neither: 2:49, 89, 96, 109, 215, 231, 234, 237, 251**. Of the 19 without a "why" point, 12 have source text on the ending (2:32, 49, 109, 115, 128, 207, 226, 231, 237, 255, 256, 282; keyword hits, to be verified) | List (derived); authoring candidates |
| 6 | Abrogation | 15 points ask it, already in plain wording («هل رُفع حكم…؟», «هل بقي حكم…؟»), e.g. 2:115 p7, 190 p3, 191 p7, 194 p5, 215 p4, 217 p2, 219 p9, 240 p4, 284 p3, 283 l3; 2:106 p0/p1 explain abrogation itself. نسخ-words appear in the explanation of 21 verses, and in the six main books' text for 64 verses (`m8_abro.py`; «نسخة» excluded). 14 sentences use a نسخ-word before any plain gloss in that verse; a few already define it in the same sentence (2:106 summary[0], 2:229 term[1]). None of Makki's 10 extra verses is covered (D70) | Mark; list; explainer; gloss check |
| 7 | Rulings by topic | 655 ruling lessons in 164 verses. A keyword topic guess is unusable («الأيمان» matches إيمان). Many "rulings" are creed or manners («اتخاذ الأنداد لله حرام») | Controlled topic per ruling |
| 8 | Stories | Story headings in 14 verses (e.g. 2:67 p2, 2:102 p9, 2:243 p1/p6, 2:246 p0/p6). The books name the stories: «قصة البقرة», «قصة الذين خرجوا», «قصة هاروت وماروت», «الملائكة وآدم», «إبراهيم والطيور» (`m7_story.py`) | `stories.json` with ranges; list |
| 9 | Calls | «يا أيها الذين آمنوا» in 11 verses: 2:104, 153, 172, 178, 183, 208, 254, 264, 267, 278, 282. «يا أيها الناس»: 2:21, 168. «يا بني إسرائيل»: 2:40, 47, 122. «يا أيها النبي/الرسول»: none in v1. Other calls: «يا آدم» 2:33, 35; «يا موسى» 2:55, 61; «يا قوم» 2:54; «يا بني» 2:132; «يا أولي الألباب» 2:179, 197. Eloquence points on the call: 2:21 e0, 40 e0, 54 e0, 153 e0, 172 e0, 254 e5, 264 e0. Ibn 'Uthaymin's general statement at 2:104: «تصدير الحكم بالنداء دليل على الاهتمام به… ثم النداء بوصف الإيمان دليل على أن تنفيذ هذا الحكم من مقتضيات الإيمان» | List (derived) |
| 10 | Places | Twenty verses name a place: بابل 2:102; مصر 2:61; الصفا والمروة 2:158; عرفات والمشعر الحرام 2:198; المسجد الحرام 2:144, 149–150, 191, 196, 217; البيت 2:125, 127, 158; مقام إبراهيم 2:125; الطور 2:63, 93; البلد 2:126. Unnamed places: القرية 2:58, 259; النهر 2:249. Place questions already exist (2:58 p1, 2:61 p10, 2:63 p3, 2:65 p4, 2:102 p10, 2:125 p1/p9, 2:158 p1, 2:198 p2/p4, 2:249 p2, 2:259 p3) | Cards; list |
| 11 | Seeming conflicts | **43 points in 40 verses** (`m9b.py`). (a) **37 points in 34 verses cite al-Shinqiti**'s «دفع إيهام الاضطراب عن آيات الكتاب» (`daf-iham:`): 31 compare with another verse, 6 lie within one verse or passage; 33 headings use «كيف يُجمع بين», 4 use «فكيف يتفق ذلك؟». (b) **3 compare with another text without al-Shinqiti:** 2:56 p3 and 2:150 p5 (Ibn 'Uthaymin), 2:253 p2 (Ibn Kathir, verse against hadith). (c) **3 creed lessons** say two statements about Allah do not conflict: 2:186 l0 «قرب الله لا ينافي علوّه», 2:194 l4, 2:210 l4. Books cited in these points: al-Shinqiti 37, al-Tabari 15, Ibn Kathir 14, al-Sa'di 8, Ibn 'Uthaymin's «التفسير» 7 and «الفوائد» 6, al-Muyassar 5, al-Muharrar 1. 2:1 has an al-Shinqiti segment but no point of its own; its question is answered at 2:2 p1, so nothing is missing | List; explainer |
| W | Who/what | «مَن…؟» points: 145 in 112 verses (63 disagreements). "What is meant": 112 in 82 verses (68 disagreements). Addressee headings 18; speaker headings 8 (e.g. 2:127 p5 «مَن القائل: ﴿ربنا تقبل منا﴾؟»); where 10; when 20; how many 6. **192 verses** have some who/what/where/when heading. The addressee is stated in a sentence in 68 verses, 57 of them with no addressee heading. The sources state the addressee in 60 verses, and **29 of those are not yet in our text**. Pronoun referents are stated in 69 sentences in 49 verses; no heading asks one. «قل» commands in 17 verses; quoted speech in 65 | Who lines; addressee authoring |
| W | «يسألونك» | 2:186 («سألك عبادي»), 189, 215, 217, 219 (two questions), 220, 222. Points such as «عمّ سأل الصحابة…؟» and «بماذا أُجيبوا؟» already exist | List (derived) |
| W | Groups | Verses whose explanation names the group: المنافقون 61 (none in the verse text); أهل الكتاب 35 (verse text: 2:105, 109); بنو إسرائيل 85 (verse text: 2:40, 47, 83, 122, 211, 246); اليهود 135; النصارى 89; المشركون 68. A term card «النفاق» exists (2:8) | Six group cards |
| W | Angels and the unseen | الملائكة in the verse text of 12 verses (2:30–31, 34, 102, 107, 161, 177, 210, 247–248, 251, 258); جبريل and ميكال 2:97–98; إبليس or الشيطان 7. Cards for جبريل، ميكائيل، هاروت، ماروت, and term cards «الملائكة» (2:30) and «الغيب» (2:3, 33) exist. 2:102 p9 handles Harut and Marut with Ibn Kathir's verdict (the model to follow) | Group card «الملائكة»; who lines |
| W | Named people | 374 cards (successor 121, companion 110, scholar 84, quran 31, story 16, author 12). People named in the verse text with a card: 46 verses. **16 cards cite `ibn-kathir:` without naming al-Yasir** (D82 says person cards credit it): yaqub, harut, marut, kab-ujra, nubaysha, hisham-amir, thabit-qays, zabir, subaya, ibn-unays, khalid-sufyan, furaya, nimrod, armiya, khuzayma, zayd-ibn-khalid. Cards for unnamed figures state the identification as fact or without a flag: armiya, uzayr, nimrod. hawwa rests on a Prophetic report quoted only by al-Tabari (D46) | Fixes; `identifies` field |
| W | Similar wording | 117 verses have an al-Samarra'i eloquence point that names another verse: 205 links. 87 point inside v1, and only 30 of those are reciprocated; 120 point outside v1 | Reverse links (derived); list |
| W | «المحكم والمتشابه» | 2:99 l3 holds Ibn 'Uthaymin's lesson that a متشابه verse is understood by the محكم. Other uses of the words are their ordinary senses (2:25 «متشابهًا», 2:22 «محكم البناء») | One explainer card |
| W | Isra'iliyyat | 13 sentences in 11 verses already state an Ibn Kathir verdict (2:30, 34, 35, 67, 71, 72, 73, 102 ×2, 125, 127, 251), in four different wordings («أي كتب اليهود», «كتب اليهود والنصارى، لا يُعرف صدقها», «لا تُصدَّق ولا تُكذَّب»…). Wahb is named in 21 points and Ibn Ishaq in 26, but most of these are **meaning opinions**, not stories (e.g. Wahb holds «قطّعهن» at 2:260 p5, and Ibn Ishaq holds a view at 2:30 p8). Real unflagged story details: §6 | Mark; unify the wording |

**Ibn Kathir verdicts that al-Yasir keeps** (diacritics-stripped search of every `ibn-kathir:` segment):

| Segment | Verdict |
|---|---|
| 2:34 (p227) | «فهذا الإسناد إلى هؤلاء الصحابة مشهور في تفسير السدي ويقع فيه إسرائيليات كثيرة…» |
| 2:35 (p233) | «فيما بلغنا عن أهل الكتاب…»; «فيما يزعمون والله أعلم» |
| 2:67 (p293) | «والظاهر أنها مأخوذة من كتب بني إسرائيل… لا نصدق ولا نكذب» |
| 2:71 (p300) | «لم يثبت إلا من نقل بني إسرائيل»; «والظاهر أنه نقله عن أهل الكتاب أيضا» |
| 2:99 (p344) | «فدار الحديث ورجع إلى نقل كعب الأحبار، عن كتب بني إسرائيل» |
| 2:125 (p412) | «وهي مما لا يصدق ولا يكذب» |
| 2:250 (p669) | «ذكروا في الإسرائيليات» |
| 2:260 (p689) | «وإن كان لا طائل تحت تعيينها، إذ لو كان في ذلك مُهِمّ لنص عليه القرآن» |

**There is no Ibn Kathir verdict** at 2:243, 2:246, 2:248 or 2:259, where al-Yasir does carry Wahb's material.

**Other in-library "unnamed, no benefit" verdicts** (`grep_src.py`):

| Segment | Verdict |
|---|---|
| ibn-uthaymin-tafsir:2:35 (p127) | «وهذه الشجرة غير معلومة النوع، فتبقى على إبهامها» |
| ibn-uthaymin:2:67, «الفوائد» 18–19 (p241, covers 2:67–73) | «فقد أبهمه الله؛ ومحاولة بعض المفسرين أن يعينوه محاولة ليس لها داع»; «فلا يضر الإبهام» |
| ibn-uthaymin-tafsir:2:71 (p238) | «لا حاجة بنا إلى ما ذكره كثير من المفسرين من الإسرائيليات من أن هذه البقرة كانت عند رجل بار بأمه…» |
| ibn-uthaymin-tafsir:2:243 (p194) | «لم يبين الله عز وجل من هؤلاء الذين خرجوا» |
| ibn-uthaymin-tafsir:2:246 (p205) | «إذا قال قائل: من هذا النبي؟ قلنا: إن الله سبحانه وتعالى أبهمه» |
| ibn-uthaymin-tafsir:2:259 (p286) | «وهو اختلاف لا طائل تحته»; «والمقصود العبرة بما في هذه القصة - لا تعيين الرجل، ولا القرية - ومثل هذا الذي يأتي مبهما، ولم يعين عن معصوم، طريقنا فيه أن نبهمه كما أبهمه الله عز وجل» |
| tabari:2:259 (vol 5 p441) | «ولا حاجة بنا إلى معرفة اسمه، إذ لم يكن المقصود بالآية تعريف الخلق اسم قائل ذلك، وإنما المقصود بها تعريف المنكرين قدرة الله…» |
| ibn-uthaymin-tafsir:2:260 (p298) | «لم يعينها الله عز وجل؛ ولهذا تعتبر محاولة تعيينهن لا فائدة منها» |
| tabari:2:35 (vol 1 p520) | «ولا علم عندنا أي شجرة كانت على التعيين… وذلك عِلمٌ، إذا عُلم لم ينفع العالمَ به علمه، وإن جهله جاهل لم يضرَّه جهلُه به» |
| tabari:2:73 (vol 2 p231) | «ولا دلالة في الآية، ولا [في] خبر تقوم به حجة، على أي أبعاضها… ولا يضر الجهل بأي ذلك ضربوا القتيل، ولا ينفع العلم به» |
| tabari:2:61 | «لا دلالة في كتاب الله على الصواب من هذين التأويلين، ولا خبر به عن الرسول ﷺ» |
| tabari:2:248 | on «البقية»: «ولا خبر فيه عند المسلمين» (as our 2:248 p2 already says) |

---

## 2. Shared building blocks

### 2.1 One module for the layer's fixed strings

Create `src/lib/content/labels.ts`. Every string below is used from there and nowhere else. Today the reason label is hard-coded in four places: `fihris.ts` TAGS, `glance.ts:62`, `Points.svelte:39` and `blocks.ts:14`.

```ts
export const REASON_TAG = 'سبب نزول الآية';
/** only while a reason point has no verdict yet (until WP A2); never shown once every point has one */
export const REASON_TAG_LEGACY = 'ما رُوي في سبب نزولها';
export const REASON_UNPROVEN_GROUP = 'رُوي فيها سبب نزول، ولم يثبت';
export const UNNAMED_TAG = { m: 'لم يسمّه القرآن', f: 'لم يسمّها القرآن' } as const;
export const UNNAMED_FOLD = { m: 'الأقوال التي رُويت في تعيينه', f: 'الأقوال التي رُويت في تعيينها' } as const;
export const ISR_TAG = 'منقول من كتب اليهود والنصارى';
export const IN_LISTS = 'هذه الآية في قوائم الفهرس:';
export const LIST_PREV = 'السابقة';
export const LIST_NEXT = 'التالية';
```

**Reasons for the wording (read-once test):**
- **«سبب نزول الآية»** is the owner's wording. It is shown only where al-Muharrar's verdict is "established", so it never claims more than the book does.
- **«لم يسمّه القرآن» / «لم يسمّها القرآن»** agree with the thing they refer to: الشجرة is feminine, الجزء masculine. A single neutral form («لم يُحدَّد في القرآن») reads as bureaucratic.
- **«منقول من كتب اليهود والنصارى»:**
  - «من أخبار اليهود والنصارى» was rejected. Next to 2:40–2:123, which are *about* the Children of Israel, a reader takes «أخبار» as "stories about them". «منقول من كتب» says where the report came from.
  - «أهل الكتاب» was rejected for the tag because plain.md glosses it every time anyway.
  - «الإسرائيليات» is a bare technical term, refused by the gate.
- **«الأقوال التي رُويت في تعيينه»:** «تعيين» is Ibn Taymiyya's word in «لا فائدة في تعيينه», and it is common in ordinary Arabic.

**The al-Muharrar heading in «نصوص الكتب»** (`blocks.ts:14`) should not carry any reason label. That text also discusses reports the book rejects (2:115). Show the book's full title, «المحرر في أسباب نزول القرآن» (D83), like every other book.

### 2.2 Schema additions (valibot, all optional, in `src/lib/content/schema.ts`)

```ts
import { DEVICE_IDS } from './devices.ts';
import { RULING_TOPICS } from './topics.ts';        // new, §3.7
import { EXPLAINER_IDS } from './explainers.ts';    // new, §2.4

/** Sentence: a story detail reported from the books of the Jews and Christians (D47); renders ISR_TAG after it */
// Sentence gains:  isr: v.optional(v.literal(true)),
/** View gains:     isr: v.optional(v.literal(true)) — the whole view is such a report */

/** al-Muharrar's verdict on a reason point, in its own words */
export const ReasonVerdict = v.object({
  verdict: v.picklist(['established', 'not-established']),
  /** the sentence of the muharrar-asbab segment that gives the verdict, exact */
  cite: Cite,
});

/** the lists a point belongs to that the text cannot show by itself (the app's classification, D64 precedent) */
export const ListMark = v.picklist(['virtue', 'parable', 'abrogation', 'conflict', 'story', 'names']);

// Point gains:
//   reason:  v.optional(ReasonVerdict),                       // kind 'reason' only
//   unnamed: v.optional(v.picklist(['m', 'f'])),              // the «لم يسمّه القرآن» fold; disagreement points only
//   lists:   v.optional(v.pipe(v.array(ListMark), v.minLength(1))),
//   topic:   v.optional(v.picklist(RULING_TOPICS)),           // kind 'ruling' only, required once WP A4 lands
//   against: v.optional(v.picklist(['verse', 'within', 'hadith'])), // a reconciling point: what it sets the verse against (§3.11, D92)

/** A point of this verse: 'p3', 'l2', 'e0' (section letter + index, as fihris ids already are), or the summary */
export const PointRef = v.pipe(v.string(), v.regex(/^(?:[ple]\d+|summary)$/));

/** One who/what line under «الخلاصة» (§4.1) */
export const WhoLine = v.object({
  kind: v.picklist(['speaker', 'addressee', 'meant', 'asked', 'unnamed', 'story']),
  /** the point the line sums up; the line links to it */
  point: PointRef,
  /** the Quran words the line is about (this verse), when there are some */
  words: v.optional(v.tuple([v.number(), v.number()])),
  /** the line itself, for a one-answer point: at most 14 words, citing only quotes its point already cites.
   *  Absent for a disagreement point and for kind 'unnamed' or 'story': the app writes those lines (§4.1). */
  line: v.optional(Sentence),
});

// VerseContent gains:
//   who:     v.optional(v.pipe(v.array(WhoLine), v.maxLength(3))),
//   prayers: v.optional(v.array(v.object({ words: v.tuple([v.number(), v.number()]), point: v.optional(PointRef) }))),

// Person gains:
//   /** verse keys where the Quran leaves someone unnamed and this card is one of the identifications reported */
//   identifies: v.optional(v.array(VerseKey)),
```

**New content files** (each with a valibot schema and a `pipeline/check` step):

```ts
/** content/stories.json */
export const Story = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  /** plain Arabic, ≤ 8 words, from the books' own name for the story */
  title: v.pipe(v.string(), v.minLength(4)),
  from: VerseKey,
  to: VerseKey,
  intro: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(2)),
  people: v.array(v.string()),                       // person card ids
});

/** content/communities.json: groups the Quran speaks to or about */
export const Community = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  name: v.string(),
  aliases: v.pipe(v.array(v.string()), v.minLength(1)),
  card: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(3)),
});

/** content/places.json */
export const Place = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  name: v.string(),
  aliases: v.pipe(v.array(v.string()), v.minLength(1)),
  /** where the Quran names it: verse and word range (the card shows those words from the Quran data, D37) */
  named: v.array(v.object({ key: VerseKey, words: v.tuple([v.number(), v.number()]) })),
  card: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(3)),
  /** where the books disagree on its location: the point that gives the views */
  disputed: v.optional(v.object({ key: VerseKey, point: PointRef })),
});
```

**Why the card sentences are `Sentence[]` and not `Person.card` + `source`:** person cards carry free-text sources (D75), which the exact-quote check cannot verify. New cards should be verifiable from day one.

### 2.3 Derived indexes (`src/lib/content/lists.ts`, built with `fihris.ts`)

- **`buildLists(verses, intros, stories, communities, places, people, quran)`** returns `List[]`.
  - A `List` is `{id, title, sub?, groups: {title?, rows: Row[]}[]}`.
  - A `Row` is `{key, point?, words?, label?}`.
- **Files** (same small-file pattern as `fihris/*`):
  - `fihris/lists.json`: id, title, count;
  - `fihris/list/{id}.json`;
  - `fihris/verse/{s}-{a}.json` gains `lists: {id, i, n}[]`, so the verse page can show «٣ من ١٥» and the previous and next verse without loading the list.
- **Every list is built from ready content only** (as `buildFihris` already is).
- **Every derivation rule has a Vitest fixture** listing the snapshot's expected verses.
- **A row is read from a mark or a field, never from a heading's or a sentence's words (D92, ADR 0023).** The Quran
  text may decide a row only by a closed fact of the whole Quran (the calls, «يسألونك», the names at verse ends); which
  point a row opens is always a mark. The gate (§5) requires the mark wherever the rule can be checked.

| List id | Derivation | Snapshot count |
|---|---|---|
| `reason` | `kind === 'reason'` and `reason.verdict === 'established'` (while verdicts are missing: any reason point, under the legacy title) | 27 verses |
| `reason-unproven` | `reason.verdict === 'not-established'` (a group inside the `reason` list) | 2 (2:115, 2:219) |
| `reading` | existing | as now |
| `rulings` | lessons with `kind === 'ruling'`, and any other lesson or point the writer gave a `topic` (D99 audit), grouped by `topic` | 767 rows / 191 verses |
| `virtue` | `lists` includes `virtue`; the intros' marked points («ما ورد في فضلها؟», which the gate requires to carry it) at the top | ~8 |
| `prayer` | `VerseContent.prayers` | ~13 verses |
| `parable` | `lists` includes `parable` | ~10 rows |
| `call` | Quran text: the vocative and its addressee, at word level, by a closed pattern list; groups below | 21 verses |
| `asked` | Quran text «يسألونك» or «سألك» (word match); a row opens the point of the verse's `asked` who line whose `words` lie on that question. 2:186 has none: «وإذا سألك» is a condition, and al-Tabari reports differing occasions, so a «سأل…» line would state one report as fact; its row opens the verse | 7 verses |
| `abrogation` | `lists` includes `abrogation` | ~15 |
| `names` | Quran text: one of the last four words is a divine name from a closed list, and an anchor (الله، إنه، إنك، هو، ربك، ربنا) is in the last six; a row opens the point marked as on the ending: an eloquence point with device `khatm`, else a point with `lists: ['names']` | 67 |
| `conflict` | points with `against`, its note from the value. The gate requires `against` on exactly the points-section points that cite a `conflicts`-role book or whose heading contains «يُجمع بين» / «يُجمع بينهما» / «يُجمع بينها», and the lessons with `lists: ['conflict']` | 47 points (2026-12-31) |
| `similar` | wording points by the verses they list in `compares` (D92; every quoted verse was read until the D99 audit found 100 of 228 rows wrong); built both ways | 111 verses |
| `story` | `stories.json` ranges; points with `lists: ['story']` are the row targets | ~14 stories |
| `place` / `community` / `person` | the cards' `named` (where the Quran names it, verse and words), and a group's who-line marks | — |

### 2.4 Explainer cards and the definitions role

- **New `src/lib/content/explainers.ts`,** modelled on `devices.ts`:

  ```ts
  export type Explainer = {
    id: ExplainerId;
    title: string;
    body: { text: string; quotes: Definition[] }[];
  };
  ```

  `Definition` is the existing `{quote, book, page}` type.
  - `text` is Tibyan's plain sentence.
  - Every sentence rests on at least one exact quote from a library book of role `definitions`.
- **The cards** (§3, §4):
  - `unnamed`;
  - `isr`;
  - `muhkam`;
  - `conflict`;
  - `naskh`.

  The `naskh` card may instead cite per-verse segments (`saadi:2:106`, `ibn-uthaymin:2:106`), because those exist.
- **Books:**
  - `usul-tafsir` (Ibn 'Uthaymin, «أصول في التفسير», المكتبة الإسلامية ط1 1422هـ, Shamela 21796; printing matches; the printed page is Shamela page + 2, seen at /38→40, /42→44, /46→48 and /58→60 for الالتفات) is already a `definitions` book. **No change.**
  - **Add** `muqaddima-usul`: Ibn Taymiyya, «مقدمة في أصول التفسير», دار مكتبة الحياة، بيروت، 1980م, 53 pages, Shamela 12081 («ترقيم الكتاب موافق للمطبوع»; the card prints the hijri year as "1490هـ", a typo to record, not to repeat). Role `definitions` only.
    - **Creed:** fits. See SB §5.2 (row `ibn-taymiyyah`), and Ibn Baz, مجموع فتاوى ابن باز 7/179: «المعروفين بالعلم والفضل والعقيدة الصحيحة ككتب شيخ الإسلام ابن تيمية» (cited in `research/salaf-books-by-role.md` §5.2).
- **The gap:** device definitions in `devices.ts` (two from `usul-tafsir`) are **not machine-verified** anywhere in the repo today. I searched pipeline and tests for a check against the book text and found none.
- **Fix:**
  - Store the quoted pages' text, as fetched, in `content/books/{id}.json` (page → text, with the fetch date and sha256).
  - Add `pipeline/check/definitions.ts`, which checks every `Definition` (devices and explainers) verbatim after `normalise.ts`.

### 2.5 New card kinds in the sheet

`state.svelte.ts` `Card` gains:
- `{kind: 'community', id}`;
- `{kind: 'place', id}`;
- `{kind: 'explainer', id}`;
- `{kind: 'story', id}`.

ExSheet renders each in the existing card family, with «رجوع», a source line per sentence, and the AI marker.

**Naming:** "group" already means the holders of a view in Design A (reviewed-spec §5). The new kind is therefore `community` in code; the reader never sees that word.

**Names in text:** the writer marks every name that has a card (`⟦n:id⟧…⟦/n⟧`: a person's id, «community:…», «place:…»); the app draws only marks (ADR 0023, D92). The finder that matched aliases in the text was removed on 2026-12-30, after it took everyday words for names; its last output became the first marks.

---

## 3. The eleven items

Each item gives: what the reader sees, the data, the source route, the measurements, and the gate rules.

### 3.1 Reason of revelation: «سبب نزول الآية»

**What the reader sees:**
- **«في هذه الآية» line:** «… · سبب نزول الآية», which jumps to the point. It appears only when a point has `reason.verdict === 'established'`.
- **On the point,** as the closed-question tag: «سبب نزول الآية». A not-established point shows no tag; its heading already asks («هل نزلت الآية بسبب حادثة معيّنة؟»).
- **Gloss under the tag:** unchanged, «ما رُوي في الحادثة التي نزلت الآية بسببها، وما قاله العلماء في صحة روايته.»
- **«فهرس» → «آيات فيها…»:** the group «سبب نزول الآية» (27), with a second group «رُوي فيها سبب نزول، ولم يثبت» (2).
- **Read-once red team:**
  - On 2:115 the old tag «ما رُوي في سبب نزولها» was true but invited the reader to think a reason exists. Under K1, 2:115 shows no tag, and its first sentence says «لم تثبت رواية صحيحة…».
  - The new group title says «ولم يثبت» in the title itself.

**Data:**
- `Point.reason: {verdict, cite}`.
- `cite.seg` must start `muharrar-asbab:`.
- `cite.quote` is al-Muharrar's verdict sentence, e.g. «ليس صريحًا في أنه سبب نزولها» or «سبب نزول الآية…».

**Source:** al-Muharrar only (D45, `reason-source`). No change.

**Measurements:**
- **Established:** 28 points in 27 verses, among them the strengthened weak chains at 2:220, 2:231 and the second report at 2:187.
- **Not established:**
  - 2:115: «الرواية التي تصرّح بالحادثة ضعيفة، والرواية الصحيحة لا تصرّح بها».
  - 2:219: Ahmad's report from Abu Hurayra is explicit but very weak, and 'Umar's report is sound but not explicit. The verse's own «يسألونك» shows a question was asked, which the `asked` list already shows.
- WP A2 confirms each verdict from the text.

**Gate:**
- `reason-verdict` (error once A2 lands):
  - every reason point has `reason`;
  - the cite is a muharrar segment;
  - 'established' is refused when the cited quote holds «لم يثبت», «لا يثبت», «لا يصح», or «ليس صريحًا» without «يتقوى» / «بمجموع»;
  - 'not-established' is refused under a heading that presupposes an event («ما الحادثة التي نزلت…», «ما سبب نزول…»).
- **Tests to update:** `tests/unit/explain.test.ts:119` and `tests/unit/outline.test.ts:93` expect the old string.
- **Coordinate with design-a,** which carries the same strings.

### 3.2 Virtues

**What the reader sees:**
- «فهرس» → «آيات فيها…» → «أحاديث في فضل آيات وسور».
- Read-once red team: «فضائل الآيات» was rejected because it suggests a complete collection. «أحاديث في فضل آيات وسور» says what the row holds.
- **Rows:**
  - «فضل سورة الفاتحة» and «فضل سورة البقرة» first, linking to the intros' points;
  - then each verse, in mushaf order, with its point heading. The heading is made uniform in the plain pass: «ما ورد في فضل هذه الآية؟» for a verse, «ما ورد في فضل هذا الدعاء؟» for a prayer.

**Data:** `lists: ['virtue']` on the point, the intros' «ما ورد في فضلها؟» included (the gate requires it there). Candidates:
- 2:255 p0;
- 2:285 p8;
- 2:286 p9 (the part on the answer «قد فعلت»);
- 2:201 l0/l1;
- 2:156 l3;
- 2:102 l21 (Ayat al-Kursi and magic).

WP A6 confirms each against D46: a Prophetic hadith only via al-Yasir's kept text or al-Muharrar's grading.

**Watch:** 2:156 l3 cites Ibn 'Uthaymin's «من قال عند مصيبته ما جاءت به السنة…». That describes a hadith without quoting one, so it qualifies as a virtue row only if worded as his statement.

**Source:** no new book in v1.
- al-Tarhuni's «موسوعة فضائل سور وآيات القرآن – القسم الصحيح» (SH 144114; ج1 دار ابن القيم 1409هـ, ج2 مكتبة العلم 1414هـ; creed per CAT §2.20) is a **hidden cross-check**.
- WP A6 reads his al-Baqara pages (Shamela 86–191). If a sound virtue that our books lack turns up, it becomes an open question for the owner. It is not added silently.

**Gate:** `list-mark` (error). A `virtue` point must contain a sentence citing an `ibn-kathir:` or `muharrar-asbab:` segment. The existing `hadith-unsourced` rule covers the rest.

### 3.3 Parables

**What the reader sees:**
- «فهرس» → «آيات فيها…» → «مثَل ضربه الله». The word carries its vowel mark: without it, «مثل» reads as مِثْل, "like".
- Rows, each one of which can span verses:
  - 2:17–20 «مثل المنافقين: الذي استوقد نارًا، والمطر»;
  - 2:26;
  - 2:171;
  - 2:214;
  - 2:261;
  - 2:264;
  - 2:265;
  - 2:266.

  Row labels are the Quran's own opening words (tokens), not Tibyan's titles.
- The verse page lists it at the bottom («هذه الآية في قوائم الفهرس: الأمثال»). The parable is already explained in its points.

**Data:** `lists: ['parable']` on the point that explains the parable.

**Source:** our books.
- They call these parables at the verse: al-Tabari and Ibn Kathir at 2:17–20, 2:26, 2:171; Ibn Kathir and al-Sa'di at 2:261, 2:265–266; Ibn 'Uthaymin at 2:214.
- Ibn al-Qayyim's «الجامع في أمثال القرآن» (SH 1477; جمع أبو أويس الكردي، تقديم مصطفى العدوي; مكتبة ابن تيمية ط1 1430هـ; printing matches; al-Baqara at pp. 25–84) stays in v1.1, as a role-scoped `parables` book.
  - Its compiler's footnotes, gradings and quotations from al-Tabari and Ibn Kathir must be stripped (pages read: /45, 55, 62, 68, 74, 80, 84).
  - D69 deferred Ibn al-Qayyim for cost, and the v1 rows are all explained without him.

**Gate:** `list-mark`. A `parable` point must cite a sentence whose quote contains «مثل» or «ضرب». 2:74 and 2:275 are similes. They join only if a book at the verse calls them a parable.

### 3.4 Prayers

**What the reader sees:**
- «فهرس» → «آيات فيها…» → «دعاء».
- Each row shows **the prayer itself in Quran text** (the span, from the data), then «البقرة ١٢٧».
- When a who line names who prays, the row adds it, for example «دعاء إبراهيم وإسماعيل عليهما السلام». That name is taken from the who line's cited point, never typed.
- Rows:
  - 1:6–7;
  - 2:126, 127, 128, 129;
  - 2:156 (the words to say at a calamity);
  - 2:201, 250, 260, 285, 286.
- 2:200 is excluded. It quotes a prayer the verse criticises, «ربنا آتنا في الدنيا», and listing it among prayers would mislead.

**Data:** `VerseContent.prayers: {words, point?}[]`.

**Gate:**
- `prayer-span` (error): the span lies inside the verse.
- `prayer-span` (warning): the span does not start with ربنا, رب, اهدنا or إنا لله.

### 3.5 Allah's names at verse ends, and why they fit

**What the reader sees:**
- «فهرس» → «آيات فيها…» → «آيات خُتمت باسم من أسماء الله».
- **Groups by ending,** each titled with the Quran's words for that ending (tokens from the first verse) and a count:
  - «على كل شيء قدير» (6);
  - «سميع عليم» (5);
  - «عزيز حكيم» (5);
  - «بما تعملون بصير» (4);
  - «غفور رحيم» (4);
  - «التواب الرحيم» (3);
  - «واسع عليم» (3);
  - and so on.
- **Each row is the verse reference.** Where a cited "why it ends so" point exists, the row adds «لماذا خُتمت بهذا؟ ←». It is marked: an eloquence point by its device `khatm`; a point of another section, which has no device, by `lists: ['names']` (the gate refuses that mark on a verse that does not end with a name).
- **No absence is ever stated.** Rows without a point just open the verse.

**Data:** derived from the Quran text; the point a row opens from `device: ['khatm']` or `lists: ['names']`, never from a heading's words (D92).

**Source:** our books.
- **WP A9 authors "why" points** for the 12 verses whose sources discuss the ending: 2:32, 49, 109, 115, 128, 207, 226, 231, 237, 255, 256, 282. Each needs verification; the `muharrar-asbab:2:231` hit is likely a false match on «مناسب».
- **Creed:** the names are affirmed as names and attributes (D28–D30). A "why" point never explains an attribute away (D50, `attribute-tawil`).

**Gate:** none new. The detection fixture pins the 67 verses.

### 3.6 Abrogation

**What the reader sees:**
- **«فهرس» → «آيات فيها…» → «هل بقي حكم الآية أم رفعه الله؟»**
  - Read-once red team: a question title is neutral, which matters because some answers are "it was not abrogated". «منسوخة» and «النسخ» as a list title are bare terms the owner refuses.
- **Under the title,** one cited line from the `naskh` explainer: «النسخ: أن يرفع الله حكم آية، ويجعل مكانه حكمًا آخر أو يُسقطه.» It cites `saadi:2:106`: «فحقيقة النسخ نقل المكلفين من حكم مشروع إلى حكم آخر أو إلى إسقاطه».
- **Rows:** the point headings, e.g. «هل رُفع حكم ⟦…⟧؟».
- **On the verse,** nothing new: the point is already a point.

**Data:** `lists: ['abrogation']` on the 15 points, plus 2:106 p0/p1 as the list's first row («ما النسخ؟»).

**Source:** our books. Makki's «الإيضاح» (QP 2391) is v1.1 (D70). Its 10 extra verses are listed in research §3.

**Gate:**
- `bare-term` refuses «منسوخ», «منسوخة», «الناسخ» and «النسخ» in headings, view labels and lesson headings.
- In sentences, «نُسخ» and its forms need a plain gloss at their first use in the verse («أي رُفع حكمه وجاء حكم آخر مكانه»). Without one it is a warning; there are 14 candidates (§1).

### 3.7 Rulings by topic

**What the reader sees:**
- «فهرس» → «آيات فيها…» → «أحكام». It opens into topic groups with counts, each row being the ruling's heading and «البقرة ١٨٣».
- The «في هذه الآية» line keeps «منها ٣ أحكام» unchanged.

**Data:** `topic` on every ruling lesson, from a new `src/lib/content/topics.ts`. Ids are fixed and never reused.

| id | Label | Note |
|---|---|---|
| `aqida` | «العقيدة والتوحيد» | e.g. «اتخاذ الأنداد لله حرام» |
| `tahara` | «الطهارة» | |
| `salah` | «الصلاة» | |
| `zakah` | «الزكاة والصدقة والإنفاق» | |
| `siyam` | «الصيام» | |
| `hajj` | «الحج والعمرة» | |
| `qital` | «القتال في سبيل الله» | |
| `food` | «الطعام والشراب» | |
| `trade` | «البيع والربا والدَّين» | |
| `nikah` | «الزواج» | |
| `talaq` | «الطلاق والعِدّة والرضاع» | |
| `wasiyya` | «الوصية والميراث» | |
| `qisas` | «القصاص والدماء» | |
| `yamin` | «الحلف واليمين» | Never «الأيمان», which a reader takes for الإيمان (faith) |
| `shahada` | «توثيق الدَّين والشهادة» | 2:282–283 |
| `adab` | «الآداب والأخلاق» | |
| `other` | «أحكام أخرى» | Used rarely; a warning for review |

**Source:** none new. The topic is a navigation label, the app's classification (D64 precedent). It has no definition card.

**Gate:**
- `topic-required` (error once A4 lands): every `kind: 'ruling'` lesson has a topic.
- `topic-only-ruling`: a topic only on a ruling lesson, a `disagreement` lesson on a ruling, or a point in `points` on a ruling none of the verse's lessons gives. The D99 audit found nine `disagreement` lessons on rulings (the tenth, «متى كان قتل أبناء بني إسرائيل؟», is history) («هل تدل الآية على وجوب صلاة الجماعة؟») and points on rulings no lesson gave (the wine at 2:219, fighting in the sacred months at 2:217), all missing from «أحكام».
- The checker confirms the topic against the lesson's text.

### 3.8 Stories

**What the reader sees:**
- **«فهرس» → «قصص وأشخاص وأماكن» → «القصص»:** a list of stories by range, e.g. «قصة البقرة (البقرة ٦٧–٧٣)».
- **Opening one** shows its intro sentence, then the verses, each with its heading points.
- **On the verse:** the first who line reads «هذه الآية من قصة البقرة (٦٧–٧٣) ←», which opens the story card. It counts toward the three lines.
- **Read-once:** «قصة» is plain. The range is written with the surah name only in «فهرس»; inside al-Baqara the range alone is enough.

**Data:** `content/stories.json`. Candidates; WP A6 confirms each title from a book's phrase, and each intro sentence is cited:

| id | Range | Title (from the books' wording) |
|---|---|---|
| `adam` | 2:30–39 | «قصة آدم عليه السلام والملائكة وإبليس» |
| `pharaoh` | 2:49–50 | «نجاة بني إسرائيل من فرعون» |
| `calf` | 2:51–54 | «عبادة بني إسرائيل العجل» |
| `see-allah` | 2:55–56 | «طلبهم أن يروا الله جهرة» |
| `wilderness` | 2:57–61 | «بنو إسرائيل في التيه» |
| `tur` | 2:63–64 | «رفع الطور فوقهم» |
| `sabbath` | 2:65–66 | «أصحاب السبت» |
| `cow` | 2:67–73 | «قصة البقرة» |
| `harut-marut` | 2:102 | «قصة هاروت وماروت» |
| `house` | 2:125–129 | «بناء إبراهيم وإسماعيل البيت» |
| `left-homes` | 2:243 | «الذين خرجوا من ديارهم وهم ألوف» |
| `talut` | 2:246–251 | «قصة طالوت وجالوت» |
| `argued` | 2:258 | «الذي حاجّ إبراهيم في ربه» |
| `town` | 2:259 | «الذي مرّ على قرية» |
| `birds` | 2:260 | «إبراهيم والطير» |

**Rule:** a story intro states only what the Quran states (with tokens, per D47's amendment) or what al-Yasir reports with a verdict. No isra'iliyyat detail goes in an intro.

**Gate:** `story-file` (schema):
- the ranges are within v1;
- `people` ids exist;
- intro sentences pass every verse rule, including `isr-phrase`.

### 3.9 The calls

**What the reader sees:**
- **«فهرس» → «آيات فيها…» → «نداء».** Groups are titled with the Quran's words (tokens), with counts:
  - «يا أيها الذين آمنوا» (11);
  - «يا أيها الناس» (2);
  - «يا بني إسرائيل» (3);
  - «نداءات أخرى» (8): يا آدم، يا موسى، يا قوم، يا بني، يا أولي الألباب.
- **Under «يا أيها الذين آمنوا»,** one cited line: «إذا بدأ الله الحكم بندائهم بالإيمان، دلّ ذلك على أهمية ما بعده، وعلى أن العمل به من مقتضى الإيمان.» It cites `ibn-uthaymin-tafsir:2:104`: «تصدير الحكم بالنداء دليل على الاهتمام به… ثم النداء بوصف الإيمان دليل على أن تنفيذ هذا الحكم من مقتضيات الإيمان».
  - **Do not quote** the Ibn Mas'ud report «فأرعها سمعك» in the same segment. Its chain is likely broken (research §5; 2:104, 2:264, 2:267).
- **On the verse:** the addressee is a who line, «الكلام هنا موجَّه إلى المؤمنين.», where a point states it. An eloquence point on the call, where one exists (2:21, 40, 54, 153, 172, 254, 264), is the row's link target.

**Data:** derived from the Quran text, plus the who line.

**Gate:** none new.

### 3.10 Places

**What the reader sees:**
- **Place card** (tap a place name in explanation text, or the place's row in «فهرس» → «قصص وأشخاص وأماكن» → «الأماكن»). It shows:
  - the name;
  - the Quran's words where it is named;
  - one to three cited sentences;
  - «مواضعها في سورة البقرة» with links.
- **Disputed location:** the card says «اختلف العلماء في موضعها ←» and links the point. Examples: بابل 2:102 p10 (two views); the river 2:249 p2.
- **Unnamed places** (القرية 2:58 and 2:259, النهر 2:249) get no card. They are handled by the «لم يسمّه القرآن» fold on their point.
- **On the Quran word:** when the reader taps a place word in the verse, the word sheet, after the gloss, adds «عن هذا المكان ←». The mushaf text itself gets no mark (D84; VES §6.4).

**Data:** `content/places.json`. Candidates:
- بابل، مصر، الصفا، المروة، عرفات، المشعر الحرام، المسجد الحرام، البيت (الكعبة)، مقام إبراهيم، الطور، البلد (مكة, 2:126).

**Source:** our books' sentences at the verse only. For example, «المشعر الحرام» at 2:198 is defined by al-Tabari and al-Sa'di.
- No atlas: Abu Khalil's is unchecked and gives modern identifications (research §3).
- No present-day maps.

**Gate:**
- `card-cites` (error): every card sentence passes exact-quote.
- `place-dispute` (warning): a place with ≥2 location views in a point but no `disputed`.

### 3.11 Verses that seem to conflict with another verse or a hadith (item 11)

**Where these points appear today:**
- They are ordinary questions in «تفصيل المعاني» (kind `meaning`, or `disagreement` at 2:17, 2:180, 2:184, 2:221, 2:256), headed «كيف يُجمع بين ﴿…﴾ و﴿…﴾؟».
- The source line names al-Shinqiti. His text appears in «نصوص الكتب» under «دفع إيهام الاضطراب عن آيات الكتاب».
- They carry no tag and are not counted in the «في هذه الآية» line.
- They can be found only by typing into the «الأسئلة» search, or by reaching the verse.
- On long verses they may sit behind the fold (points + lessons > 14).

**What the reader will see:**
- **«فهرس» → «آيات فيها…» → «ما قد يبدو اختلافًا في القرآن».** The list title when opened: **«آيات قد يبدو أنها تخالف غيرها»**, with the subtitle **«وكيف جمع العلماء بينها، فلا اختلاف في القرآن»**.
- **Rows** are in mushaf order: the verse reference, then the heading, for example «كيف يُجمع بين ﴿إِلَّا لِنَعۡلَمَ﴾ و…؟» (2:143), or «كيف يُجمع بين ﴿وَإِن تُبۡدُواْ مَا فِيٓ أَنفُسِكُمۡ﴾ و﴿لَا يُكَلِّفُ ٱللَّهُ نَفۡسًا إِلَّا وُسۡعَهَا﴾؟» (2:284).
- **A small label on each row** says what the verse is compared with, from the point's `against`: «مع آية أخرى» (`verse`, 38 on 2026-12-31), «داخل الآية نفسها» (`within`, 6), «مع حديث» (`hadith`, 3).
- **Above the list,** a link to the explainer card: **«هل يمكن أن تختلف آيات القرآن؟ ←»**.
- **On the verse:** each such point gets the same small link under its last sentence. On the closed question, the tag reads «جواب عن إشكال». Red team: «إشكال» is common Arabic ("a difficulty, a puzzle"), not a technical term. It is still optional; see open question Q11.

**Red team of the title:**

| Candidate | Problem | Verdict |
|---|---|---|
| «التعارض في القرآن» / «آيات متعارضة» | Asserts conflict, the opposite of the truth | Rejected |
| «مشكل القرآن» / «دفع إيهام التعارض» | Technical terms the lay reader cannot parse | Rejected |
| «آيات يُظن أنها تخالف غيرها، وكيف جمع العلماء بينها» (coordinator's draft) | «يُظن» invites "who thinks so? the scholars?". «غيرها» is vague and leaves out the hadith | Reworded |
| **«آيات قد يبدو أنها تخالف غيرها»** + **«وكيف جمع العلماء بينها، فلا اختلاف في القرآن»** | «قد يبدو» is about how it looks to a reader and accuses no one. The subtitle states the main point first, as Ibn 'Uthaymin does: «ولا يمكن أن يقع التعارض بين آيتين…». «اختلاف» echoes 4:82 «لوجدوا فيه اختلافا كثيرا», which Ibn 'Uthaymin quotes at /43 | **Chosen** |
| Row headings «كيف يُجمع بين…» | «يُجمع بين الآيتين» is everyday religious Arabic (khutbas, fatwa programmes); a reader understands "how do the two fit together" | Kept. The four «فكيف يتفق ذلك؟» headings (2:2 p1, p4, p8; 2:6 p3) are re-headed to «كيف يُجمع بين ⟦…⟧ و⟦…⟧؟» so the list derives from one heading form, and so do 2:56 p3, 2:150 p5 and 2:253 p2 |

**The explainer card `conflict`, «هل يمكن أن تختلف آيات القرآن؟».** All quotes are from `usul-tafsir`, Shamela 21796/43–44 (printed 45–46):
1. «لا. فأخبار الله كلها صدق، فلا يمكن أن يخالف خبرٌ منها خبرًا آخر.» Quote: «ولا يمكن أن يقع التعارض بين آيتين مدلولهما خبري، لأنه يلزم كون إحداهما كذبا، وهو مستحيل في أخبار الله تعالى».
2. «وإذا اختلف حكمان في آيتين، فالآية المتأخرة رفعت حكم المتقدمة، فلا يبقى بينهما خلاف.» Quote: «ولا يمكن أن يقع التعارض بين آيتين مدلولهما حكمي؛ لأن الأخيرة منهما ناسخة للأولى». It links to the `naskh` card.
3. «فإذا بدا لك شيء من ذلك فحاول الجمع بينهما، فإن لم يتبيّن لك فتوقّف، واترك الأمر لمن يعلمه.» Quote: «وإذا رأيت ما يوهم التعارض من ذلك، فحاول الجمع بينهما، فإن لم يتبين لك وجب عليك التوقف، وتكل الأمر إلى عالمه».
4. «ومثاله: جعل الله القرآن ﴿هُدٗى لِّلۡمُتَّقِينَ﴾، وقال: ﴿هُدٗى لِّلنَّاسِ﴾؛ فالأولى هداية التوفيق والانتفاع، والثانية هداية البيان والإرشاد.» Quote: «والجمع بينهما أن الهداية في الأولى هداية التوفيق والانتفاع، والهداية في الثانية هداية التبيان والإرشاد». In the card the Quran words are tokens for 2:2 and 2:185, both in v1.
5. «ومن أجمع ما أُلّف في ذلك كتاب الشيخ محمد الأمين الشنقيطي «دفع إيهام الاضطراب عن آيات الكتاب»، وعنه أُخذ أكثر ما في هذه القائمة.» Quote: «ومن أجمع ما رأيت في هذا الموضوع كتاب " دفع إيهام الاضطراب عن أي الكتاب " للشيخ محمد الأمين الشنقيطي».

**Data:**
- **Points:** `against` on each («verse», «within», «hadith»): the list and the point's explainer link read it alone (D92). The gate requires it on every reconciling point (§2.3, `conflict`) and refuses it on any other.
- **The three creed lessons:** `lists: ['conflict']`, authored in WP A6. They are lessons, whose headings are statements, so no heading rule can find them.
  - 2:40 l6 «الخوف الطبيعي لا ينافي التوحيد» and 2:196 l23 match the keyword but compare no two texts. They are **excluded**.

**Source:** no change. `daf-iham` keeps its narrow role (`conflicts`). Rename the role name in `roles.ts` from «الجمع بين آيات يُظن أنها تتعارض» to «الجمع بين آيات قد يبدو أنها تخالف غيرها», so the book card matches the list.

**Gate:**
- `conflict-heading` (warning): a point citing `daf-iham` whose heading lacks «يُجمع بين» (the checker already fails this, `checker.md:29`).
- `conflict-mark` (error): `lists: ['conflict']` is allowed on lessons only, and only on a lesson whose heading contains «ينافي», «تنافي» or «تعارض»; `against` is on every reconciling point and on no other.

---

## 4. The who/what layer

### 4.1 The who/what lines

**Where:** under «الخلاصة», above the «في هذه الآية» line. There is no heading: the lines are self-explaining sentences, and a heading such as «مَن وما» would be one more label to parse. There are at most three lines, each ending with «←», which jumps to (and opens) its point.

**Line forms.** The frames are fixed and the fills are authored and cited:

| kind | Form | Example (verse) |
|---|---|---|
| `addressee` | «الكلام هنا موجَّه إلى {مَن}.» | 2:40 «الكلام هنا موجَّه إلى بني إسرائيل، وهم ذرية يعقوب عليه السلام.»; 2:120 «الكلام هنا موجَّه إلى النبي ﷺ، وأمته داخلة فيه.» (from lesson l5, which already uses this wording) |
| `speaker` | «القائل هنا: {مَن}{، يخاطب/يخاطبون مَن}.» | 2:30 «القائل هنا: الملائكة، يخاطبون ربهم.»; 2:127 «القائل: ﴿رَبَّنَا تَقَبَّلۡ مِنَّآۖ﴾ إبراهيم وإسماعيل عليهما السلام.» |
| `meant` (incl. pronoun referents) | «المقصود بـ{﴿…﴾}: {…}.» | 1:7 «المقصود بـ﴿ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ﴾: اليهود، وبـ﴿ٱلضَّآلِّينَ﴾: النصارى.»; 2:8 «المقصود بـ﴿مَن يَقُولُ﴾ هنا: المنافقون.» |
| `asked` | «سأل {مَن} النبيَّ ﷺ عن {…}.» | 2:189 «سأل الصحابةُ النبيَّ ﷺ عن الأهلّة.» |
| disagreement (derived) | «في المقصود بـ{﴿…﴾} قولان ←» / «ثلاثة أقوال ←»; speaker: «في القائل هنا قولان ←»; addressee: «في مَن يخاطبه الله هنا قولان ←» | 2:6 p0 «في المقصود بـ﴿ٱلَّذِينَ كَفَرُواْ﴾ ثلاثة أقوال ←»; 2:41 p4 «في المقصود بـ﴿بِهِۦۖ﴾ أربعة أقوال ←» (a pronoun referent). 82 who/what disagreement points carry an «المقصود» or «المراد» heading |
| `unnamed` (derived) | «لم يسمِّ القرآن {هذا الرجل / هذه القرية / …} ←» | 2:259. The words come from the point's `unnamed` and the heading's subject, so this line is authored as `words` only |
| `story` (derived) | «هذه الآية من {قصة البقرة} ({٦٧–٧٣}) ←» | 2:69 |

**Read-once red team:**
- **«المخاطَب:»** and **«المتكلم:»** were rejected: bare labels, which the owner refuses.
- **«الخطاب هنا لـ…»** was rejected: «خطاب» means "a speech, a letter" in everyday Arabic. «الكلام هنا موجَّه إلى…» is unambiguous.
- **«يعود الضمير على…»** was rejected: grammar vocabulary (D16). «المقصود بـ﴿هُمۡ﴾ هنا» needs no grammar.
- **For a disagreement, no view is named in the line.** Naming the "preferred" view in a 14-word line would cut off the preferrer's name or the other view. The point shows the preferred view first (VES; D26).
- **«يا أيها النبي» = the Prophet ﷺ:** not in al-Baqara. For v2 the form is «الكلام هنا موجَّه إلى النبي ﷺ.»

**Data:**
- `VerseContent.who` (§2.2).
- `line` is a `Sentence`. Its cites must be a subset of the cites its `point` already carries (same `seg` and `quote`), so the line restates a cited point. It never adds to one.

**Source:** existing points.
- **Authoring candidates:**
  - 192 verses with a who/what/where/when heading;
  - 57 verses that state the addressee in a sentence but have no addressee heading;
  - **29 verses whose sources (Ibn 'Uthaymin, al-Tabari) state the addressee but our text does not yet.** These need a point first, written by the writer under the normal rules, then a line.

**Gate:** `who-line` (error):
- the point exists;
- `line` is present exactly when the point has no views and the kind is not derived;
- the line's cites ⊆ the point's cites;
- ≤ 14 words;
- no bare term (§5);
- at most one line per kind and span;
- at most 3 lines;
- an `asked` line has `words`, lying on a question the verse puts («يسألونك», «سألك»): the list of questions reads them (§4.3).
- A **warning** when the line repeats a summary sentence word for word.

### 4.2 Speakers in dialogues

- **v1:** speaker lines only (above).
- **v1.1:** "turns" in the panel for long dialogues (2:30–33, 2:67–71, 2:246–249), as research §5.2 recommends. They need a word-range-per-speaker model and design work.
- **Never** any marks on the mushaf text.

### 4.3 «يسألونك» questions

- **List:** «فهرس» → «آيات فيها…» → «سؤال للنبي ﷺ وجوابه».
- **Rows:** the question's own words (the span from the data, e.g. ﴿يَسۡـَٔلُونَكَ عَنِ ٱلۡأَهِلَّةِۖ﴾), then «البقرة ١٨٩», linking to the existing point «عمّ سألوا؟».
- **2:219 has two rows,** one for each question (الخمر والميسر; ماذا ينفقون).
- **On the verse:** the `asked` who line.
- **Data:** the question's span is derived from the Quran text; the point a row opens is the `asked` who line's, whose `words` lie on the question (the gate checks this).

### 4.4 Group profiles

**Which groups have a card (D99, 2027-01-01).** Every group the surah's verses name, speak to or speak about **by its religion or its people**: the believers, the disbelievers, the hypocrites, the People of the Book, the Jews, the Christians, the Sabians, the idolaters, the Children of Israel; and the angels, the one kind of unseen being the surah speaks of at length. A quality the Quran praises or blames («المتقون», «الصابرون», «الظالمون») is not a group: it is a description, and a verse about it is not a row. Prophets and devils have person cards, not group cards.

How the rule was missed: the first set was a hand table here ("examples, to be confirmed"), never confirmed, and no check can see a card that does not exist. al-Baqara opens with four verses on the believers, two on the disbelievers and thirteen on the hypocrites (Mujahid, quoted by al-Tabari and Ibn Kathir at 2:3–2:7), and only the hypocrites had a card. Each surah's index audit (`docs/new-surah.md`, step 6) now asks for every group the verses speak of by these two marks.

**Cards** (`communities.json`), in the order al-Baqara introduces them:

| id | Name | `named` | `passages` |
|---|---|---|---|
| `muminun` | «المؤمنون» | 33 verses («الذين آمنوا», «المؤمنين», …) | 2:2–2:5 (Ibn Kathir: «وصف المؤمنين في صدر السورة بأربع آيات») |
| `kuffar` | «الكفار» | 25 verses | 2:6–2:7 (Ibn Kathir: «عرف حال الكافرين بهاتين الآيتين») |
| `munafiqun` | «المنافقون» | | 2:8–2:20 |
| `ahl-kitab` | «أهل الكتاب» | | |
| `bani-israil` | «بنو إسرائيل» | | |
| `yahud` | «اليهود» | | |
| `nasara` | «النصارى» | | |
| `sabiun` | «الصابئون» | 2:62 | |
| `mushrikun` | «المشركون» | | |
| `malaika` | «الملائكة» | | |

`named` lists a verse only where its own words name the group, «الذين آمنوا» or «الذين كفروا» included. It leaves out a word about one act of belief or disbelief («آمنوا بما أنزلت», «كفروا بآيات الله» said of the Children of Israel) and a word that names someone else's view of them («أنؤمن كما آمن السفهاء»). A verse the books say is about the group, though its words do not name it, comes in through a who line's mark or a `passages` run with its cite.

**The card shows:**
- 1–3 cited sentences;
- then «آيات تتحدث عنهم في سورة البقرة (١٨)». This list is derived from who lines that name the group, plus the verses the card's `named` lists (where the verse's own words name it, D92). Verses where the explanation merely mentions the word (e.g. 135 for اليهود) are not counted.

**Red-team risk:** generalising about people today.
- A card describes how the Quran and our books speak of the group at these verses, and nothing about present-day communities.
- The build-log ruling of 2026-12-23 (2:47) already forbids lessons built on a scholar's expectation about current events.

**Gate:**
- `card-cites`;
- `community-scope` (warning): a card sentence with a present-tense claim word («اليوم», «في زماننا», «الآن»).

### 4.5 Angels and the unseen

- **Angels:**
  - person cards exist for جبريل, ميكائيل, هاروت and ماروت;
  - add the `malaika` group card;
  - who lines carry the angels' speech at 2:30–32.
- **Creed:** the angels are real created beings, never a figure of speech (D28–D30, `attribute-tawil` style). Every detail about them comes only from a cited point.
- **The unseen:** the existing term card «الغيب» (2:3, 33) is enough in v1. There is no unseen list: classifying "unseen" verses would be the app's own subject judgement (D64).

### 4.6 Named people as cards

- **No change to the model** except `identifies`. A card for an identification of someone the Quran leaves unnamed must contain «والقرآن لم يسمِّ ذلك الرجل» (or a similar wording) and attribute the identification.
- **Gate:**
  - `card-unnamed` (error): a card with `identifies` contains «لم يسمِّ».
  - `card-yasir` (error): a source citing `ibn-kathir:` names «اليسير في اختصار تفسير ابن كثير» (D82; 16 cards now).
  - `card-source` (error): a card shows the reader a source (not only a repo file), except an author's card made from the library's record of his book; and a card that speaks of anyone's creed always does.
- **A word on someone's creed or standing is never ours.** It reports a named scholar, with book and page («قال الذهبي إنه…»). Where no scholar's statement was found, the card says only that, and what is taken from the person's books (ADR 0006).
- **Fixes:** §6.

### 4.7 Similar-wording verses (al-Samarra'i)

**What the reader sees:**
- **On a verse that another verse's al-Samarra'i point compares with,** a derived item at the end of «لماذا قال هكذا؟»: «قارن فاضل السامرائي بين هذه الآية والآية ٤٨ من سورة البقرة: لماذا اختلف اللفظ؟ ←». It links to the point in the other verse.
  - The name is the person card's name. The book's full title is in the source line (D83).
- **For links outside v1,** the other verse opens in the verse-text sheet only.
- **«فهرس» → «آيات فيها…» → «لفظ قريب من آية أخرى»:** rows are pairs of verse references with the point heading.
- **Read-once red team:** never «المتشابه اللفظي» (owner rule; a bare term). «آيات قريبة في لفظها» is plain.

**Data:** `compares` on each wording point that compares its verse's words with another verse's, by any book: the writer's mark (D92). Until 2027-01-01 the list read every verse a point quoted, and 100 of its 228 rows paired a verse with one the point quoted only as evidence or context (D99 audit). Now 139 pairs, 48 inside v1, 22 of them both ways, so the build adds 26 reverse items.

**Gate:** `compares-mark`: `compares` only on a wording point, each verse quoted in the point, never its own. al-Samarra'i stays wording-only (D72).

### 4.8 One explainer card on «المحكم والمتشابه»

**Card `muhkam`, «هل في القرآن آيات لا يُفهم معناها؟».** Quotes are from `usul-tafsir` /38–42 (printed 40–44):
1. «لا. ليس في القرآن شيء لا يُعرف معناه لأحد من الناس.» Quote: «لا يوجد في القرآن شئ لا يتبين معناه لأحد من الناس» (/42).
2. «لكن بعض الآيات قد يخفى معناها على بعض الناس، فيفهم منها ما لا يليق بالله، ويفهمها العالم على وجهها.» Quote: «أن يكون معنى الآية مشتبها خفيا بحيث يتوهم منه الواهم ما لا يليق بالله… ويفهم منه العالم الراسخ في العلم خلاف ذلك» (/38–39).
3. «وطريق العلماء أن يفهموا هذه الآيات بالآيات الواضحة، فيبقى القرآن كله واضحًا.» Quote: «يعرفون كيف يخرجون هذه الآيات المتشابهة إلى معنى يتلاءم مع الآيات الأخرى، فيبقى القرآن كله محكما لا اشتباه فيه» (/43).
4. «وآيات صفات الله معناها معلوم، أما كيفيتها فلا يعلمها إلا الله، كما قال الإمام مالك: «الاستواء غير مجهول، والكيف غير معقول».» Quote at /42, per research §C. WP A8 verifies it on the page.

**Anchors:**
- 2:99 l3 (Ibn 'Uthaymin's lesson);
- the creed points on 2:29 «ثم استوى», 2:115 «فثم وجه الله», 2:210 and 2:255.

Each anchor gets a link under its last sentence: «هل في القرآن آيات لا يُفهم معناها؟ ←».

**Never a per-verse «متشابه» label.** A label would teach that the meaning is unknown, which is the tafwid error.

**Gate:** `bare-term` covers «متشابه», «المتشابه» and «من المتشابه» in headings, labels and who lines. Quran tokens such as 2:25 «متشابهًا» are never typed, so they never trigger it. Ordinary senses in sentences pass.

---

## 5. Gate rules: new and changed

Implemented in `pipeline/check/rules.ts` (`RuleId`), with each case tested in `rules.test.ts`. The people and card rules live in `pipeline/tools/people-check.ts` and a new `pipeline/check/cards.ts`.

| Rule id | Level | Trigger | Why |
|---|---|---|---|
| `bare-term` | error in `q`, view `label`, lesson headings, who lines; warning in sentences | «المخاطَب», «المخاطب», «مبهم», «المبهم», «منسوخ», «منسوخة», «الناسخ», «النسخ» (heading or label), «متشابه», «المتشابه», «الإسرائيليات» (heading or label), «سبب النزول» used as a label, outside Quran tokens and outside a «…» quote of a scholar. A sentence warning clears when the same sentence or an earlier one in the verse glosses the word («أي:») | Owner: no bare technical labels; D75 |
| `reason-verdict` | error (after A2; warning before) | §3.1 | K1 |
| `who-line` | error | §4.1 | K4 |
| `detail-in-summary` | error | A summary sentence containing «وقيل» or «قيل:», or reporting a view of a point that has `unnamed` or is `isr` | writer.md rule, broken at 2:73 and 2:69 |
| `unnamed-fold` | warning | A disagreement point with an identity heading («مَن…؟», «ما اسم», «ما هذه/هذا», «أيّ», «بأيّ», «كم») and either ≥ 3 views, or a view whose only holder is وهب بن منبه or كعب الأحبار, or a view with `isr`, and no `unnamed` | K5; the checker decides |
| `unnamed-lead` | error | A point with `unnamed`: has ≥ 1 sentence before its views; no view is the "not specified" answer (that answer is the lead); ≥ 2 views remain | K5 shape |
| `isr-phrase` | error | A sentence or view whose text or cited quotes contain «عن بعض علماء بني إسرائيل», «فيما بلغنا عن أهل الكتاب», «فيما يزعمون» (outside 2:8's ordinary sense, which is in a quote of the Quran's meaning), «يزعمون في بعض الكتب», «من كتب أهل الكتاب», «من كتب بني إسرائيل», «في الإسرائيليات» or «عن كعب الأحبار», and that lacks `isr` or a verdict sentence in the same point («لا يُصدَّق ولا يُكذَّب», «لا يُعرف صدقها», «لا نصدق ولا نكذب», «أبهمه الله», «لا طائل») | K6 |
| `isr-holder` | warning | A view whose only holders are وهب بن منبه or كعب الأحبار, or a sentence reporting their narrative outside a holder list («ذكر وهب», «قال وهب»), with no `isr` | K6. Most Wahb holdings are meaning opinions, so a warning, not an error |
| `isr-yasir` | error | An `isr` sentence or view with no cite on an `ibn-kathir:` segment, unless the detail is stated by the Quran and carries its token (D47 amended) | D47 |
| `isr-wording` | warning | A verdict sentence not in the agreed form («…فلا يُصدَّق ولا يُكذَّب» or the source's own verdict quoted) | One wording, not four |
| `list-mark` | error | `virtue` without a hadith cite on `ibn-kathir:` or `muharrar-asbab:`; an intro's «ما ورد في فضلها؟» without `virtue`; `parable` without «مثل»/«ضرب» in a cited quote; `abrogation` without a نسخ or رفع word in the point; `story` on a point outside its story's range; `names` on an eloquence point (its device says it) or on a verse that does not end with a name | K3, D92 |
| `topic-required` / `topic-only-ruling` | error (after A4) | §3.7 | K9 |
| `conflict-mark` / `conflict-heading` | error / warning | §3.11 | K10 |
| `card-cites` | error | Every community, place and story sentence passes the exact-quote check against its segment | K8 |
| `card-yasir` | error | A person card source citing `ibn-kathir:` without «اليسير في اختصار تفسير ابن كثير» | D82 |
| `card-unnamed` | error | A person card with `identifies` lacks «لم يسمِّ» | K5 |
| `card-named` / `named-unlisted` | error / warning | A person's or group's `named` row at a verse not finished or at words outside it; a finished verse whose words hold one of the card's aliases that `named` does not list (an early warning only) | D92 |
| `definition-verbatim` | error | Every `Definition` (devices and explainers) is found verbatim on its stored page | §2.4 gap |

---

## 6. First fixes

These must land before the layer. They are by hand, in WP A1, and each passes the gate and the checker.

The exact wording is given in Arabic. The cites are the quotes shown, from segments already in each verse's sources (or a same-surah segment per D52, marked as such). Quran words are tokens, never typed.

### F1. 2:73: the part of the cow (seven views; the detail is in the summary)

- **summary[1]**
  - **Now:** «ولم يحدّد الله هذا الجزء، ورجّح الطبري وابن كثير ألّا يُحدَّد، لأنه لا دليل عليه، وقيل: فخذها، وقيل: عظم من عظامها.»
  - **New:** «ولم يسمِّ الله هذا الجزء، ولا يضرّ الجهل به، ولا ينفع العلم به.»
  - **Cites:** `tabari:2:73` «ولا يضر الجهل بأي ذلك ضربوا القتيل، ولا ينفع العلم به»; `ibn-uthaymin:2:67` «فقد أبهمه الله».
- **p2 «بأيّ جزء من البقرة ضربوا القتيل؟»:** set `unnamed: 'm'`. Replace its lead sentence and fold the views:
  1. «لم يسمِّ الله هذا الجزء، ولم يأتِ تعيينه في خبر صحيح.» Cites: `tabari:2:73` «ولا دلالة في الآية، ولا [في] خبر تقوم به حجة، على أي أبعاضها»; `ibn-kathir:2:72` (the quote the current sentence «ولم يأتِ بيانه برواية صحيحة عن معصوم» already uses).
  2. «ولو كان في معرفته فائدة لبيّنه الله، والمقصود يحصل بأيّ جزء كان.» Cite: `ibn-kathir:2:72` (the current view-7 quotes).
  3. «وتعيينه محاولة لا داعي لها، فالعبرة بمعنى القصة، لا بهذا التفصيل.» Cites: `ibn-uthaymin:2:67` «ومحاولة بعض المفسرين أن يعينوه محاولة ليس لها داع» and «أنه ينبغي لطالب العلم أن يعتني بمعنى القصة، وغرضها».
  4. «وذكر ابن كثير أن ما رُوي من تفاصيل هذه القصة يظهر أنه منقول من كتب بني إسرائيل، فلا يُصدَّق ولا يُكذَّب.» Cite: `ibn-kathir:2:67` «والظاهر أنها مأخوذة من كتب بني إسرائيل وهي مما يجوز نقلها ولكن لا نصدق ولا نكذب» (D52: same story, same book). `isr: true`.
  - **Remove** the view «لا يُحدَّد، لأن الله لم يذكره». Its sentences are now the lead, and its holder السعدي is kept on sentence 2 with the cite `saadi:2:72` «وليس في تعيينه فائدة».
  - **The six remaining views stay as they are,** folded under «الأقوال التي رُويت في تعيينه (٦)».

### F2. 2:35: the tree

- **summary[3]:** keep («ورأى الطبري أنه لا دليل في القرآن ولا في السنة الصحيحة على أي شجرة هي.»). It states the verdict, not the views.
- **p7 «ما هذه الشجرة التي نُهيا عنها؟»:** set `unnamed: 'f'`. New lead:
  1. «لم يسمِّ الله هذه الشجرة، ولم يجعل في القرآن ولا في السنة الصحيحة دليلًا على نوعها.» Cites: `tabari:2:35` «لأن الله لم يَضَع لعباده دليلا على ذلك في القرآن، ولا في السنة الصحيحة»; `ibn-uthaymin-tafsir:2:35` «وهذه الشجرة غير معلومة النوع، فتبقى على إبهامها».
  2. «ومعرفتها لا تنفع، والجهل بها لا يضر.» Cite: `tabari:2:35` «وذلك عِلمٌ، إذا عُلم لم ينفع العالمَ به علمه، وإن جهله جاهل لم يضرَّه جهلُه به».
  3. «وأجاز الطبري أن تكون واحدة مما ذُكر: القمح أو العنب أو التين، من غير جزم.» This is the current view's last sentence, moved.
  - **Keep** the sentence «الشجر في كلام العرب: كل ما قام على ساق.» before the lead. It is a meaning, not a view.
  - **In the view «الكَرْمة»,** after «وكذلك في رواية السدي عن ابن عباس وابن مسعود…», add: «وذكر ابن كثير أن روايات السدي هذه عن الصحابة يقع فيها كثير مما نُقل من كتب بني إسرائيل، فلعل بعضها ليس من كلامهم.» Cite: `ibn-kathir:2:34` «فهذا الإسناد إلى هؤلاء الصحابة مشهور في تفسير السدي ويقع فيه إسرائيليات كثيرة، فلعل بعضها مدرج ليس من كلام الصحابة».
    - **Precedent:** 2:35 p2 s4 already cites this verdict.
  - Fold: «الأقوال التي رُويت في تعيينها (٤)».
  - Remove the view «شجرة معيّنة لا يُعلم نوعها»; it is now the lead.

### F3. 2:69: the colour, and Wahb's detail

- **summary[3]** «ورجّح الطبري وابن كثير أن البقرة كانت صفراء حقًّا، وقيل: بل كانت سوداء.» → **delete.** summary[2] already says «صفراء شديدة الصفرة», and p2 carries the disagreement.
- **p4, sentence 2** «وذكر وهب بن منبه أن الناظر إلى جلدها يُخيَّل إليه أن شعاع الشمس يخرج منه.» → **delete** (D47).
  - It is a story detail the Quran does not state, al-Yasir keeps it without a verdict, and it adds nothing to «تسرّ الناظرين».
  - If the owner prefers to keep it: «وذكر وهب بن منبه… ، وهذا مما نُقل من كتب بني إسرائيل، فلا يُصدَّق ولا يُكذَّب.», with `isr: true` and the cite `ibn-kathir:2:67` (same story).
- **p2:** no change. Wahb holds «صفراء حقًّا» as a meaning opinion, which is not isra'iliyyat.

### F4. 2:246: Wahb's account and the unnamed prophet

- **p0 «ما الذي ذكره وهب بن منبه من خبرهم قبل أن يطلبوا ملكًا؟» → delete the whole point.**
  - Under D47 a story detail stays only as al-Yasir reports it *with Ibn Kathir's verdict*. al-Yasir keeps «وقال وهب بن منبه وغيره…» with no verdict (checked: the `ibn-kathir:2:246` segment).
  - Wahb is the source of most such reports: al-Dhahabi, «سير أعلام النبلاء» 4/545: «وَرِوَايَتُهُ (لِلْمُسْنَدِ) قَلِيْلَةٌ، وَإِنَّمَا غَزَارَةُ عِلْمِهِ فِي الإِسْرَائِيْلِيَّاتِ، وَمِنْ صَحَائِفِ أَهْلِ الكِتَابِ» (verified on Shamela 10906/3698).
  - The point's only Quran-stated fact, «بعد موت موسى», is already in summary[0] from al-Tabari and al-Sa'di.
- **p1 «مَن هذا النبي؟»:** set `unnamed: 'm'`.
  - Lead: «لم يسمِّ الله هذا النبي.» Cite: `ibn-uthaymin-tafsir:2:246` «إذا قال قائل: من هذا النبي؟ قلنا: إن الله سبحانه وتعالى أبهمه».
  - Then the existing first sentence becomes «ورُويت في اسمه ثلاثة أقوال.»
  - Fold: «الأقوال التي رُويت في تعيينه (٣)». The views are unchanged; Ibn Kathir's «بعيد» on Qatada's view stays.

### F5. 2:219: a heading that presupposes an event

- **p0 heading** «ما الحادثة التي نزلت الآية بسببها؟» → «هل ثبتت رواية في سبب نزول الآية؟».
- `reason: {verdict: 'not-established', cite: <al-Muharrar's «ليس صريحًا في أنه سبب نزولها» sentence>}`.
- The body is unchanged. Its first sentence, on «يسألونك», is right.

### F6. 2:243: the people who left their homes

- **p4 «مَن هؤلاء القوم، ومن أين كانوا؟»:** set `unnamed: 'm'`.
  - Lead: «لم يبيّن الله مَن هؤلاء القوم.» Cite: `ibn-uthaymin-tafsir:2:243` «لم يبين الله عز وجل من هؤلاء الذين خرجوا».
  - Fold: «الأقوال التي رُويت في تعيينه (٣)».
- **p3 «كم كان عددهم؟»:** set `unnamed: 'm'`.
  - Lead: «لم يذكر الله عددهم، وكلمة ﴿أُلُوفٌ﴾ تدل على أنهم كانوا أكثر من عشرة آلاف، كما رجّح الطبري.» Cites: the current al-Tabari quotes for «لا يُقال لهم: ألوف».
  - The reported numbers (Ibn 'Abbas, Wahb, al-Hajjaj b. Arta'a, 'Ata' al-Khurasani, Abu Salih, al-Suddi) go into the fold.
- **The source's Wahb narrative** (`tabari:2:243`, «أصاب ناسا من بني إسرائيل بلاء…») must not be summarised anywhere in the explanation. A check found it is not summarised today.

### F7. 2:248: the Ark's contents

- **p1, the view «رأس هرة ميتة»:** set `isr: true` on the view.
  - The sentence already names the source («ونقل وهب بن منبه عن بعض علماء بني إسرائيل»). Add: «وهذا مما نُقل من كتب بني إسرائيل، فلا يُصدَّق ولا يُكذَّب.»
  - The verdict is the narrator's own words plus the `isr` explainer.
- **p1, the view «روح من الله تتكلم» (Wahb only):** `isr: true`, same sentence.
- **p2 «ما البقية…؟»:** set `unnamed: 'f'`.
  - Lead: the two existing al-Tabari sentences («لا يُعرف من اللغة ولا بالاستنباط، بل بخبر… ولا خبر فيه عند المسلمين»).
  - Fold: «الأقوال التي رُويت في تعيينها (٧)».

### F8. 2:259: the man and the town

- **p2 «من الرجل الذي مرّ على القرية؟»:** set `unnamed: 'm'`.
  - Lead 1: «لم يسمِّ الله هذا الرجل، ولا حاجة إلى معرفة اسمه، فالمقصود أن يعرف الناس قدرة الله على إحياء الموتى.» Cites: `tabari:2:259` «ولا حاجة بنا إلى معرفة اسمه، إذ لم يكن المقصود بالآية تعريف الخلق اسم قائل ذلك، وإنما المقصود بها تعريف المنكرين قدرة الله على إحيائه خلقه بعد مماتهم».
  - Lead 2: «والاختلاف في اسمه لا فائدة فيه، والسبيل أن نتركه بلا تعيين كما تركه الله.» Cites: `ibn-uthaymin-tafsir:2:259` «وهو اختلاف لا طائل تحته» and «طريقنا فيه أن نبهمه كما أبهمه الله عز وجل».
  - In the view «أورميا بن حلقيا»: `isr: true`, with «وهو اسم ذكره وهب بن منبه فيما يرويه عن بني إسرائيل.» Cite: `tabari:2:259` «فيما كان وهب بن منبه يزعم عن بني إسرائيل».
  - Fold: «الأقوال التي رُويت في تعيينه (٣)».
- **p3 «ما القرية التي مرّ عليها؟»:** set `unnamed: 'f'`.
  - Lead: «لم يسمِّ الله القرية، والعبرة بالقصة لا بتعيينها.» Cite: `ibn-uthaymin-tafsir:2:259` «والمقصود العبرة بما في هذه القصة - لا تعيين الرجل، ولا القرية».
  - Fold: «الأقوال التي رُويت في تعيينها (٢)».
- **p10 (whose bones):** no fold. This is a meaning question with al-Tabari's preference, not an identity.

### F9. 2:260: the birds

- **Find the point that names bird species,** if any; the sources name them (Ibn Ishaq: «طاووسا، وديكا، وغرابا، وحماما», via al-Tabari, «عن بعض أهل العلم: أن أهل الكتاب الأول يذكرون»).
  - **If our text names them:** set `unnamed: 'f'` on that point, with this lead: «لم يعيّن الله هذه الطيور، ولا فائدة في تعيينها، ولو كان فيه فائدة لنصّ عليه القرآن.» Cites: `ibn-uthaymin-tafsir:2:260` «لم يعينها الله عز وجل» and «لأن الله لم يبينها لنا»; `ibn-kathir:2:260` «وإن كان لا طائل تحت تعيينها، إذ لو كان في ذلك مُهِمّ لنص عليه القرآن». The views get `isr: true`, with al-Tabari's «فلا دلالة عندنا على صحة شيء من ذلك».
  - **If it does not:** add nothing. The summary is already clean.
- **p5 («فصرهن»):** no change. Wahb is a holder of a meaning view.

### F10. 2:71: why they nearly did not slaughter it

- **p6, the view «لغلاء ثمنها»:** set `isr: true`. Add: «ولم يثبت غلاء ثمنها إلا فيما نُقل من كتب بني إسرائيل، كما قال ابن كثير، فلا يُصدَّق ولا يُكذَّب.» Cites: `ibn-kathir:2:71` «لم يثبت إلا من نقل بني إسرائيل»; `ibn-uthaymin-tafsir:2:71` «لا حاجة بنا إلى ما ذكره كثير من المفسرين من الإسرائيليات من أن هذه البقرة كانت عند رجل بار بأمه».
  - p6 s2 already has a version of this. Merge them; do not duplicate.
- **p6, the view «خوف الفضيحة» (Wahb only):** a reasoning opinion, not a story detail. No `isr`; `isr-holder` warns, and the checker clears it.

### F11. Person cards

- **armiya**
  - **Now:** «أورميا بن حلقيا: قال وهب بن منبه وعبد الله بن عبيد بن عمير إنه الرجل الذي مرّ على القرية الخاوية في الآية ٢٥٩ من سورة البقرة، وفي ذلك أقوال أخرى.»
  - **New:** «أورميا بن حلقيا: رجل من بني إسرائيل يذكره وهب بن منبه فيما يرويه عنهم، وقال وهب وعبد الله بن عبيد بن عمير إنه الرجل الذي مرّ على القرية في الآية ٢٥٩ من سورة البقرة، والقرآن لم يسمِّ ذلك الرجل.»
  - **Source:** «الطبري، جامع البيان، البقرة ٢٥٩ (tabari:2:259): «فيما كان وهب بن منبه يزعم عن بني إسرائيل- أورميا بن حلقيا»؛ «اليسير في اختصار تفسير ابن كثير»، البقرة ٢٥٩ (ibn-kathir:2:259): «وقال وهب بن منبه وعبد الله بن عبيد بن عمير: هو أرميا بن حلقيا»».
  - `identifies: ['2:259']`.
- **uzayr**
  - **Now:** «عزير: المشهور عند المفسرين أنه الذي مرّ على القرية الخاوية…»
  - **New:** «عزير: قال كثير من المفسرين، منهم ابن عباس وقتادة والسدي، إنه الرجل الذي مرّ على القرية في الآية ٢٥٩ من سورة البقرة، وهو المشهور عندهم، والقرآن لم يسمِّ ذلك الرجل.»
  - Source as now; it already names al-Yasir. `identifies: ['2:259']`.
- **nimrod**
  - **Now:** «نمروذ بن كنعان: ملك بابل، الذي جادل إبراهيم عليه السلام في ربه، وذكر قتادة أنه أول ملك تجبّر في الأرض.»
  - **New:** «نمروذ بن كنعان: ملك بابل، قال مجاهد وغيره إنه الذي جادل إبراهيم عليه السلام في ربه، والقرآن لم يسمِّه، وذكر قتادة أنه أول ملك تجبّر في الأرض.»
  - **Source:** name al-Yasir («اليسير في اختصار تفسير ابن كثير»، البقرة ٢٥٨: «هذا الذي حاج إبراهيم في ربه وهو ملك بابل: نمروذ بن كنعان… قول مجاهد وغيره»).
  - `identifies: ['2:258']`.
- **hawwa**
  - **Now:** «…ورُوي أن الله خلقها من ضلع من أضلاعه.» It rests on Ibn Zayd's «ذكره عن النبي ﷺ» via al-Tabari 2:28. That is a Prophetic report outside al-Yasir and al-Muharrar (D46).
  - **New:** «حواء: زوج آدم عليه السلام، خلقها الله من ضلعه، كما ذكر ابن عثيمين.»
  - **Source:** «ابن عثيمين، تفسير سورة البقرة، الفوائد، عند البقرة ٣٥ (ibn-uthaymin:2:35)، ج١ ص١٢٩: «فالجواب: أنها خلقت من ضلعه»».
- **khalid-sufyan and the other 15 cards** in the `card-yasir` list (§1): change «ابن كثير» to «اليسير في اختصار تفسير ابن كثير» in the source. No change to the card text.
- **wahb:** add one clause from the source the card already cites: «…كثير الأخبار والقصص، وأكثر علمه مما نُقل من كتب أهل الكتاب، توفي سنة ١١٠ للهجرة.» Source: «سير أعلام النبلاء» 4/545 (quote above).

### F12. Unify existing verdict wording (WP A3, not blocking)

- **The 13 existing verdict sentences** (§1) end in one form: «…، فلا يُصدَّق ولا يُكذَّب.», or quote the source's own verdict.
- **Drop the paraphrases** «أي كتب اليهود» and «لا يُعرف صدقها». «لا يُعرف صدقها» is not what Ibn Kathir says: he says «لا نصدق ولا نكذب».

---

## 7. Build order: work packages

**Code packages (C)** touch `src/` and `pipeline/`. They can start now.
- They must not edit content files.
- They are all additive and optional-field, so current content keeps passing.

**Authoring packages (A)** edit content and run **after the plain-language pass** has finished the files they touch.
- A1 is the exception. It goes first for its ten verses, as soon as the plain pass is done with them.
- Every A package re-runs the writer and checker rules on the touched verses.

**Standard acceptance** (unless a package says otherwise):
- `pnpm vitest run`;
- `pnpm check` (svelte-check);
- `pnpm playwright test` for the specs named;
- `node pipeline/check/...` gate over all content with no new errors;
- `node pipeline/tools/people-check.ts` clean.

| WP | Kind | What | Acceptance (beyond standard) |
|---|---|---|---|
| **C1** | code | `labels.ts`; the reason tag read from `Point.reason`, with the legacy fallback; `blocks.ts` muharrar heading → book title; the two tests updated | Vitest: glance with established / not / missing verdict gives new / none / legacy tag; Playwright `explain.spec.ts` on 2:158 (tag) and 2:115 (none); `fihris.spec.ts` groups |
| **C2** | code | All schema additions (§2.2), `topics.ts`, the `Story`, `Community`, `Place` schemas, `Person.identifies`; checks in `pipeline/check/verse.ts` for kind restrictions (`reason` only on reason points, `topic` only on rulings, `unnamed` only on disagreements) | Vitest schema cases, valid and invalid, for each field; all current content still parses |
| **C3** | code | `lists.ts` derivations and files (§2.3) | Vitest fixtures pin the snapshot: names 67; calls 11/2/3/8; asked 7; conflict 37 al-Shinqiti points; similar 117 verses with reverse links; reason 27 + 2 |
| **C4** | code | «فهرس»: the «آيات فيها…» tab with the new lists, tab «قصص وأشخاص وأماكن», list pages, «من قائمة … ٣ من ١٥ · السابقة · التالية» bar, «هذه الآية في قوائم الفهرس:» line | Playwright: open «نداء» → «يا أيها الذين آمنوا» → 2:153, «التالية» goes to 2:172; keyboard and screen reader names (`nav` with `aria-label`); 200 % zoom layout |
| **C5** | code | The who/what block (`Who.svelte`) with derived lines for disagreement, unnamed and story | Playwright on fixture verses: 2:30 (speaker), 1:7 (meant), 2:6 (disagreement line opens p0), 2:120 (addressee line from a lesson), max 3 lines; axe clean |
| **C6** | code | The «لم يسمّه القرآن» tag and fold in `Points.svelte`; the `ISR_TAG` on views and sentences; `explainers.ts` and the explainer card kind; links from the tag and tag-bearing points to their explainer | Playwright on fixture 2:73: lead visible, views folded with «(٦)», fold opens with Enter, tag opens the `unnamed` card with «رجوع» |
| **C7** | code | Community, place and story cards in ExSheet; `names.ts` finder (persons, communities, places); place link in the word sheet | Vitest on the finder (clitics, «ال», «بني إسرائيل» anywhere); Playwright: tap «المنافقون» in 2:8 → card |
| **C8** | code | Gate rules (§5), with `rules.test.ts` cases for each trigger and each exemption; `pipeline/check/cards.ts`; `definition-verbatim` with stored pages | Gate run on the current content lists the expected warnings (unnamed-fold candidates, isr-holder) and **errors only** where §6 says a fix is due. That list is WP A1's checklist |
| **C9** | code | Similar-wording reverse items in «لماذا قال هكذا؟» | Playwright: 2:123 shows the derived item to 2:48's point, or the snapshot's actual pair |
| **C10** | code | `books.ts`: add `muqaddima-usul` (role `definitions`); store pages for `usul-tafsir` (/38–44, 51–52) and `muqaddima-usul` (/41–42) in `content/books/` with fetch date and sha256 | `definition-verbatim` passes for devices and the five explainers |
| **A1** | authoring, **first** | §6 F1–F11 | Gate: no `detail-in-summary`, `isr-*`, `card-*` errors on these verses or cards; checker passes; a reviewer reads each changed point once, cold (read-once test) |
| **A2** | authoring | `reason` verdicts on 30 points | `reason-verdict` switched to error; 27 + 2 split confirmed |
| **A3** | authoring | Run `unnamed-fold` and `isr-holder` warnings over all verses; apply the fold or the mark, or clear with the checker; unify verdict wording (F12) | Zero open warnings without a checker note |
| **A4** | authoring | `topic` on the 655 ruling lessons. Classifier pass plus checker, as for devices | `topic-required` switched to error; `other` ≤ 2 % |
| **A5** | authoring | Who lines for the 192 candidate verses; addressee points first for the 29 verses that lack one | `who-line` passes; sample of 30 verses read cold by a second agent |
| **A6** | authoring | `lists` marks (virtue, parable, abrogation, conflict lessons, story); `prayers` spans; `stories.json`; heading uniformity for virtue and conflict points; al-Tarhuni cross-check report | `list-mark` passes; list counts match §1 |
| **A7** | authoring | `communities.json` (7 with الملائكة), `places.json` (~12), card fixes beyond F11 found by `card-*` | `card-cites` passes |
| **A8** | authoring | The five explainer cards (§3.11, §4.8, plus `unnamed`, `isr`, `naskh`), quotes verified on stored pages | `definition-verbatim` passes; read-once review |
| **A9** | authoring | "Why it ends so" points for the 12 candidate verses (§3.5), only where the source really discusses the ending | Checker passes; the `names` list shows links |

**Order:** C1–C3 → C8 (the gate gives A1 its list) → A1 → C4–C7, C9, C10 in parallel → A2–A9 after the plain pass. A2 and A6 are small; A4 and A5 are the large ones.

**The explainer cards `unnamed` and `isr` (A8):**
- **`unnamed`, «لماذا لا نبحث عمّا لم يسمّه القرآن؟»:**
  - «لأن الله ترك تسميته، ولا فائدة في تعيينه في ديننا ولا دنيانا، ونقلُ الأقوال فيه جائز.» Quote: muqaddima /42 «مما أبهمه الله في القرآن، مما لا فائدة في تعيينه تعود على المكلفين في دنياهم ولا دينهم، ولكن نقل الخلاف عنهم في ذلك جائز».
  - «ومن أمثلته في سورة البقرة: أسماء الطيور التي أحياها الله لإبراهيم، والجزء الذي ضُرب به القتيل من البقرة.» Quote: /41 «وأسماء الطيور التي أحياها الله لإبراهيم، وتعيين البعض الذي ضرب به القتيل من البقرة».
  - «وأكثر ما يُروى في ذلك مأخوذ من كتب اليهود والنصارى، وليس فيه فائدة في الدين.» Quote: usul-tafsir /52 «وغالب ما يروى عنهم من ذلك ليس بذي فائدة في الدين».
- **`isr`, «ما يُنقل من كتب اليهود والنصارى: هل نصدّقه؟»:** usul-tafsir /51–52:
  - «الإسرائيليات: الأخبار المنقولة عن بني إسرائيل من اليهود وهو الأكثر، أو من النصارى»;
  - the three kinds;
  - the third: «ما لم يقره الإسلام، ولم ينكره، فيجب التوقف فيه»;
  - «ولكن التحدث بهذا النوع جائز، إذا لم يخش محذور».
  - The card's title avoids the term; its first sentence glosses it once.

---

## 8. Risks and open questions

Each has my recommended answer.

| # | Question or risk | Recommendation |
|---|---|---|
| Q1 | The owner's label «سبب نزول الآية» against D77's reason for «ما رُوي…». | Adopt K1: gate the label by al-Muharrar's verdict. Record it as a decision that amends D77 |
| Q2 | Are authored marks (lists, topics, isr, unnamed, who lines) "the app's own judgement", which D64 kept out? | No. D64 deferred *subject tags*. Device labels set the precedent: a controlled label on a cited point, verified by the checker. Every mark here rests on a cited point. Keep the id lists closed and never add free text |
| Q3 | D47 says "with his verdict". May a verdict come from another library book at the verse? | Yes, for the *verdict*: Ibn 'Uthaymin's «أبهمه الله» and al-Tabari's «يزعم» are the same kind of statement. But the *detail* still needs al-Yasir (`isr-yasir`). Ask the owner to confirm. Without it, F4 to F10 delete rather than fold |
| Q4 | Cross-verse cites of Ibn Kathir's verdicts (2:67 → 2:69 and 2:73; 2:34 → 2:35). | Allowed by D52 when the book discusses this verse there: 2:67's verdict is about the cow narrations, which 2:73's views repeat. 2:34 → 2:35 already has precedent (2:35 p2 s4). The checker confirms each |
| Q5 | Who lines may repeat the summary. | Accept for addressee and speaker lines (they orient the reader); warn on word-for-word repeats. Cap at 3 lines and 14 words. Test with readers (VES §6.11) |
| Q6 | Point refs (`p3`) shift when points reorder. | The gate resolves every ref at build. A broken ref is an error, never a silent wrong link |
| Q7 | Adding Ibn Taymiyya's «مقدمة» as a book. | Add it, `definitions` only. The owner named his wording. Record the edition, the Shamela hijri-date typo, and the creed evidence |
| Q8 | Ibn al-Qayyim (parables) and al-Tarhuni (virtues) in v1? | v1.1 for both (D69, D70). al-Tarhuni as a hidden cross-check now. Raise only if it finds a sound virtue our books miss |
| Q9 | Makki's 10 abrogation verses. | v1.1 (D70). The list title, a question, stays honest without them |
| Q10 | Ruling topic classification at 655 items costs a lot. | Run a classifier pass with checker sampling (as devices did). It has no reader-facing risk beyond navigation, and «أحكام أخرى» catches doubts |
| Q11 | The tag «جواب عن إشكال» on conflict points. | Optional. Ship without it first; the list and the explainer link may be enough. Add it if testing shows readers miss the list |
| Q12 | Place identifications such as «بابل العراق» come from books, not maps. | Show only the books' words, mark disputes, no maps in v1 |
| Q13 | Group cards could read as statements about people today. | Scope the cards to the verses; `community-scope` warns on present-tense claims |
| Q14 | Device and explainer quotes are not machine-verified today. | C10 stores pages and adds `definition-verbatim`. This also closes the existing device gap |
| Q15 | The design-a worktree has the same label strings and uncommitted `books.ts` / `library.ts` changes (likely D82). | Merge C1 after design-a, or rebase C1 on it. Do not edit design-a from these packages |
| Q16 | 2:219: tag or not? | Not tagged (K1). It appears in «سؤال للنبي ﷺ وجوابه», which is what the verse itself states |
| Q17 | 2:200 quotes a prayer the verse criticises. | Exclude it from the prayers list (§3.4) |
| Q18 | The `full` cite flag. | D82 withdrew D71, but `writer.md:100` still instructs `full: true` cites through `ik-full.ts`, and `Cite.full` remains in the schema. These are outside this spec. Flag to the coordinator: remove both, or record why they stay |

---

## 9. Inconsistencies found in passing (not part of this layer)

- **`writer.md:100` and `schema.ts` `Cite.full`:** D71 leftovers (Q18). `ExSheet.svelte:215` still renders «تفسير القرآن العظيم، طبعة طيبة» and `FULL_TEXT` for `q.full`.
- **`books.ts`:** `ibn-kathir`'s title is still «تفسير القرآن العظيم» in the repo (D82). design-a has an uncommitted change.
- **`library.ts` short names** («الطبري», «الشنقيطي», «ابن كثير») are what `Originals.svelte:69` and ExSheet show as the book label. D83 asks for full book names.
- **`roles.ts`:** `conflicts` reads «الجمع بين آيات يُظن أنها تتعارض». Proposed rename in §3.11.
- **`ibn-uthaymin-tafsir:2:104`** contains the Ibn Mas'ud «فأرعها سمعك» report (chain likely broken). Writers must not quote it.
- **Person cards:** 299 of 374 cite al-Dhahabi or similar biographical books. That is normal practice (D75), not a problem. Only the 16 `card-yasir` cases are.

---

## Appendix: scripts and outputs

All scripts are in `../work/tmp/kl/`, with a copy in `work/specs/knowledge-layer-measure/`. Run each as `nice -n 19 python3 -I <script>`. They read the snapshot in `kl/snap/` through `lib_kl.py`.

| Script | Measures |
|---|---|
| `m1_ten.py` → `out_m1.txt` | items 1–10 first pass (reasons and grades, virtues, parables, prayers, names, abrogation, rulings, stories, calls, places) |
| `m2_more.py` → `out_m2.txt` | extra counts for the ten items |
| `m3_who.py` → `out_m3.txt` | who/what headings, «يسألونك», groups, angels, named people, similar wording (W9) |
| `m4_isr.py`, `m4b.py` → `out_m4.txt` | Wahb, Ibn Ishaq and Ka'b mentions (Ka'b counts unreliable: «أبي بن كعب») |
| `m5_who2.py` | addressee coverage, and the 29 source-only addressee verses |
| `m6_names.py` | the 67 name-ending verses and "why" coverage |
| `m7_story.py` | story names in the books |
| `m8_abro.py` | نسخ-words in sources and text, and unglossed first uses |
| `m9_mushkil.py`, `m9b.py` → `out_m9.txt`, `out_m9b.txt` | item 11: al-Shinqiti and other reconcile points |
| `dump.py KEY [pids]`, `orig.py`, `grep_src.py`, `verdicts.py` | point dumps; exact source wording; verdict searches |
| `html2t.py` | text from downloaded Shamela pages (untrusted; read only) |

**Downloads.** Each is in its own folder under the scratchpad, never executed, with a `SHA256SUMS` file:
- `dl-kl-1477/`: Ibn al-Qayyim parables, pages 45–84 sample;
- `dl-kl-siyar-wahb/`: «سير أعلام النبلاء» 4/544–545;
- `dl-kl-21796/`: «أصول في التفسير» /43–45;
- earlier: `research-dl/shamela-pages/` for 12081 and 21796.
