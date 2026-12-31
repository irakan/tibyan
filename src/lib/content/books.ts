// The library: every book the content may quote, with its role and edition (D30, D45).
// The method page («كيف كُتب الشرح») is generated from this file, so it never drifts (D18a).
// Each book's id and parts are in library.ts (the small index the first screen needs, kept in the same order), its
// title and author's short name in titles.ts (unit tests hold the three together); this file adds the rest and is
// loaded only where it is shown.
import { refById, type BookRef } from './library.ts';
import { titles } from './titles.ts';

export type Role =
  | 'meaning'
  | 'lessons'
  | 'eloquence'
  | 'puzzles'
  | 'conflicts'
  | 'connections'
  | 'hardWords'
  | 'intro'
  | 'reasons'
  | 'definitions'
  | 'questions'
  | 'terms';

type Entry = {
  id: string;
  /**
   * What the book is and who wrote it, in one plain line (D75): the first line of its card, and of its entry on the
   * method page. Only facts the app already holds about the book: its title, author, roles and notes.
   */
  about: string;
  /**
   * A shorter line said beside the title where a screen first names the book and the title alone could mislead:
   * that «اليسير» is Ibn Kathir's own words, abridged, and not another author.
   */
  gist?: string;
  author: string;
  died?: number; // AH
  /** who abridged the book, for an abridgement that keeps its author's words («اليسير») */
  abridgedBy?: string;
  edition: string;
  /**
   * The edition as a quote's source line says it, once a sheet, after the book's first quote: the publisher by its
   * whole name («طبعة مؤسسة الرسالة», not «الرسالة»; «دار ابن كثير» with its city, a publisher, not Ibn Kathir). Data,
   * never found by matching publishers' names in `edition` (D92). Every book a verse or an introduction cites has one
   * (a unit test); a book quoted only on its printed pages is shown with its page alone and needs none.
   */
  printing?: string;
  /** one line after the edition: the only place a technical detail of how the text was typed is said */
  editionNote?: string;
  roles: Role[];
  /** how the text reached us */
  via: string;
  /**
   * A book quoted only on its printed pages (role «terms», the glossary's definitions): none of its words are segments,
   * so no source line names it and the original texts never order it. It is left out of library.ts and titles.ts,
   * which the explanation's first frame loads, and gives its full title, and its author's short name, here.
   */
  title?: string;
  by?: string;
  note?: string;
  /**
   * Parts of the book quoted as segments of their own, under their own id prefix and a narrower role
   * («ibn-uthaymin-tafsir:2:30» is Ibn 'Uthaymin's «التفسير» section). Such a segment's `book` is still this
   * book, and `bookById` finds the book by the part's id too, so it is shown and credited as this book.
   */
  sections?: { id: string; name: string; roles: Role[] }[];
  /**
   * Books one author wrote that serve one use, under one rule: the method page shows them as one entry, «كتب
   * {author}», with the role and the note once, then each title with its edition. They share author, roles and
   * note, and stand together in the library (a unit test holds this).
   */
  group?: string;
};

export type Book = Entry & BookRef & { title: string; by?: string };

/**
 * Fadil al-Samarra'i's printed books (D72): quoted for wording points alone, and what is left out of them. The note
 * is the method page's paragraph on him.
 */
const samarrai = {
  group: 'samarrai',
  author: 'فاضل صالح السامرائي',
  roles: ['eloquence'],
  about: 'من كتب فاضل صالح السامرائي في اللغة العربية وأسلوب القرآن.',
  note: 'فاضل صالح السامرائي عالم معاصر في اللغة العربية، وكتبه هذه في بيان ألفاظ القرآن وأسلوبه. يُنقل منها في «ما قاله العلماء في ألفاظ الآية» وحده: ما يذكره في سبب اختيار الكلمة أو ترتيب الكلام. ولا يُنقل ما ينقله هو عن غيره.',
} satisfies Partial<Entry>;

/**
 * Ibn 'Uthaymin's books quoted for the glossary (D92): what a term of creed, fiqh or hadith means, sects included,
 * where no tafsir book of the library defines it. Each is quoted on its printed page (content/books/{id}.json).
 */
const uthayminTerms = {
  group: 'uthaymin-terms',
  author: 'محمد بن صالح العثيمين',
  by: 'ابن عثيمين',
  died: 1421,
  roles: ['terms'],
  about: 'من كتب محمد بن صالح العثيمين في العقيدة والفقه والحديث.',
  note: 'يُنقل منها تعريف المصطلح الذي لم يُعرِّفه كتاب من كتب التفسير هنا، من مصطلحات العقيدة والفقه والحديث وأسماء الفرق، بعبارته.',
  // each book's number there is in pipeline/build/books.ts and its stored pages (content/books/{id}.json)
  via: '«المكتبة الشاملة»، وترقيمها فيها مثل الكتب المطبوعة',
} satisfies Partial<Entry>;

const entries: Entry[] = [
  {
    id: 'tabari',
    about: 'كتاب في تفسير القرآن، كتبه محمد بن جرير الطبري.',
    author: 'محمد بن جرير الطبري',
    died: 310,
    edition: 'تحقيق محمود محمد شاكر، مؤسسة الرسالة، الطبعة الأولى، ١٤٢٠هـ',
    printing: 'طبعة مؤسسة الرسالة',
    roles: ['meaning', 'lessons', 'eloquence', 'connections'],
    via: 'النص من موقع tafsir.app، والمجلد والصفحة من موقع «الموسوعة القرآنية» (الكتاب رقم ٤ فيه)',
  },
  {
    // The reader is shown one book (the maintainer's decision, D32 restated): Ibn Kathir's words as «اليسير» kept them.
    // The letters were taken from a digital copy of his full tafsir and matched to what «اليسير» kept
    // (pipeline/build/ibn-kathir.ts); that copy is named nowhere but in the edition note, and its pages are never
    // shown: the pages are al-Yasir's (library.ts `pagesFrom`).
    id: 'ibn-kathir',
    about:
      'كتاب اختصر تفسير ابن كثير، أعدّه مدرّسون في دار الحديث الخيرية بمكة بإشراف الشيخ صالح بن حميد. أبقوا كلام ابن كثير بحروفه، وحذفوا أسانيد الروايات (أي: سلاسل الرواة)، والأحاديث الضعيفة، والمكرر.',
    gist: 'كتاب اختصر تفسير ابن كثير، وأبقى كلامه بحروفه.',
    author: 'إسماعيل بن عمر بن كثير',
    died: 774,
    abridgedBy: 'مدرّسون في دار الحديث الخيرية بمكة، بإشراف الشيخ صالح بن حميد',
    edition: 'دار تفسير، الطبعة الأولى، ١٤٤٣هـ (٢٠٢١م)',
    printing: 'طبعة دار تفسير',
    editionNote: 'وكُتبت حروف النص من نسخة رقمية لتفسير ابن كثير، مطابَقةً لما أبقاه «اليسير في اختصار تفسير ابن كثير».',
    roles: ['meaning', 'lessons', 'eloquence', 'connections', 'intro'],
    // the words: tafsir.app's full Ibn Kathir, kept where al-Yasir's printed pages keep them (pipeline/build/ibn-kathir.ts,
    // checked by pipeline/check/yasir-print.ts); the reader's volume and page: al-Yasir's, from those pages
    via: 'حروف النص من تفسير ابن كثير الكامل في موقع tafsir.app، مقابَلةً كلمةً كلمة بصور صفحات «اليسير في اختصار تفسير ابن كثير» المطبوع، ومنها أرقام المجلدات والصفحات',
  },
  {
    id: 'saadi',
    about: 'كتاب في تفسير القرآن، كتبه عبد الرحمن بن ناصر السعدي.',
    author: 'عبد الرحمن بن ناصر السعدي',
    died: 1376,
    edition: 'تحقيق عبد الرحمن بن معلا اللويحق، مؤسسة الرسالة، الطبعة الأولى، ١٤٢٠هـ',
    printing: 'طبعة مؤسسة الرسالة',
    roles: ['meaning', 'lessons', 'eloquence', 'connections'],
    via: 'النص من موقع tafsir.app، والمجلد والصفحة من موقع «الموسوعة القرآنية» (الكتاب رقم ٣ فيه). ومن الآية ٢٣٨ من البقرة: النص الذي أثبته المحقق في أصل الكتاب، وهو من آخر نسخة كتبها السعدي، وصفحاته من «الموسوعة القرآنية»؛ لا النسخة الأخرى التي في tafsir.app',
  },
  {
    id: 'muyassar',
    about: 'كتاب في تفسير القرآن، كتبته لجنة من العلماء في مجمع الملك فهد لطباعة المصحف الشريف.',
    author: 'نخبة من العلماء، مجمع الملك فهد لطباعة المصحف الشريف',
    edition: 'مجمع الملك فهد، الطبعة الثانية، ١٤٣٠هـ',
    printing: 'طبعة مجمع الملك فهد',
    roles: ['meaning', 'lessons', 'eloquence', 'connections', 'intro'],
    via: 'نص الطبعة الثانية وصفحاتها من موقع «الموسوعة القرآنية» (الكتاب رقم ٣٢ فيه). أما «تسمية السورة» و«من مقاصد السورة» في أول كل سورة، فمن النسخة الرقمية على موقع QuranEnc (عبر tafsir.app)، وليسا في الكتاب المطبوع',
  },
  {
    id: 'ibn-uthaymin',
    about: 'كتاب في تفسير القرآن، كتبه محمد بن صالح العثيمين.',
    author: 'محمد بن صالح العثيمين',
    died: 1421,
    edition: 'دار ابن الجوزي، الطبعة الأولى، ١٤٢٣هـ',
    printing: 'طبعة دار ابن الجوزي',
    roles: ['lessons', 'connections', 'eloquence'],
    via: 'النص من موقع «الموسوعة القرآنية» (الكتاب رقم ٢٧٨٠٤ فيه)، والمجلد والصفحة من «المكتبة الشاملة» (الكتاب رقم ٥٤٤ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُؤخذ منه قسم «الفوائد»، وما جعله تحت عنوان «مسألة»، والأحكام، وصلة الآية بما قبلها. ومن قسم «التفسير» يُؤخذ جوابه عن «ما قاله العلماء في ألفاظ الآية»، وعمّا يصعب فهمه من الآية، فقط.',
    sections: [{ id: 'ibn-uthaymin-tafsir', name: 'التفسير', roles: ['eloquence', 'puzzles'] }],
  },
  {
    id: 'sharh-balagha',
    about: 'شرح محمد بن صالح العثيمين لقسم البلاغة من كتاب «قواعد اللغة العربية».',
    author: 'محمد بن صالح العثيمين',
    died: 1421,
    edition: 'مؤسسة الشيخ محمد بن صالح العثيمين الخيرية، الطبعة الأولى، ١٤٣٤هـ',
    printing: 'طبعة مؤسسة الشيخ محمد بن صالح العثيمين الخيرية',
    roles: ['definitions'],
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
    note: 'يُؤخذ منه تعريف أسماء الأساليب وحده، بحروفه، دون التشكيل الذي في المطبوع.',
  },
  {
    id: 'usul-tafsir',
    about: 'كتاب في قواعد تفسير القرآن، كتبه محمد بن صالح العثيمين.',
    author: 'محمد بن صالح العثيمين',
    died: 1421,
    edition: 'المكتبة الإسلامية، الطبعة الأولى، ١٤٢٢هـ (٢٠٠١م)',
    printing: 'طبعة المكتبة الإسلامية',
    roles: ['definitions', 'questions', 'terms'],
    via: '«المكتبة الشاملة» (الكتاب رقم ٢١٧٩٦ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُنقل منه تعريف ما لم يُعرِّفه «شرح البلاغة من كتاب قواعد اللغة العربية» من أسماء الأساليب، وجوابُه عن أسئلة عامة عن القرآن، مثل: «هل يمكن أن تختلف آيات القرآن؟»، وتعريف بعض مصطلحات علوم القرآن، مثل: «سبب النزول».',
  },
  {
    // Ibn Taymiyya (D85, spec K5, K7, Q7): his rule on what the Quran leaves unnamed, and on reports from the books of
    // the Jews and Christians, quoted in the explainer cards (explainers.ts) and nowhere else. Shamela's card gives the
    // edition's year as «١٤٩٠ه/ ١٩٨٠م»: the hijri year is a typo (1980 CE is 1400–1401 AH), so only the CE year is given.
    id: 'muqaddima-usul',
    about: 'كتاب في قواعد تفسير القرآن، كتبه أحمد بن عبد الحليم بن تيمية.',
    author: 'أحمد بن عبد الحليم بن تيمية الحراني',
    died: 728,
    edition: 'دار مكتبة الحياة، بيروت، ١٩٨٠م',
    roles: ['definitions', 'questions'],
    via: '«المكتبة الشاملة» (الكتاب رقم ١٢٠٨١ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُنقل منه جوابُه عن أسئلة عامة عن القرآن، مثل: «لماذا لا نبحث عمّا لم يسمّه القرآن؟»، وكلامُه في ألفاظ القرآن المتقاربة تعريفًا لـ«اختيار اللفظ»، ولا يُنقل منه شيء في شرح آية بعينها.',
  },
  {
    // al-Sa'di's rules for reading the Quran: one of them, rule 19, defines «مناسبة ختام الآية» (devices.ts); nothing
    // else is quoted from it. Edition from Shamela's card (book 9077).
    id: 'qawaid-hisan',
    about: 'كتاب في قواعد تفسير القرآن، كتبه عبد الرحمن بن ناصر السعدي.',
    author: 'عبد الرحمن بن ناصر السعدي',
    died: 1376,
    edition: 'مكتبة الرشد، الرياض، الطبعة الأولى، ١٤٢٠هـ (١٩٩٩م)',
    roles: ['definitions'],
    via: '«المكتبة الشاملة» (الكتاب رقم ٩٠٧٧ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُنقل منه تعريف «مناسبة ختام الآية» وحده، بحروفه: قاعدته في ختم الآيات بأسماء الله الحسنى.',
  },
  {
    id: 'sharh-wasitiyya',
    title: 'شرح العقيدة الواسطية',
    ...uthayminTerms,
    edition: 'دار ابن الجوزي، الطبعة السادسة، ١٤٢١هـ، في جزأين',
    printing: 'طبعة دار ابن الجوزي',
  },
  {
    id: 'sharh-safariniyya',
    title: 'شرح العقيدة السفارينية',
    ...uthayminTerms,
    edition: 'دار الوطن، الرياض، الطبعة الأولى، ١٤٢٦هـ',
  },
  {
    id: 'sharh-thalathat-al-usul',
    title: 'شرح ثلاثة الأصول',
    ...uthayminTerms,
    edition: 'دار الثريا، الطبعة الرابعة، ١٤٢٤هـ (٢٠٠٤م)',
  },
  {
    id: 'usul-min-ilm-al-usul',
    title: 'الأصول من علم الأصول',
    ...uthayminTerms,
    edition: 'دار ابن الجوزي، الطبعة الرابعة، ١٤٣٠هـ (٢٠٠٩م)',
    printing: 'طبعة دار ابن الجوزي',
  },
  {
    id: 'mustalah-hadith',
    title: 'مصطلح الحديث',
    ...uthayminTerms,
    edition: 'مكتبة العلم، القاهرة، الطبعة الأولى، ١٤١٥هـ (١٩٩٤م)',
  },
  {
    id: 'sharh-mumti',
    title: 'الشرح الممتع على زاد المستقنع',
    ...uthayminTerms,
    edition: 'دار ابن الجوزي، الطبعة الأولى، ١٤٢٢–١٤٢٨هـ، في خمسة عشر جزءًا',
    printing: 'طبعة دار ابن الجوزي',
  },
  {
    id: 'majmu-fatawa-uthaymin',
    title: 'مجموع فتاوى ورسائل فضيلة الشيخ محمد بن صالح العثيمين',
    ...uthayminTerms,
    edition: 'جمع فهد بن ناصر السليمان، دار الوطن ودار الثريا، الطبعة الأولى، ١٤٠٧–١٤٣٨هـ، في خمسة وثلاثين جزءًا',
  },
  {
    id: 'daf-iham',
    about: 'كتاب يجيب عن آيات يُظن أنها تتعارض، كتبه محمد الأمين الشنقيطي.',
    author: 'محمد الأمين الشنقيطي',
    died: 1393,
    edition: 'مطبوع في آخر «أضواء البيان»، دار الفكر، بيروت، ١٤١٥هـ، المجلد ٩، الصفحات ١٩٩–٤٦٨',
    printing: 'طبعة دار الفكر',
    roles: ['conflicts'],
    via: 'النص من موقع tafsir.app (مع «أضواء البيان»)، وأرقام الصفحات من علامات فيه توافق طبعة دار الفكر',
    note: 'يُؤخذ منه جوابه عن آيات يُظن أنها تتعارض فقط، تحت سؤال «كيف يُجمع بين…؟».',
  },
  {
    id: 'adwa-al-bayan',
    title: 'أضواء البيان في إيضاح القرآن بالقرآن',
    by: 'الشنقيطي',
    about: 'كتاب في تفسير القرآن بالقرآن، كتبه محمد الأمين الشنقيطي.',
    author: 'محمد الأمين الشنقيطي',
    died: 1393,
    edition: 'دار عطاءات العلم ودار ابن حزم، الطبعة الخامسة، ١٤٤١هـ (٢٠١٩م)، في سبعة أجزاء',
    roles: ['terms'],
    via: '«المكتبة الشاملة» (الكتاب رقم ٢٠٧٦٦ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُنقل منه تعريف بعض المصطلحات وحده، مثل: «المالكية» و«الشافعية»، ولا يُنقل منه شيء في شرح آية.',
  },
  {
    id: 'siraj',
    about: 'كتاب في معاني الكلمات الصعبة في القرآن، كتبه محمد بن عبد العزيز الخضيري.',
    author: 'محمد بن عبد العزيز الخضيري',
    edition: 'الطبعة الأولى، ١٤٢٩هـ',
    roles: ['hardWords'],
    via: 'موقع «الموسوعة القرآنية»، في قسم معاني الكلمات الصعبة («غريب الكلمات»)',
  },
  {
    id: 'muyassar-gharib',
    about: 'كتاب في معاني الكلمات الصعبة في القرآن، من مركز الدراسات القرآنية بمجمع الملك فهد.',
    author: 'مركز الدراسات القرآنية بمجمع الملك فهد',
    edition: 'مجمع الملك فهد',
    printing: 'طبعة مجمع الملك فهد',
    roles: ['hardWords'],
    via: 'النص من موقع tafsir.app',
  },
  {
    id: 'mukhtasar',
    about: 'تفسير مختصر للقرآن، كتبته جماعة من علماء التفسير في مركز تفسير للدراسات القرآنية.',
    author: 'جماعة من علماء التفسير، مركز تفسير للدراسات القرآنية',
    edition: 'مركز تفسير، الطبعة الثالثة، ١٤٣٦هـ',
    printing: 'طبعة مركز تفسير للدراسات القرآنية',
    roles: ['intro'],
    via: 'النص من موقع tafsir.app، وصفحة مقدمة كل سورة من «المكتبة الشاملة» (الكتاب رقم ١٨١٠٢ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُؤخذ منه ما تهدف إليه السورة (مقاصدها) فقط.',
  },
  {
    id: 'muharrar-asbab',
    about: 'كتاب في الحوادث التي نزلت الآيات بسببها كما رُويت في تسعة من كتب الحديث، كتبه خالد بن سليمان المزيني.',
    author: 'خالد بن سليمان المزيني',
    edition: 'دار ابن الجوزي، الطبعة الأولى، ١٤٢٧هـ',
    printing: 'طبعة دار ابن الجوزي',
    roles: ['reasons'],
    via: 'النص من موقع «الموسوعة القرآنية» (الكتاب رقم ٤٦٠ في قسم «أسباب النزول» منه)، والمجلد والصفحة من «المكتبة الشاملة» (الكتاب رقم ٩٥٥٥٩ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'تُذكر الحادثة التي نزلت الآية بسببها، مع حكم المؤلف على صحة روايتها.',
  },
  // The books the method page's standings quote (standings.ts), on their printed pages only, with no role in the
  // explanation; the method page says what it quotes from each. Each edition is as its Shamela card gives it.
  {
    id: 'majmu-fatawa-ibn-taymiyya',
    title: 'مجموع الفتاوى',
    by: 'ابن تيمية',
    about: 'فتاوى ابن تيمية ورسائله.',
    author: 'أحمد بن عبد الحليم بن تيمية الحراني',
    died: 728,
    edition: 'جمع عبد الرحمن بن محمد بن قاسم، مجمع الملك فهد لطباعة المصحف الشريف، المدينة المنورة، ١٤٢٥هـ (٢٠٠٤م)',
    printing: 'طبعة مجمع الملك فهد',
    // the glossary quotes it for the terms no tafsir book of the library, and no book of Ibn 'Uthaymin's or al-Shinqiti's
    // that is stored, defines (D94): الصوفية، القراء السبعة، القراءات
    roles: ['terms'],
    via: '«المكتبة الشاملة» (الكتاب رقم ٧٢٨٩ فيها، وترقيمه مثل الكتاب المطبوع)',
    note: 'يُنقل منه كلامه في بعض كتب التفسير، وتعريف بعض المصطلحات وحده، مثل: «الصوفية» و«القراء السبعة».',
  },
  {
    // the year: «انتقل إلى رحمة الله تعالى صباح اليوم الخميس الموافق ٢٧ محرم ١٤٢٠ه» («مجلة البحوث الإسلامية»
    // 56/373, Shamela 8322 page 25397)
    id: 'majmu-fatawa-ibn-baz',
    title: 'مجموع فتاوى ومقالات متنوعة',
    by: 'ابن باز',
    about: 'فتاوى ابن باز ومقالاته.',
    author: 'عبد العزيز بن عبد الله بن باز',
    died: 1420,
    edition: 'جمع وإشراف محمد بن سعد الشويعر، رئاسة إدارة البحوث العلمية والإفتاء بالمملكة العربية السعودية، في ثلاثين جزءًا',
    roles: [],
    via: '«المكتبة الشاملة» (الكتاب رقم ٢١٥٣٧ فيها، وترقيمه مثل الكتاب المطبوع)',
  },
  {
    // not «أضواء البيان» itself (the library's edition of it is above): the biography printed at the end of the
    // Dar al-Fikr edition, from 9/469
    id: 'tarjamat-al-shinqiti',
    title: 'ترجمة الشيخ محمد الأمين الشنقيطي',
    by: 'عطية محمد سالم',
    about: 'ترجمة الشنقيطي، كتبها تلميذه.',
    author: 'عطية محمد سالم',
    edition: 'مطبوعة في آخر «أضواء البيان في إيضاح القرآن بالقرآن»، دار الفكر، بيروت، ١٤١٥هـ، المجلد ٩، من الصفحة ٤٦٩',
    printing: 'طبعة دار الفكر',
    roles: [],
    via: '«المكتبة الشاملة» (الكتاب رقم ٢٢٩١٨ فيها، وترقيمه مثل الكتاب المطبوع)',
  },
  {
    id: 'samarrai-tabir',
    ...samarrai,
    edition: 'دار عمار، عمّان، الطبعة الرابعة، ١٤٢٧هـ (٢٠٠٦م)',
    printing: 'طبعة دار عمار',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها؛ واستُعمل نص «المكتبة الشاملة» (الكتاب رقم ١٤٤٥ فيها) مسودةً، وقوبل بالمطبوع كلمةً كلمة',
  },
  {
    id: 'samarrai-lamasat',
    ...samarrai,
    edition: 'دار عمار، عمّان، الطبعة الثالثة، ١٤٢٣هـ (٢٠٠٣م)',
    printing: 'طبعة دار عمار',
    via: 'النص من «المكتبة الشاملة» (الكتاب رقم ٩٠٩٧ فيها، وترقيمه مثل الكتاب المطبوع)، وقوبل صفحةً صفحة بصور صفحات الطبعة نفسها',
  },
  {
    id: 'samarrai-kalima',
    ...samarrai,
    edition: 'شركة العاتك لصناعة الكتاب، القاهرة، الطبعة الثانية، ١٤٢٧هـ (٢٠٠٦م)',
    printing: 'طبعة شركة العاتك لصناعة الكتاب',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-asrar',
    ...samarrai,
    edition: 'دار الفكر ناشرون وموزعون، عمّان، الطبعة الأولى، ١٤٣٠هـ (٢٠٠٩م)',
    printing: 'طبعة دار الفكر',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-asila',
    ...samarrai,
    edition: 'دار ابن كثير، دمشق وبيروت: المجلد الأول من الطبعة الثانية، ١٤٣٤هـ (٢٠١٣م)؛ والمجلد الثاني من الطبعة الأولى، ١٤٣٢هـ (٢٠١١م)',
    printing: 'طبعة دار ابن كثير، دمشق وبيروت',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-qabasat',
    ...samarrai,
    edition: 'دار ابن كثير، دمشق وبيروت، الطبعة الأولى، ١٤٣٤هـ (٢٠١٣م)',
    printing: 'طبعة دار ابن كثير، دمشق وبيروت',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-maqam',
    ...samarrai,
    edition: 'دار ابن كثير، دمشق وبيروت، الطبعة الأولى، ١٤٣٦هـ (٢٠١٥م)',
    printing: 'طبعة دار ابن كثير، دمشق وبيروت',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-tariq',
    ...samarrai,
    edition: 'دار ابن كثير، دمشق وبيروت، الطبعة الأولى، ١٤٣٨هـ (٢٠١٧م)، ٤ مجلدات',
    printing: 'طبعة دار ابن كثير، دمشق وبيروت',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام المجلدات والصفحات منها',
  },
  {
    id: 'samarrai-jumla',
    ...samarrai,
    edition: 'دار ابن كثير، دمشق وبيروت، الطبعة الأولى، ١٤٣٨هـ (٢٠١٧م)',
    printing: 'طبعة دار ابن كثير، دمشق وبيروت',
    via: 'صور صفحات الكتاب المطبوع، قُرئت صفحةً صفحة، وأرقام الصفحات منها',
  },
  {
    id: 'samarrai-nahw',
    ...samarrai,
    edition: 'دار الفكر، عمّان، الطبعة الأولى، ١٤٢٠هـ (٢٠٠٠م)، ٤ مجلدات',
    printing: 'طبعة دار الفكر',
    via: 'النص من «المكتبة الشاملة» (الكتاب رقم ١٧٨٠١ فيها، وترقيمه مثل الكتاب المطبوع)، وقوبلت مواضعه بصور صفحات الطبعة نفسها',
  },
];

export const books: Book[] = entries.map((e) => ({ ...(refById.get(e.id) ?? { id: e.id }), ...titles[e.id], ...e }) as Book);

/**
 * A book quoted only on its printed pages (Entry `title`): the glossary's books (role «terms»), and the books a
 * standing quotes (no role; standings.ts). It is in neither library.ts nor titles.ts.
 */
export const pageOnly = (b: Pick<Book, 'roles'>) => b.roles.every((r) => r === 'terms');

/** A book by its id, or by the id of one of its sections (the prefix of that section's segment ids). */
export const bookById = new Map<string, Book>(books.flatMap((b) => [[b.id, b] as const, ...(b.sections ?? []).map((x) => [x.id, b] as const)]));
