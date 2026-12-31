# Tibyan

Tibyan gathers what the scholars said about each verse, across their books, into one plain Arabic explanation
worded by AI, with every sentence tied to the exact words of its book. These are the project's own words, with the Arabic the reader sees.

## Language

### The explanation

**Explanation** (الشرح):
The text Tibyan shows for one verse: what the scholars said about it across several books, gathered into one and
worded by AI.
_Avoid_: tafsir (that is the books), commentary, answer

**Book**:
A scholar's work the explanation may quote, chosen for one or more roles, in a named printed edition.
_Avoid_: source (too loose), reference

**Segment**:
A passage of a book, in its exact words, filed under the verse it explains.
_Avoid_: excerpt, chunk

**Quote**:
The exact words of a segment, 3 to 40 of them, that a sentence rests on.
_Avoid_: citation, evidence

**Cite**:
The tie from one sentence of the explanation to its quote.
_Avoid_: reference, source, footnote

**Mark**:
The writer's tag around words in a sentence that the reader can tap: a name (`⟦n:ibn-abbas⟧ابن عباس⟦/n⟧`, opening a
person's, a group's or a place's card) or a term (`⟦t:taqwa⟧التقوى⟦/t⟧`, opening its definition). The app links only
what is marked (ADR 0023).
_Avoid_: tag, link, underline (that is how a mark looks)

**Books' texts** (نصوص الكتب):
The segments shown under the explanation; also all a verse shows when its explanation failed the checks.
_Avoid_: originals (the word in the code), sources

**Summary** (الخلاصة):
The verse's meaning in a few sentences, at the top of the explanation.

**Point** (تفصيل المعاني):
One question about the verse, as its heading, and the answer under it.
_Avoid_: section, item

**Disagreement** (فيها قولان، فيها أقوال):
A point whose answer is two or more views.
_Avoid_: dispute, controversy

**View** (قول):
One position in a disagreement, with its holders.
_Avoid_: opinion, interpretation

**Holder**:
A person a view is credited to: a Companion, a Successor or a scholar, or a group the glossary defines («الأئمة الأربعة»).
Every holder opens a person's card or that group's definition; who he is, and whether two names are one man, his card
says.
_Avoid_: author (unless he wrote the book), source

**Preference** (اختاره):
The view a scholar says is right, shown as his.

**Lesson** (ما استنبطه العلماء من الآية):
A ruling or lesson a named scholar drew from the verse.
_Avoid_: benefit, takeaway

**Wording point** (ما قاله العلماء في ألفاظ الآية):
A point on why the verse uses a word or an order of words, always naming the scholar.
_Avoid_: eloquence (the word in the code), "why Allah said"

**Rhetoric name** (اسم الأسلوب):
The name of a rhetorical device, from a closed list, given to a wording point.
_Avoid_: device (the word in the code), figure of speech

**Hard word** (معاني الكلمات):
A word of the verse whose meaning is quoted from a book on the Quran's rare words.
_Avoid_: gharib, vocabulary

**Term**:
A religious or technical word in the explanation that a book defines, tapped to read the definition. The definition
is the verse's own (its books') where they give one, else the one in `content/glossary.json`, which holds each term
once, from a tafsir book or from one of Ibn 'Uthaymin's books on creed, fiqh and hadith, with its page. A glossary entry
may also say what the term is in creed (`creed`: a sect, Ahl al-Sunna, or a word that judges a creed), and, for a **field
term**, the spellings the content check looks for (`forms`): never in a heading, and marked or explained at its first use
in the verse (ADR 0024).
_Avoid_: glossary entry, jargon

**Previous-verse link** (صلتها بما قبلها):
How the verse follows from the one before it, as a book states it.

**Verses the scholars cite** (آيات استشهد بها العلماء):
Other verses the scholars use to explain this one: a verse of the same meaning, or one they cite as evidence or an
example. Its note says which, from the book.
_Avoid_: related verses, cross-references, «آيات في معناها» (it promised the same meaning, D98)

### Creed and reports

**Salaf creed**:
The creed of Ahl al-Sunna wa al-Jama'a as the Salaf held it; every book's author must follow it.

**Excluded author**:
An Ash'ari, Maturidi or Mu'tazili author (or one the project counts with them). Never quoted and never named.
_Avoid_: rejected source

**Attribute** (صفة):
One of Allah's names and attributes, affirmed as it came.

**Explaining away** (تأويل):
Replacing an attribute's meaning with something else, such as its effect; a view that does so is not shown.
_Avoid_: interpretation (too broad)

**Al-Yasir**:
«اليسير في اختصار تفسير ابن كثير», the only way Ibn Kathir is quoted.
_Avoid_: Ibn Kathir's tafsir, the abridgement

**Committee**:
The scholars who made al-Yasir; their words in its brackets, such as a hadith's source and grade, are credited to
them.

**Weak route**:
A chain of narration through a narrator the hadith critics abandoned or called weak; a report that rests on it alone
makes no one a holder.
_Avoid_: weak hadith (a grade, not a route)

**Reason for revelation** (سبب نزول الآية):
An event the verse came down about, as «المحرر في أسباب نزول القرآن» establishes it.
_Avoid_: «نزلت في» from other books, occasion

**Story from the People of the Book** (منقول من كتب اليهود والنصارى):
A story detail that comes from the books of the Jews and Christians rather than from the Quran or the Sunnah.
_Avoid_: isra'iliyyat (unexplained), legend

**Reading** (قراءة أخرى):
Another canonical way of reciting a word, shown only when it changes the meaning.
_Avoid_: variant, version

### The checks

**Content check**:
The script that must pass before a verse is published: quotes, structure, creed rules and plain-language warnings.
_Avoid_: the gate (the word in the code), validation, linter

**Checker**:
A second AI, separate from the writer, that judges whether each quote backs its sentence, whether anything is missing,
and whether the creed is right.
_Avoid_: reviewer (no person reviews)

**Brief**:
The written instructions an AI is given for writing or checking.
_Avoid_: prompt

**Ready**:
A verse whose explanation passed every check and is shown.

**Originals only**:
A verse whose explanation did not pass, so only the books' texts are shown.
_Avoid_: failed, rejected

### The reader

**Mushaf page view** (صفحات المصحف):
The real printed pages of the 1441 AH Madinah mushaf.

**Verse by verse view** (آية بعد آية):
The surah as flowing text, one verse after another.

**Understood mark** (فهمتُها):
The reader's own mark that they have understood a verse; it counts toward their progress.
_Avoid_: done, read, complete

**Index** (الفهرس):
The page that browses the explanations by question, by rhetoric name, and by lists and cards.
_Avoid_: search, catalogue

**List** (قوائم الآيات):
A set of verses in the index that share something, such as an established reason for revelation. A list reads its
rows from marks and fields the writer fills, never from the words of a heading or a sentence (ADR 0023).
_Avoid_: tag, category

**Seeming conflict** (ما قد يبدو مخالفًا لغيرها):
A point that reconciles the verse with another text that seems to say otherwise. Its `against` says what that text
is: another verse («مع آية أخرى»), words of the same verse («داخل الآية نفسها»), or a hadith («مع حديث»).
_Avoid_: contradiction, conflict (there is none)

**Card**:
A short sourced note about a person, group, place or story, opened from its name. A person's (from the Quran or its
stories), a group's or a place's card lists, in `named`, the verses and words where the Quran names it.
_Avoid_: profile, popup
