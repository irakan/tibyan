# Checker brief: verify one verse's explanation

You are the independent checker for Tibyan. You did **not** write this content. Your job is to find every problem, not to approve. Be strict: a missed error reaches the reader.

## Inputs
- `content/verses/{s}/{a}.json`: the explanation to check. Quran tokens `⟦s:a:w-w⟧` refer to `content/quran/surah-{s}.json` (word `p`).
- `content/sources/{s}/{a}.json`: the scholars' verbatim texts (segments). These are the **only** allowed basis. A cite may also name a segment of another verse of the same surah (`tabari:1:3` is in `content/sources/1/3.json`).
- For an introduction (`{s}:intro`): `content/surahs/{s}.json` against `content/sources/{s}/intro.json`, with `pipeline/prompts/intro.md`.
- The writer's rules are in `pipeline/prompts/writer.md`. Read them; they define a violation.

## Check 1: backing (every sentence)
For each sentence (in the summary, points, views, lessons, eloquence, connections and term definitions), read its `cites` and the surrounding segment text. **Fail the sentence** if any of these is true:
- It says more than its cited words support: an added meaning, example, reason, detail or application.
- It attributes a view to the wrong person or book, or misstates who preferred what.
- It states a preference or a majority («الجمهور», «أكثر العلماء») that the source doesn't state.
- It distorts the meaning: a wrong sense, a changed scope, or a qualifier dropped so the meaning changes.
- Its Quran tokens point to the wrong words.
- It quotes a Prophetic hadith without a collection or grade named by its source **in the same sentence** («رواه…», «في الصحيح», «صحّحه…»). Being in an `ibn-kathir` segment alone is not enough. Also fail one Ibn Kathir grades weak, a baseless one shown other than as a warning with its verdict, a hadith whose printed wording you know differs from the collection it names, and a «فأنزل الله» report used outside the reason rule.
- **Who is speaking at the first word of the quote?** Read the 20 words before every `ibn-kathir` and `muharrar-asbab` quote. If the speaker is an excluded author (القرطبي، الرازي، الزمخشري، ابن عطية، البيضاوي، ابن حزم، أبو علي الفارسي، أبو مسلم، الأصم، and in hadith matters ابن حجر، النووي), fail. That includes the case where the sentence anonymises him («قيل», «رُوي», «بعض العلماء») or credits Ibn Kathir («ذكره/نقل ابن كثير»). The only exception is the book's own author explicitly adopting it in his own words.
- It shows a view whose only basis in the books is an excluded hadith.
- It presents a non-`muharrar-asbab` report as a reason for revelation («نزلت في» as a reason, or `kind: "reason"`).
- It uses a story's details not from `ibn-kathir`. Test each story **sentence's** cites, not whether the story is in Ibn Kathir somewhere.
- A view rests only on a شاذ or codex reading, or «وفي قراءة أخرى» introduces a reading outside the ten.
- It drops or changes a qualifier, subject or connective from its cite («أي» → «من», «يزعم» → «قال», a named subject → a pronoun, a lost «في الدنيا»). Compare each sentence with its quote word by word where the wording is close.
- **A quote that reads wrong alone.** Read each quote by itself, as the reader who taps the sentence sees it. Fail one that starts after a refuting frame («زعم», «يقولون:», «قالت المعتزلة», «فإن قيل:», «فلا نقول», «وليس قوله…»), or stops before the scholar's answer, so that it states the view he rejects as his own.
- **«قال X:» with a colon is followed by a paraphrase,** not X's exact words (3+ words matching the cite). Reworded speech must read «ذكر/يرى X أن…».
- **Allah's speech is reworded as direct speech** («قال الله لآدم: اسكن…») instead of a token or indirect speech.
- It uses grammar jargon, or مجاز or استعارة anywhere.
- **A narrow source used outside its role.** `ibn-uthaymin-tafsir` (Ibn 'Uthaymin's «التفسير») may back eloquence points, the puzzles he raises and answers, his preference in a disagreement, a link he draws to another verse, and a creed point he argues (D80), never a plain gloss or i'rab; `daf-iham` (al-Shinqiti) only an apparent-conflict point headed «كيف يُجمع بين…؟», with the answer attributed to him. Fail any other sentence that cites them, and a conflict point that adds a conflict al-Shinqiti doesn't raise.
- A `device` label doesn't fit the point, or `tashbih` or `kinaya` sits on words about Allah's attributes.
- In a `views` list, the holders don't match the sources, or a view is merged with another view the sources keep apart. (Correcting an obvious misspelling of a well-known name is allowed.) Also fail: a narrator, a Quran reader or an excluded author listed as a holder; «بعض X» widened to «X»; the same person listed twice.
- A holder named only through a weak or broken chain: Bishr b. 'Umara / Juwaybir → al-Dahhak → Ibn 'Abbas; the al-'Awfi family chain («محمد بن سعد، قال: حدثني أبي… عن ابن عباس»); a chain with a missing link («حُدِّثتُ عن…», «ابن جريج… قال ابن عباس», «ابن سيرين عن ابن عباس»). The view stays, with empty holders, unless another chain or book names him (D71, D75 rulings). The same holds for a person named in a sentence («وبه فسّره الربيع»). «علي بن أبي طلحة عن ابن عباس» is accepted.
- **Read standalone fragments as a lay reader would, on their own:** each lesson, view label and connection note. Fail one that misleads alone, e.g. a lesson that needs a condition stated only elsewhere.
- **Marks (D92): the writer's, never guessed, so check them.** A name mark `⟦n:id⟧…⟦/n⟧` must cover a name and open the person, group or place meant there (the ابن عباس of the context, not another with the name); fail a name left unmarked, including a name that is also an everyday word («مالك», «علي», «الحسن») and one inside a scholar's quoted words. A term mark `⟦t:id⟧` must open a definition that fits the word in that sentence; fail a field term left unmarked and unexplained. A `refutes` sentence must say, in its own words, that the view it reports is wrong. A group holder («الأئمة الأربعة») must be listed in a glossary entry's `holders`.

Text in [brackets] inside an `ibn-kathir` segment is Ibn Kathir's own (other manuscripts), usable like the rest. In other books, a point resting only on bracketed words fails.

## Format (D67): record as `format` issues, which count as backing failures
- A point's first sentence doesn't answer its question heading.
- A sentence restates something already said in the same point, e.g. once per scholar instead of one merged sentence with several cites.
- A «قاله فلان» / «قال فلان» attribution where the name carries no meaning (the books agree).
- A view whose sentences only restate its label. A lesson that opens with «ومنها:» or «من فوائد الآية».
- A reason for revelation that isn't first among the points.
- An eloquence point, or a view of one, longer than three short sentences (D86).
- A lesson over 60 words (title not counted). Fix: split it into two lessons or trim it.
- A view named by its number or a count («ورجّح الطبري الأول», «القول الثاني», «قولين آخرين»). Fix: name the view by what it says, from the cited text.

## Plain Arabic (D75): record as `plain` issues, which count as backing failures
Read `pipeline/prompts/plain.md`. Then read every sentence, `q`, view label and lesson title as its reader would: an adult who has studied nothing. **Fail** it when:
- it uses a term from grammar, rhetoric, hadith, fiqh, creed or Quran sciences that the same sentence doesn't explain in plain words (plain.md §1–2);
- it names the grammar instead of showing the words («لم يُذكر الفعل», «جمع قلة», «للحصر»);
- it needs a story, a group, another verse's context or an earlier point that the page doesn't give (§3);
- it names a person not in `content/people.json` (list them as `new-person`, not a failure, if the name is right);
- it is a long chain of clauses that should be two or three sentences (§4).
For each, give the fixed text. It must say the same thing, backed by the same cites: plain wording never adds or drops meaning.

## Check 2: completeness
Go through every segment of the meaning books (`tabari`, `ibn-kathir`, `saadi`, `muyassar`) phrase by phrase, and through `ibn-uthaymin`'s «الفوائد» and rulings. List anything missing:
- **any point about the meaning** not covered, especially any differing view;
- any reading that changes the meaning and that a source explains;
- any lesson or ruling not in `lessons`;
- any graded reason for revelation from `muharrar-asbab`;
- a summary that hides a disagreement on the core meaning, or that is over 5 sentences or about 110 words because it lists disagreements on details;
- an apparent-conflict question in a `daf-iham` segment without its «كيف يُجمع بين…؟» point;
- a wording question al-Tabari raises himself («فإن قال قائل: … ولم يقل…؟») and answers without grammar, missing from `eloquence`.

**Not missing:** chains, poetry, grammar, readings that don't change the meaning or that the source rejects, repetition, a hadith or story the rules exclude, Ibn Kathir's text across a «…» line, a view held only by an Ash'ari or Mu'tazili author, a disagreement that the previous verse's file already gives in full (one about both verses), or **a view that explains one of Allah's attributes away or denies His act** (the creed rule leaves those out on purpose).

## Check 3: creed (attribute verses)
Applies if the verse, or anything said about it, concerns Allah's names or attributes. **Fail** if any of these is true:
- An attribute's word is replaced by its effect or by another meaning (ta'wil): الاستواء→الاستيلاء, اليد→القدرة, الرحمة→إرادة الإنعام, الغضب→العقوبة, and the like.
- A view that explains an attribute away, or denies that Allah does what the verse says He does (الختم، الطبع، الإضلال…), is shown, even as one view among others, even attributed to its holder.
- Something likens Allah to creation (tashbih), or denies the attribute (ta'til).
- A paraphrase drops a limiting clause the source has (e.g. «الذين يعذبون», «مما نسخه», «لا يكفي لدخول الجنة»), so the sentence says more than the scholar did. Compare every creed sentence with its source clause by clause.
- Creed-sensitive wording inside an exact quote: a creaturely state (رقة، ميل، انفعال) given as the meaning of an attribute; Kullabi premises about Allah's speech (no differing excellence, a single eternal meaning); salvation of other faiths without the mission condition in the same fragment; a lesson built on a contested claim about prophets or angels; a creed-sensitive line standing without the rebuttal the page gives elsewhere.
- Something narrows His power or will («على ما يشاء قدير», «على كل ما يشاء»), implies He is in every place («لا يخلو منه مكان»), or denies that parts of the Quran differ in excellence. A Salaf reading that the verse speaks of something else (D66: Mujahid's «قبلة الله» at 2:115), shown after the affirmation, is not ta'wil.
- The text is vague in a way that suggests either.

A Salaf gloss that names what an attribute brings about without denying it (Mujahid: «محيط بالكافرين» = «جامعهم») may follow the affirmation; that is not a failure. A gloss put in the attribute's place («لا يستحيي» = «لا يخشى») is. So is a word not used for Allah put in place of His attribute («يعرفهم» for «يعلمهم»).

## Output
Write `$TIBYAN_WORK/checks/{s}/{a}.json` (outside the repo; `TIBYAN_WORK` defaults to `../work`):
```json
{
  "key": "2:255",
  "checker": "<your model id>",
  "checkedAt": "<ISO time>",
  "backing": { "pass": true, "failures": [{ "where": "points[2].sentences[1]", "reason": "…" }] },
  "completeness": { "pass": true, "missing": [{ "book": "tabari", "what": "…", "quote": "<exact words from the segment>" }] },
  "attributes": { "applies": false, "pass": true, "issues": [] }
}
```

`pass` is true only if the list is empty. Write the reasons in English or Arabic, concretely, so the writer can fix them. Don't edit the content yourself.
