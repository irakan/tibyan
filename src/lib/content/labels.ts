// The knowledge layer's fixed strings (knowledge-layer spec §2.1, D85): each is used from here and nowhere else.
// The reasons for each wording are in the spec (read-once test); a change here is a change for the reader everywhere.

/** a reason point whose report al-Muharrar establishes (Point.reason.verdict 'established') */
export const REASON_TAG = 'سبب نزول الآية';
/** only while a reason point has no verdict yet (until the verdicts are written); never shown once every point has one */
export const REASON_TAG_LEGACY = 'ما رُوي في سبب نزولها';
/** the tag of a lesson that is a ruling of the religion (kind 'ruling'): a name for what the lesson is, never «فيها
 *  حكم شرعي», whose «فيها» points to nothing the reader can see (the heading is the ruling itself) */
export const RULING_TAG = 'حكم شرعي';
/** how many views the scholars hold on a question, said with who holds them, as docs/spec.md words it («للعلماء فيها أكثر
 *  من قول»): «للعلماء فيها قولان», never a bare «فيها قولان», which leaves the reader asking «in what, and whose?».
 *  `views` is point.ts viewsLabel («قولان», «ثلاثة أقوال»). */
export const SCHOLARS_HOLD = (views: string) => `للعلماء فيها ${views}`;
/** the tag of a point that gives another sound reading of the verse (not the one most mushafs print today) */
export const READING_TAG = 'قراءة أخرى';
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
