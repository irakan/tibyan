// The proof of the method page's claim that the authors of the books that give the meaning, rulings and creed are of
// Ahl al-Sunna on the way of the Salaf: a scholar's printed words on each author, or on his book's method, keyed by the
// book (books.ts) it is shown under. Kept out of books.ts, which the explanation's sheet loads: only the method page,
// pipeline/check/definitions.ts (which finds each quote word for word on its stored page) and the tests import it.
import type { Book } from './books.ts';

/**
 * A scholar's printed words on a book's author, or on the book's method (its preface's rule): the proof, shown under
 * the book on the method page, that its author is of Ahl al-Sunna on the way of the Salaf. `said` is the lead shown
 * before the quote («قال ابن باز»); quote, book, vol and page point to a stored page (content/books/{book}.json),
 * where pipeline/check/definitions.ts finds the quote word for word, as it does the glossary's page quotes.
 */
export type Standing = {
  said: string;
  quote: string;
  book: string;
  /** the volume, in a book of several; or the part Shamela names for front matter numbered apart («المقدمة») */
  vol?: string;
  page: number;
  /** the page as the book prints it, where that is not the number: a preface lettered «أ، ب، ج…» */
  printed?: string;
  /** whom the words are on, where the book's `by` does not say it: «ابن كثير», a committee, «ابن حزم» */
  who?: string;
};

/**
 * One standing for each author whose books give the meaning, rulings or creed (a unit test holds this), on one of his
 * books, in the order of books.ts.
 */
export const standings: Record<string, Standing> = {
  tabari: {
    said: 'قال ابن تيمية',
    quote:
      'وَأَمَّا " التَّفَاسِيرُ " الَّتِي فِي أَيْدِي النَّاسِ فَأَصَحُّهَا " تَفْسِيرُ مُحَمَّدِ بْنِ جَرِيرٍ الطبري " فَإِنَّهُ يَذْكُرُ مَقَالَاتِ السَّلَفِ بِالْأَسَانِيدِ الثَّابِتَةِ وَلَيْسَ فِيهِ بِدْعَةٌ وَلَا يَنْقُلُ عَنْ الْمُتَّهَمِينَ',
    book: 'majmu-fatawa-ibn-taymiyya',
    vol: '13',
    page: 385,
  },
  // the words are on Ibn Kathir, whose words the book keeps; not on the committee that abridged it
  'ibn-kathir': {
    who: 'ابن كثير',
    said: 'قال ابن باز في ابن كثير نفسه، مؤلف التفسير الذي اختُصر منه هذا الكتاب',
    quote: 'وكتب التفسير المعتمدة كتفسير ابن جرير وابن كثير والبغوي ونحوهم من أهل السنة',
    book: 'majmu-fatawa-ibn-baz',
    vol: '5',
    page: 270,
  },
  // the foreword is in this edition, dated 15 Ramadan 1416 (Shamela 42, page 4)
  saadi: {
    said: 'كتب ابن عثيمين في تقديمه للكتاب، يذكر مزاياه',
    quote: 'السير على منهج السلف في آيات الصفات فلا تحريف ولا تأويل يخالف مراد الله بكلامه فهو عمدة في تقرير العقيدة',
    book: 'saadi',
    page: 11,
  },
  // the preface is signed by Salih Al al-Shaykh, the Complex's supervisor-general (its front matter, Shamela 1407
  // pages 3–12); its pages are lettered in print, Shamela's 9 being «ز»
  muyassar: {
    who: 'الذين كتبوا «التفسير الميسر»',
    said: 'جاء في مقدمة الكتاب، بقلم صالح بن عبد العزيز آل الشيخ، أول الضوابط التي كُتب عليها',
    quote: 'تفسير الآيات وَفْق مذهب السلف الصالح في الاعتقاد',
    book: 'muyassar',
    vol: 'المقدمة',
    page: 9,
    printed: 'ز',
  },
  // Ibn Baz's foreword is dated 5/11/1404 (3/266); it stands for every book of Ibn 'Uthaymin's here
  'ibn-uthaymin': {
    said: 'كتب ابن باز في تقديمه لكتاب ابن عثيمين «القواعد المثلى في صفات الله وأسمائه الحسنى»',
    quote: 'فألفيته كتابا جليلا، قد اشتمل على بيان عقيدة السلف الصالح في أسماء الله وصفاته',
    book: 'majmu-fatawa-uthaymin',
    vol: '3',
    page: 265,
  },
  'muqaddima-usul': {
    said: 'قال ابن باز، بعد أن أوصى بالقرآن وكتب الحديث',
    quote: 'ثم كتب أهل العلم المعروفين بالعلم والفضل والعقيدة الصحيحة ككتب شيخ الإسلام ابن تيمية',
    book: 'majmu-fatawa-ibn-baz',
    vol: '7',
    page: 178,
  },
  // one standing for al-Shinqiti's two books here
  'daf-iham': {
    said: 'كتب عطية محمد سالم، تلميذ الشنقيطي، في ترجمته له، عن الشيخ عبد اللطيف بن إبراهيم آل الشيخ',
    quote:
      'لَمَّا سَمِعَ بَيَانَ الشَّيْخِ لِعَقِيدَةِ السَّلَفِ فِي مَسْجِدِ الشَّيْخِ مُحَمَّدٍ رَحِمَهُ اللَّهُ قَالَ: جَزَى اللَّهُ عَنَّا الشَّيْخَ مُحَمَّدًا الْأَمِينَ خَيْرًا عَلَى بَيَانِهِ هَذَا',
    book: 'tarjamat-al-shinqiti',
    vol: '9',
    page: 491,
  },
  // the third edition's preface, signed by Salih b. Humayd (Shamela 18102, front-matter pages 6–8)
  mukhtasar: {
    who: 'الذين كتبوا «المختصر في تفسير القرآن الكريم»',
    said: 'جاء في مقدمة الكتاب، بقلم صالح بن عبد الله بن حميد، في الميزات التي جمعها',
    quote: 'اتباع منهج سلف الأمة رضوان الله عليهم في التفسير -وفي بيان معاني آيات الصفاتِ خصوصًا- باتباع ما دلَّ عليه القرآن والسنة دون تأويل أو تحريف',
    book: 'mukhtasar',
    vol: 'المقدمة',
    page: 6,
  },
};

/** Whom the method page's claim names for a book with a standing: «الطبري», «ابن كثير», a committee. */
export const standingWho = (b: Book) => standings[b.id]?.who ?? b.by ?? b.author;

/**
 * The proof of the method page's line on Ibn Hazm («ما يُترك عمدًا»), checked on its page like a standing
 * (pipeline/check/definitions.ts).
 */
/**
 * The proof of the method page's line on the Ash'aris, the Maturidis and the Mu'tazila («ما يلتزمه الشرح»): Ibn
 * 'Uthaymin's words that they differ from the Salaf on Allah's attributes, checked on their pages like a standing
 * (pipeline/check/definitions.ts).
 */
export const sectsProof: Standing[] = [
  {
    said: 'قال ابن عثيمين في الأشاعرة والماتريدية',
    quote:
      'فالأشاعرة مثلا والماتريدية لا يعدون من أهل السنة والجماعة في هذا الباب، لأنهم مخالفون لما كان عليه النبي صلى الله عليه وسلم وأصحابه في إجراء صفات الله سبحانه وتعالى على حقيقتها',
    book: 'sharh-wasitiyya',
    vol: '1',
    page: 53,
  },
  {
    said: 'وقال في المعتزلة',
    quote: 'والمعتزلة ينكرون الصفات ويثبتون الأسماء',
    book: 'sharh-wasitiyya',
    vol: '2',
    page: 65,
  },
];
export const ibnHazmProof: Standing = {
  who: 'ابن حزم',
  said: 'قال ابن تيمية في ابن حزم',
  quote:
    'لَكِنْ قَدْ خَالَطَ مِنْ أَقْوَالِ الْفَلَاسِفَةِ وَالْمُعْتَزِلَةِ فِي مَسَائِلِ الصِّفَاتِ مَا صَرَفَهُ عَنْ مُوَافَقَةِ أَهْلِ الْحَدِيثِ فِي مَعَانِي مَذْهَبِهِمْ فِي ذَلِكَ',
  book: 'majmu-fatawa-ibn-taymiyya',
  vol: '4',
  page: 19,
};
