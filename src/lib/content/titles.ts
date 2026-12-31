// Each book's full title, and its author's name as the app writes it after the title (D30, D45; the maintainer's rule:
// a book is cited by its full title, never by a shortened one, and never by its author's name standing for it).
// Kept apart from library.ts so the explanation's first frame carries none of it (first-load JS ≤ 60 KB): only the
// screens that name a book load it (source lines, sheets, the original texts, the welcome's example). books.ts
// takes its titles from here, and a unit test holds the two lists together.
import { refById } from './library.ts';

/**
 * `holders`: the names by which a view's holder means the book itself, a committee's work and not one man's: the holder
 * line says «ومن الكتب: «التفسير الميسر»», and «مَن هؤلاء؟» says a committee wrote it (bookHolder; D92: data on the
 * book, never a holder's words matched in the components). They are the aliases of the book's own card in people.json
 * (a unit test holds the two together); here, so the line is right before the cards load.
 */
export const titles: Record<string, { title: string; by?: string; holders?: string[] }> = {
  'tabari': { title: 'جامع البيان عن تأويل آي القرآن', by: 'الطبري' },
  'ibn-kathir': { title: 'اليسير في اختصار تفسير ابن كثير' },
  'saadi': { title: 'تيسير الكريم الرحمن في تفسير كلام المنان', by: 'السعدي' },
  'muyassar': { title: 'التفسير الميسر', holders: ['التفسير الميسر', 'الميسر'] },
  'ibn-uthaymin': { title: 'تفسير القرآن الكريم', by: 'ابن عثيمين' },
  'sharh-balagha': { title: 'شرح البلاغة من كتاب قواعد اللغة العربية', by: 'ابن عثيمين' },
  'usul-tafsir': { title: 'أصول في التفسير', by: 'ابن عثيمين' },
  'muqaddima-usul': { title: 'مقدمة في أصول التفسير', by: 'ابن تيمية' },
  'qawaid-hisan': { title: 'القواعد الحسان لتفسير القرآن', by: 'السعدي' },
  'daf-iham': { title: 'دفع إيهام الاضطراب عن آيات الكتاب', by: 'الشنقيطي' },
  'siraj': { title: 'السراج في بيان غريب القرآن', by: 'الخضيري' },
  'muyassar-gharib': { title: 'الميسر في غريب القرآن' },
  'mukhtasar': { title: 'المختصر في تفسير القرآن الكريم' },
  'muharrar-asbab': { title: 'المحرر في أسباب نزول القرآن من خلال الكتب التسعة', by: 'خالد المزيني' },
  'samarrai-tabir': { title: 'التعبير القرآني', by: 'السامرائي' },
  'samarrai-lamasat': { title: 'لمسات بيانية في نصوص من التنزيل', by: 'السامرائي' },
  'samarrai-kalima': { title: 'بلاغة الكلمة في التعبير القرآني', by: 'السامرائي' },
  'samarrai-asrar': { title: 'من أسرار البيان القرآني', by: 'السامرائي' },
  'samarrai-asila': { title: 'أسئلة بيانية في القرآن الكريم', by: 'السامرائي' },
  'samarrai-qabasat': { title: 'قبسات من البيان القرآني', by: 'السامرائي' },
  'samarrai-maqam': { title: 'مراعاة المقام في التعبير القرآني', by: 'السامرائي' },
  'samarrai-tariq': { title: 'على طريق التفسير البياني', by: 'السامرائي' },
  'samarrai-jumla': { title: 'الجملة العربية والمعنى', by: 'السامرائي' },
  'samarrai-nahw': { title: 'معاني النحو', by: 'السامرائي' },
};

/** «لـ» joined to a name: «للطبري», «لابن كثير», «لخالد المزيني». */
const lam = (name: string) => (name.startsWith('ال') ? `ل${name.slice(1)}` : `ل${name}`);

/**
 * How the app names a book wherever it cites it (a book's id, or one of its parts'): its full title in «», then its
 * author, «جامع البيان عن تأويل آي القرآن» للطبري; a book by a committee, or whose title names its author, by its
 * title alone: «التفسير الميسر», «اليسير في اختصار تفسير ابن كثير». An unknown id is returned as it is.
 */
export function bookName(id: string): string {
  const ref = refById.get(id);
  const t = ref && titles[ref.id];
  if (!t) return id;
  return t.by && !t.title.includes(t.by) ? `«${t.title}» ${lam(t.by)}` : `«${t.title}»`;
}

/** The book a view's holder means (its `holders`), else undefined: the holder is a person or a group. */
export const bookHolder = (holder: string): string | undefined => Object.keys(titles).find((id) => titles[id]!.holders?.includes(holder));
