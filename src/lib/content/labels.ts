// The knowledge layer's fixed strings (knowledge-layer spec §2.1, D85): each is used from here and nowhere else.
// The reasons for each wording are in the spec (read-once test); a change here is a change for the reader everywhere.

/** a reason point whose report al-Muharrar establishes (Point.reason.verdict 'established') */
export const REASON_TAG = 'سبب نزول الآية';
/** only while a reason point has no verdict yet (until the verdicts are written); never shown once every point has one */
export const REASON_TAG_LEGACY = 'ما رُوي في سبب نزولها';
/** how many views the scholars hold on a question, said with who holds them, as docs/spec.md words it («للعلماء فيها أكثر
 *  من قول»): «للعلماء فيها قولان», never a bare «فيها قولان», which leaves the reader asking «in what, and whose?».
 *  `views` is point.ts viewsLabel («قولان», «ثلاثة أقوال»). */
export const SCHOLARS_HOLD = (views: string) => `للعلماء فيها ${views}`;
/** the tag of a point that gives another sound reading of the verse (not the one most mushafs print today) */
export const READING_TAG = 'قراءة أخرى';
/** under the reason list's name in «فهرس»: whose verdict sorts it, so a reader does not take a verse missing from it for
 *  a verse with no reported reason at all (al-Muharrar studies the reports in nine books of hadith; D99 audit) */
export const REASON_LIST_SUB =
  'ما رُوي في تسعة من كتب الحديث من الحوادث التي نزلت الآيات بسببها، وهل ثبت كل منها أم لا، كما حكم خالد المزيني في كتابه «المحرر في أسباب نزول القرآن من خلال الكتب التسعة»';
/** the group, in «فهرس», of the verses whose reported reason al-Muharrar does not establish */
export const REASON_UNPROVEN_GROUP = 'رُوي فيها سبب نزول، ولم يثبت';
/** agrees with the thing left unnamed: الجزء (m), الشجرة (f) */
export const UNNAMED_TAG = { m: 'لم يسمّه القرآن', f: 'لم يسمّها القرآن' } as const;
export const UNNAMED_FOLD = { m: 'الأقوال التي رُويت في تعيينه', f: 'الأقوال التي رُويت في تعيينها' } as const;
/** after a sentence or view with `isr` */
export const ISR_TAG = 'منقول من كتب اليهود والنصارى';
/** the line at the end of a verse's explanation that names its lists */
export const IN_LISTS = 'هذه الآية في قوائم الفهرس:';
export const LIST_PREV = 'السابقة';
export const LIST_NEXT = 'التالية';
/** the two tabs of «فهرس» that hold the lists (content/lists.ts) */
// a whole label: «آيات فيها…» read as text cut off (D83)
export const LISTS_TAB = 'قوائم الآيات';
export const CARDS_TAB = 'قصص وأشخاص وأماكن';
/** the lists of the «قصص وأشخاص وأماكن» tab, each group one card's (a story, a person, a group of people, a place);
 *  every other list is in «قوائم الآيات» */
export const CARD_LISTS = ['story', 'person', 'community', 'place'] as const;
