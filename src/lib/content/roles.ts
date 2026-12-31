// What each role of a book (books.ts `roles`) is called on the method page. Keyed by string, not by books.ts's
// Role type, so the library can gain a role before the page does; a unit test fails until it has its label.
export const roleNames: Record<string, string> = {
  meaning: 'المعنى',
  lessons: 'ما استنبطه العلماء من الآية',
  eloquence: 'ما قاله العلماء في ألفاظ الآية',
  puzzles: 'الجواب عمّا يصعب فهمه',
  conflicts: 'الجمع بين آيات يُظن أنها تتعارض',
  connections: 'صلتها بما قبلها، والآيات التي يستشهد بها العلماء',
  hardWords: 'معاني الكلمات',
  intro: 'عن السورة',
  reasons: 'الحادثة التي نزلت الآية بسببها',
  definitions: 'تعريف أسماء الأساليب',
  // the explainer cards (explainers.ts): each answers one question a reader meets across many verses
  questions: 'الجواب عن أسئلة عامة عن القرآن',
  // the glossary (content/glossary.json, D92): a term no tafsir book of the library defines
  terms: 'تعريف المصطلحات',
};

/** «المعنى، الفوائد والأحكام»: a book's roles as the method page lists them. */
export const rolesText = (roles: readonly string[]) =>
  roles
    .map((r) => roleNames[r])
    .filter(Boolean)
    .join('، ');
