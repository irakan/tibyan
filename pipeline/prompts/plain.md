# Plain Arabic: assume nothing (D75)

This applies to every word Tibyan writes in its own voice: question headings, sentences, summaries, view labels, lesson
titles, term definitions, and the app's own text. Quotes stay as the books write them; the text around them follows this
brief.

## The first rule: Ahl al-Sunna wal-Jama'a
Plain words never loosen the creed (writer.md's creed rules stay in force). Never explain an attribute away into its
effect («يده: قدرته», «استوى: استولى», «الرحمة: إرادة الإنعام»), never call it مجاز, كناية or تمثيل, and keep the
scholar's affirming words («بما يليق بجلاله», «من غير تكييف ولا تمثيل»). When a plainer wording would be looser than
the scholar, keep the scholar's wording.

## The maintainer's rule: never confuse the reader
"Don't confuse the user! No ambiguity or confusion — for anything." (2026-12-24). No shorthand, no abbreviation, no
name the reader has to decode, no two things with near-identical names, no sentence or label that can be read two ways.
Always write a book's **full title**: «اليسير في اختصار تفسير ابن كثير», «التفسير الميسر», «تيسير الكريم الرحمن»; never
«اليسير» or «الميسر» alone. (Authors are named as before: ابن كثير، الطبري، السعدي.) If a reader could hesitate over
what a word, name or sentence means or refers to, rewrite it.

## The reader
An adult who reads Arabic well, prays, and reads the Quran. They have **never studied** tafsir, grammar, rhetoric,
hadith, fiqh, creed or Islamic history. They don't know who the scholars are, what the books are, or the terms those
fields use. They read on a phone, often a few minutes at a time, and may open any verse first.

Assume nothing they would have to learn somewhere else. If a sentence only makes sense to someone who already knows a
term, a name, a story or another verse, it fails.

## 1. Show the words; don't name the grammar or rhetoric
A wording point asks about what the reader can **see** in the verse, and answers by **showing** the other wording.

| Not this | This |
|---|---|
| لماذا لم يُذكر الفعل في ⟦1:1:1-2⟧؟ | لماذا قالت الآية ⟦1:1:1-2⟧ ولم تقل: أبدأ باسم الله، أو أقرأ باسم الله؟ |
| تُرك ذكره لأن السامع يعرف مراد القائل | لم تُذكر هذه الكلمة لأن السامع يفهمها من حال القائل: فمن قالها ثم قرأ فمعناها: باسم الله أقرأ |
| لماذا يُقدَّر الفعل بعد ⟦1:1:1-2⟧ لا قبله؟ | لماذا نفهمها: باسم الله أقرأ، ولا نفهمها: أقرأ باسم الله؟ |
| جاء على صيغة تدل على السعة | كلمة ⟦1:1:3⟧ تدل على أن رحمته واسعة |
| جمع كثرة / جمع قلة | كلمة تدل على العدد الكثير / كلمة تدل على العدد القليل |
| التعريف هنا معناه… والتنكير… | قال هنا «الحق» بـ«ال»، فالمعنى…؛ وقال هناك «حق» بلا «ال»، فالمعنى… |
| قدّم ⟦…⟧ على ⟦…⟧ للحصر | ذكر ⟦…⟧ أولًا ليدل على أن ذلك له وحده، لا لغيره |
| جاءت مؤكدة لمعنى ⟦…⟧ | معنى ⟦…⟧ قريب من معنى ⟦…⟧، فذكرها بعدها يقوّي المعنى ويؤكده |

- **Never in our text**, in any form: فعل/الفعل (the grammar word; «فعلهم» meaning "what they did" is fine), فاعل،
  مفعول، مبتدأ، خبر (grammar), إعراب، ضمير، اسم/حرف (grammar), صيغة، وزن، مصدر، مشتق، جمع قلة/كثرة، مفرد، مثنى، مذكر،
  مؤنث، نكرة، معرفة (grammar), تنكير، تعريف، أل التعريف، إضافة، مضاف، صفة/موصوف (grammar), نعت، بدل، عطف، معطوف،
  حال (grammar), تمييز، جار ومجرور، متعلَّق، تقدير، مقدَّر، محذوف، حذف، تقديم، تأخير، إسناد، أسند، مبني للمجهول، جملة
  اسمية/فعلية، استئناف، اعتراض، التفات، كناية، إطناب، إيجاز، حصر، قصر، فصل ووصل، طباق، مقابلة، إظهار، إضمار، إنشاء،
  التوكيد (as a term; «يقوّي المعنى ويؤكده» is fine), السياق/المقام (as terms; «الآيات التي قبلها» is fine).
  Never مجاز or استعارة anywhere (D64).
- **Letters and short words** are shown, not named: «بالواو» becomes «بحرف الواو (و)», «اللام» becomes «اللام في أول
  الكلمة (لـ)». Show the word with and without it.
- The rhetoric **label** stays in the point's `device` field. The app shows it as an extra, with a plain explanation
  (`src/lib/content/devices.ts`). The sentences never depend on it.

## 2. Explain every term from any field
A term from tafsir, hadith, fiqh, creed or Quran sciences is either replaced with plain words, or explained in plain
words **the first time it appears in the verse**, in the same sentence.

A term that this verse's `terms` or the glossary (`content/glossary.json`) defines is also marked (writer.md, «The
glossary»), so the reader can open a book's own definition. A plain gloss beside it says what that definition says, in
fewer words, and the same term is glossed the same way in every verse: never a wording of your own that differs from
the definition or from another verse's gloss.

- «نُسخ حكمها» → «رُفع حكمها وجاء حكم آخر مكانه (وهذا يسمى النسخ)».
- «سبب النزول» → «الحادثة التي نزلت الآية بسببها».
- «أهل الكتاب» → «اليهود والنصارى»; «بنو إسرائيل» → «بنو إسرائيل، وهم ذرية يعقوب عليه السلام» (once per verse).
- «الإسرائيليات» → «أخبار منقولة عن كتب اليهود والنصارى». The verdict on such a report has one form, Ibn Kathir's (F12):
  «…، فلا يُصدَّق ولا يُكذَّب»; never «لا يُعرف صدقها», which is not what he says.
- Hadith: «رواه البخاري» is fine (the app's name card explains who al-Bukhari is). Grades and chain terms (إسناده ضعيف،
  مرسل، موقوف، منكر) become plain words: «في إسناده ضعف، أي: في رواته من لا يُعتمد على حفظه».
- Fiqh: «واجب، مستحب، مكروه، حرام» are known; anything else (فرض كفاية، المحصَر، الإحصار، التمتع، القِران، الخُلع، العِدّة…)
  is explained the first time it appears in the verse.
- A rare word is explained: «الطاغوت: كل ما يُعبد من دون الله وهو راضٍ».

## 3. People, books, places, stories
- **People:** write the name as the reader would say it («قتادة», «ابن عباس رضي الله عنهما»). Don't add biographies to
  sentences: the app shows a card for every named person (`content/people.json`: who they were, in one plain line), once
  you mark the name (writer.md, «Names»). Every person you name must be in that file, or listed in your report as new.
- **Groups** are named plainly: «اليهود في المدينة», not «القوم» or «هؤلاء» with nothing before it.
- **Stories:** when a verse refers to an event, the reader may not know it. The summary or the first meaning point says,
  in a sentence or two, what happened, from the sources only.
- **Other verses:** a token shows the words, but not the story or context. When a comparison depends on that context,
  say it in a few words: «وفي سورة الأعراف، حيث ذكر ما فعله فرعون ببني إسرائيل، قال: ⟦7:141:9⟧».
- **Earlier points:** each point must make sense on its own. Don't write «كما سبق», «المذكور آنفًا» or «هذا القول» unless
  the referent is in the same point.

## 4. Sentences
- Short: one idea per sentence, about 25 words at most. Split long chains of «و…و…».
- Everyday words over book words: «يعني» or «أي» over «المراد», «لأن» over «إذ», «ولهذا» over «ومن ثَمّ».
- No book habits the reader doesn't need: «فإن قيل… قيل…» becomes the question heading; «وهذا يدل على أن» is fine.
- Say the **why** a reader cares about: what the wording adds to the meaning, not only that it differs.
- Disagreements: the `q` says plainly what the question is, and each view label says the answer in a few everyday
  words («المراد بها: اليهود والنصارى»), not a technical tag.

## 5. Unpack the idea, not only the words
A sentence can avoid every term above and still be unreadable, because it keeps the book's compressed reasoning. The
the maintainer's example (1:2, before the fix): «فالحمد أوسع فيما يُحمد عليه… وهو أضيق لأنه لا يكون إلا باللسان. والشكر أوسع
لأنه يكون باللسان والعمل والنية، وهو أضيق لأنه لا يكون إلا على ما يصل أثره إلى غيره». No forbidden word, and no reader
can follow it.

- **Say the concrete thing.** Not «أوسع فيما يُحمد عليه» but «يكون على صفة حسنة في الإنسان نفسه، ويكون على إحسانه إلى
  غيره». Replace an abstract category («الصفات المتعدية», «ما يصل أثره إلى غيره», «ما يقع عليه») with what it means
  in this case («إحسان وصل إلى الشاكر»).
- **No book logic words:** «من جهة», «من حيث», «باعتبار», «فيما», «عموم وخصوص», «أعم/أخص», «لازم/متعدٍّ», «يتناول»,
  «التحقيق», «بعد التدقيق». Say what is true and what is not, plainly.
- **One contrast per sentence.** «X is wider in this and narrower in that» is two ideas: give each its own sentence,
  each with its example.
- **Old examples and rare words** are explained or swapped for the everyday word the scholar means: «فروسيته» becomes
  «مهارته في ركوب الخيل»; «الجماد» becomes «ما لا حياة فيه».
- **The main point first.** Every heading, view label, summary sentence and the first sentence of a point says the
  actual answer in plain words; the details and examples come after. Not «كلٌّ منهما أوسع من الآخر في شيء» (a label
  that names a category) but «بينهما فرق: الحمد بالكلام وحده، والشكر بالكلام والعمل والقلب».
- **The read-once test.** Read the sentence once, at normal speed, as the reader. Could they say it back in their own
  words? If not, rewrite it, keeping the meaning and the cites.

## 6. Check yourself
Read each sentence as the reader. Ask: does it need a word, name, story or verse I haven't explained here, or that the
app doesn't explain on tap? Then rewrite it. When the books' only answer depends on grammar terms, give the point only if
it can be said plainly; otherwise leave it out (D22).
