// The library's index (D30, D45): each book's id and the id prefixes of its parts, in library order (the order its
// texts are shown in). Only what the first screen of an explanation needs: the order of the original texts. It is
// first-load code, so it stays this small: the names a book is cited by are in titles.ts, and everything else about
// a book (author in full, edition, roles) in books.ts, both loaded with the screens that show them.

export type BookRef = {
  id: string;
  /** the id prefixes of the book's parts quoted on their own (books.ts `sections`): «ibn-uthaymin-tafsir» */
  parts?: string[];
  /**
   * The book, named in a segment's `alsoIn`, whose volume and pages the reader is shown instead of the segment's
   * own (content/printed.ts). Ibn Kathir is quoted from «اليسير في اختصار تفسير ابن كثير» (D32): the letters of
   * his segments were taken from a digital copy of his full tafsir, so their own vol/page are that copy's.
   */
  pagesFrom?: string;
};

export const library: BookRef[] = [
  { id: 'tabari' },
  { id: 'ibn-kathir', pagesFrom: 'al-yasir' },
  { id: 'saadi' },
  { id: 'muyassar' },
  { id: 'ibn-uthaymin', parts: ['ibn-uthaymin-tafsir'] },
  { id: 'sharh-balagha' },
  { id: 'usul-tafsir' },
  { id: 'muqaddima-usul' },
  { id: 'qawaid-hisan' },
  { id: 'daf-iham' },
  { id: 'siraj' },
  { id: 'muyassar-gharib' },
  { id: 'mukhtasar' },
  { id: 'muharrar-asbab' },
  { id: 'samarrai-tabir' },
  { id: 'samarrai-lamasat' },
  { id: 'samarrai-kalima' },
  { id: 'samarrai-asrar' },
  { id: 'samarrai-asila' },
  { id: 'samarrai-qabasat' },
  { id: 'samarrai-maqam' },
  { id: 'samarrai-tariq' },
  { id: 'samarrai-jumla' },
  { id: 'samarrai-nahw' },
];

/** A book by its id, or by the id prefix of one of its parts: a part's texts are shown and credited as the book's. */
export const refById = new Map<string, BookRef>(library.flatMap((b) => [[b.id, b] as const, ...(b.parts ?? []).map((x) => [x, b] as const)]));

