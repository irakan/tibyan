// The content contract shared by the pipeline (which validates it) and the app (which renders it).
// One file per verse: content/verses/{s}/{a}.json. Source texts: content/sources/{s}/{a}.json.
import * as v from 'valibot';
import { DEVICE_IDS } from './devices.ts';
import { RULING_TOPICS } from './topics.ts';

/** "2:255" */
export const VerseKey = v.pipe(v.string(), v.regex(/^\d{1,3}:\d{1,3}$/));

/**
 * A citation: an exact substring of one source segment. The exact-quote check (D34) verifies
 * `quote` occurs verbatim in segment `seg` after the normalisation in normalise.ts.
 */
export const Cite = v.object({
  seg: v.pipe(v.string(), v.minLength(3)),
  quote: v.pipe(v.string(), v.minLength(2)),
  /**
   * Withdrawn (D82): it marked a quote from Ibn Kathir's full text (D71), and the maintainer has restated that Ibn Kathir
   * comes only through «اليسير في اختصار تفسير ابن كثير». The content no longer carries it, and a cite that does is
   * refused here, with the gate's reason (pipeline/check/verse.ts reports a schema issue with its path). Kept as a
   * refusal rather than dropped, because an unknown key would be stripped without a word.
   */
  full: v.optional(
    v.never(
      "a cite to Ibn Kathir's full text; D82 withdrew them: cite «اليسير في اختصار تفسير ابن كثير» (the ibn-kathir segment or its takhrij) or another book",
    ),
  ),
});

/**
 * A sentence written by the AI from the scholars' words. Inline tokens in `text`:
 *  ⟦2:3:1-4⟧  Quran words, inserted from the Quran data at render time (never typed, D37)
 *  ⟦2:3⟧      a whole verse
 *  ⟦t:id⟧…⟦/t⟧ a religious term (tappable, D23)
 */
export const Sentence = v.object({
  text: v.pipe(v.string(), v.minLength(2)),
  cites: v.pipe(v.array(Cite), v.minLength(1)),
  /** word positions [from, to] in this verse that the sentence explains (D3) */
  words: v.optional(v.tuple([v.number(), v.number()])),
  /** a story detail reported from the books of the Jews and Christians (D47): the app shows «منقول من كتب اليهود
   *  والنصارى» after it (labels.ts ISR_TAG). Kept only as al-Yasir reports it, with a verdict in the same point. */
  isr: v.optional(v.literal(true)),
  /** the writer's mark (D92): the sentence reports a view in order to say it is wrong, such as one that explains an
   *  attribute of Allah away (ADR 0007, 0024). The checks then read it as a refutation (the creed check, and a quote cut
   *  before the scholar's «وهذا باطل»); the creed pass checks that it says the view is wrong. */
  refutes: v.optional(v.literal(true)),
});

/** One view in a disagreement (D26). */
export const View = v.object({
  label: v.string(),
  /** who held it, as named in the sources */
  holders: v.array(v.string()),
  sentences: v.pipe(v.array(Sentence), v.minLength(1)),
  /** scholars (book authors) who preferred this view, as they stated */
  preferredBy: v.optional(v.array(v.string())),
  /** the whole view is a report from the books of the Jews and Christians (D47; as Sentence.isr) */
  isr: v.optional(v.literal(true)),
});

export const PointKind = v.picklist(['meaning', 'disagreement', 'reading', 'reason', 'ruling', 'lesson', 'eloquence', 'previous', 'about']);

/** A rhetorical device from the app's controlled list (devices.ts). */
export const DeviceId = v.picklist(DEVICE_IDS);

/** al-Muharrar's verdict on a reason point, in its own words (knowledge-layer spec K1): only 'established' shows the
 *  label «سبب نزول الآية». The cite is the sentence of the muharrar-asbab segment that gives the verdict, exact. */
export const ReasonVerdict = v.object({
  verdict: v.picklist(['established', 'not-established']),
  cite: Cite,
});

/** The «فهرس» lists a point belongs to that the text cannot show by itself (the app's classification, D64's device
 *  precedent; spec §2.3). What the point is, is in its own cited sentences. `names`: the point outside the wording
 *  section that the list «آيات خُتمت باسم من أسماء الله» opens for its verse, on what the ending with Allah's name means
 *  («ما معنى ختم الآية بـ…؟»); a wording point on the ending says so by its device, `khatm` (D92: read from the marks,
 *  never from the heading's words). */
export const ListMark = v.picklist(['virtue', 'parable', 'abrogation', 'conflict', 'story', 'names']);

/** What a point that reconciles two texts sets its verse against (spec §3.11), the note on its row of the list «ما قد
 *  يبدو اختلافًا في القرآن» (lists.ts CONFLICT_NOTES): another verse, two parts of this verse, or a hadith. */
export const ConflictWith = v.picklist(['verse', 'within', 'hadith']);

/** A ruling lesson's topic in «فهرس» → «أحكام», from the app's controlled list (topics.ts). */
export const RulingTopic = v.picklist(RULING_TOPICS);

/** A point under a question heading (D25). */
export const Point = v.object({
  q: v.pipe(v.string(), v.minLength(4)),
  kind: PointKind,
  sentences: v.array(Sentence),
  /** present when kind = disagreement: «للعلماء فيها أكثر من قول» */
  views: v.optional(v.pipe(v.array(View), v.minLength(2))),
  /** points in the eloquence section only (any kind): the devices the point is about. The label is the app's
   *  classification; what the device does in the verse is in the point's sentences, from the scholars. */
  device: v.optional(
    v.pipe(
      v.array(DeviceId),
      v.minLength(1),
      v.check((ids) => new Set(ids).size === ids.length, 'a device is listed once'),
    ),
  ),
  /** kind 'reason' only (pipeline/check/verse.ts): al-Muharrar's verdict */
  reason: v.optional(ReasonVerdict),
  /** kind 'disagreement' only: the Quran leaves this person or thing unnamed, so the point leads with that answer and
   *  folds the reported identifications under «الأقوال التي رُويت في تعيينه/تعيينها» (spec K5). The value agrees with
   *  the thing: 'm' «لم يسمّه القرآن», 'f' «لم يسمّها القرآن». */
  unnamed: v.optional(v.picklist(['m', 'f'])),
  /** the lists this point is a row of */
  lists: v.optional(
    v.pipe(
      v.array(ListMark),
      v.minLength(1),
      v.check((ids) => new Set(ids).size === ids.length, 'a list is named once'),
    ),
  ),
  /** the topic a ruling is filed under in «فهرس» → «أحكام»: every ruling lesson; a lesson where the scholars disagree on
   *  a ruling; a points-section point on a ruling its verse's lessons do not give (the wine of 2:219, D99 audit) */
  topic: v.optional(RulingTopic),
  /** an explainer card the point opens that its shape does not already give (explainers.ts; the others follow from
   *  `unnamed`, `lists` and `against`): «هل في القرآن آيات لا يُفهم معناها؟» under the creed anchors of spec §4.8 */
  explainer: v.optional(v.picklist(['muhkam'])),
  /** a point that reconciles texts that seem to conflict (spec §3.11): what its verse is set against. Every such point
   *  carries it and no other does (gate rule conflict-mark: a points-section point citing a «conflicts» book or headed
   *  «كيف يُجمع بين…؟», a lesson marked `conflict`); the list and the point's explainer link read it alone (D92) */
  against: v.optional(ConflictWith),
  /** a wording point that compares its verse's words with other verses' (D99 audit): those verses, each quoted in the
   *  point (gate rule compares-mark). The list «لفظ قريب من آية أخرى» and each compared verse's back-link read it
   *  alone (D92), never a verse a sentence quotes as evidence or context. */
  compares: v.optional(
    v.pipe(
      v.array(VerseKey),
      v.minLength(1),
      v.check((ks) => new Set(ks).size === ks.length, 'a verse is listed once'),
    ),
  ),
});

/** A point outside the eloquence section, where device labels are refused (not silently dropped). */
const PlainPoint = v.pipe(
  Point,
  v.check((p) => p.device === undefined, 'device is only for points in the eloquence section'),
);

export const Term = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  label: v.string(),
  definition: v.pipe(v.array(Sentence), v.minLength(1)),
});

/**
 * The glossary (content/glossary.json, D92): every term defined once, from a book's own words, so a term marked in any
 * verse opens its definition. A verse whose own books define the term shows theirs (its `terms`); any other verse shows
 * this one.
 */
/** A quote from a book's printed page (devices.ts `Definition`): the stored page, content/books/{book}.json. */
export const PageQuote = v.object({
  quote: v.pipe(v.string(), v.minLength(3)),
  book: v.string(),
  page: v.pipe(v.number(), v.integer()),
  /** the volume, in a book of several */
  vol: v.optional(v.string()),
});
/** A glossary sentence: over a verse's books (`cites`), or over a book's page where no tafsir book defines the term
 *  (`quotes`: Ibn 'Uthaymin's books of creed, fiqh and hadith), or both; never over neither. */
export const GlossarySentence = v.pipe(
  v.object({ ...Sentence.entries, cites: v.array(Cite), quotes: v.optional(v.array(PageQuote)) }),
  v.check((s) => s.cites.length > 0 || (s.quotes?.length ?? 0) > 0, 'a glossary sentence rests on no quote'),
);
export const GlossaryTerm = v.object({
  ...Term.entries,
  definition: v.pipe(v.array(GlossarySentence), v.minLength(1)),
  /** the verse whose books hold the passages its `cites` quote, when it has any */
  from: v.optional(v.pipe(v.string(), v.regex(/^\d{1,3}:\d{1,3}$/))),
  /** a group a view is held by: the holder forms, exactly as the verses write them («الأئمة الأربعة»), that open
   *  this definition from a «قال به» line (no person's card fits a group) */
  holders: v.optional(v.array(v.string())),
  /** what the term is in creed (ADR 0024), for the content check: a group outside Ahl al-Sunna («المعتزلة»), Ahl
   *  al-Sunna and the Salaf themselves, or a word that judges a creed («البدعة», «التأويل») */
  creed: v.optional(v.picklist(['sect', 'sunni', 'term'])),
  /** a field term the content check looks for (ADR 0024): its spellings in the app's own words, refused in a heading
   *  (shown without its marks) and explained at a sentence's first use. A spelling with «ال» is found as written;
   *  one without it is a noun stem, found with or without «ال» and with an ending (ة، ات، ا، ين، ون، ان) */
  forms: v.optional(v.array(v.string())),
  /** spellings refused in a heading only: in a sentence they are mostly the plain word («متشابه», «إسرائيلي») */
  headingForms: v.optional(v.array(v.string())),
});
export const Glossary = v.pipe(
  v.array(GlossaryTerm),
  v.check((list) => new Set(list.map((t) => t.id)).size === list.length, 'a term id is defined twice'),
);

/** A point of this verse: 'p3', 'l2', 'e0' (section letter and index, as fihris ids are), or the summary. */
export const PointRef = v.pipe(v.string(), v.regex(/^(?:[ple]\d+|summary)$/));

/** Word positions [from, to] in this verse. */
const Span = v.pipe(
  v.tuple([v.number(), v.number()]),
  v.check(([from, to]) => Number.isInteger(from) && Number.isInteger(to) && from >= 1 && from <= to, 'a word span runs from word 1 on, forwards'),
);

/**
 * One who/what line under «الخلاصة» (spec §4.1): a plain sentence that sums up a cited point and links to it.
 * Fixed frames; the fills are authored and cited. `line` is absent where the app writes the line itself: for a
 * disagreement point («للعلماء في المقصود بـ﴿…﴾ قولان ←») and for kinds 'unnamed' and 'story'.
 */
export const WhoLine = v.object({
  kind: v.picklist(['speaker', 'addressee', 'meant', 'asked', 'unnamed', 'story']),
  /** the point the line sums up */
  point: PointRef,
  /** the Quran words of this verse the line is about, when there are some */
  words: v.optional(Span),
  /** at most 14 words, citing only quotes its point already cites (gate rule who-line) */
  line: v.optional(Sentence),
});

/** A prayer in the verse's own words (spec §3.4): its span, and the point that explains it. */
export const Prayer = v.object({
  words: Span,
  point: v.optional(PointRef),
});

export const HardWord = v.object({
  /** word positions [from, to] in this verse */
  words: v.tuple([v.number(), v.number()]),
  /** the glossed text as the book prints it */
  text: v.string(),
  /** the gloss, verbatim from the book */
  gloss: v.string(),
  book: v.string(),
});

export const VerseLink = v.object({
  key: VerseKey,
  /** why it is linked, from the sources */
  note: v.optional(Sentence),
});

export const CheckResult = v.object({
  pass: v.boolean(),
  notes: v.optional(v.array(v.string())),
});

export const Meta = v.object({
  generatedAt: v.string(),
  writer: v.string(),
  checker: v.string(),
  attempts: v.number(),
  checks: v.object({
    schema: CheckResult,
    exactQuote: CheckResult,
    backing: CheckResult,
    completeness: CheckResult,
    attributes: v.optional(CheckResult),
  }),
});

/**
 * A surah's introduction: content/surahs/{s}.json, written from content/sources/{s}/intro.json.
 * Points (kind "about") under question headings: its name, where it was revealed, its aims, its virtues.
 */
export const SurahIntro = v.object({
  surah: v.number(),
  status: v.picklist(['ready', 'originals']),
  points: v.array(PlainPoint),
  meta: Meta,
});

export const VerseContent = v.object({
  key: VerseKey,
  /** ready = AI explanation passed all checks; originals = fallback (D36) */
  status: v.picklist(['ready', 'originals']),
  summary: v.array(Sentence),
  points: v.array(PlainPoint),
  lessons: v.array(PlainPoint),
  eloquence: v.array(Point),
  connections: v.object({
    previous: v.optional(v.array(Sentence)),
    verses: v.array(VerseLink),
  }),
  terms: v.array(Term),
  hardWords: v.array(HardWord),
  /** at most three who/what lines (spec §4.1) */
  who: v.optional(v.pipe(v.array(WhoLine), v.maxLength(3))),
  /** the prayers in the verse's text, for «فهرس» → «دعاء» */
  prayers: v.optional(v.pipe(v.array(Prayer), v.minLength(1))),
  meta: Meta,
});

/** A segment of a source book for one verse: verbatim text, with print volume/page. */
export const Segment = v.object({
  /** `{book}:{s}:{a}`, or `{section id}:{s}:{a}` for a part of a book quoted on its own (books.ts `sections`) */
  id: v.string(),
  book: v.string(),
  /** the part of the book the text is, when the book is quoted by parts: Ibn 'Uthaymin's «الفوائد» and «التفسير» */
  section: v.optional(v.string()),
  /** where the text is from when the printed book does not have it (al-Muyassar's surah openings): said in place of the
   *  edition and its pages wherever the text is quoted */
  unprinted: v.optional(v.string()),
  text: v.string(),
  vol: v.optional(v.string()),
  page: v.optional(v.number()),
  /** print page changes inside the text: from character `at` on, the text is on vol/page */
  pageMarks: v.optional(v.array(v.object({ at: v.number(), vol: v.optional(v.string()), page: v.number() }))),
  /**
   * `ibn-kathir` only: where «اليسير» prints its editors' words, written into the text there
   * (pipeline/build/ibn-kathir.ts): its takhrij of a hadith («[البخاري/ ٤١٤٣ ومسلم/ ٢٠١٧ واللفظ له]»), a span from its
   * «[» to after its «]», and, marked `replaces`, its lead-ins that stand for Ibn Kathir's words where it rewrites them
   * («روى الإمام أحمد [١٢٣٧٦]» for his «قال الإمام أحمد: حدثنا…»), a span of one line. The words in them are al-Yasir's
   * editors', not Ibn Kathir's (credited «من تخريج لجنة «اليسير في اختصار تفسير ابن كثير»»). Other square brackets in the
   * text are not: Ibn Kathir's words that Salama's edition adds from other manuscripts (D56), and Quran references
   * («[لُقْمَانَ: ١٤]»). How a cite's quote reads them: takhrij-text.ts.
   */
  takhrij: v.optional(v.array(v.object({ start: v.number(), end: v.number(), replaces: v.optional(v.literal(true)) }))),
  /** verse keys this segment's entry covers (grouped entries); empty for a surah introduction */
  covers: v.array(VerseKey),
  /**
   * Where the same passage is printed in another book: Ibn Kathir's in «اليسير» (ibn-kathir → al-yasir), whose
   * volume and pages the reader is shown (library.ts `pagesFrom`, content/printed.ts). `pageMarks`, optional, says
   * where in this segment's text that book's page changes, as the segment's own `pageMarks` do; without it a quote
   * is given all of `pages`.
   */
  alsoIn: v.optional(
    v.array(
      v.object({
        book: v.string(),
        vol: v.optional(v.string()),
        pages: v.array(v.number()),
        pageMarks: v.optional(v.array(v.object({ at: v.number(), vol: v.optional(v.string()), page: v.number() }))),
      }),
    ),
  ),
});

export const VerseSources = v.object({
  key: VerseKey,
  segments: v.array(Segment),
});

/** sources for a surah's introduction: content/sources/{s}/intro.json */
export const SurahSources = v.object({
  surah: v.number(),
  segments: v.array(Segment),
});

/**
 * Where the Quran's own words name a person, a group or a place: the verse and the word span (the list and the card
 * show those words from the Quran data, D37). Data the card holds, never found by matching its aliases (D92): «يَٰبَنِيٓ
 * إِسۡرَٰٓءِيلَ» names the people, not Ya'qub, though «إسرائيل» is one of his names. The gate warns of a finished verse
 * whose words hold an alias the card does not list (pipeline/check/cards.ts named-unlisted).
 */
const Named = v.object({ key: VerseKey, words: Span });

/**
 * The honorific the app writes after a person's name (holder lines, card titles). Companions: «رضي الله عنهما» for a
 * Companion son or daughter of a Companion father named in the card's name («ابن عباس», «جابر بن عبد الله»). The
 * prophets the Quran names, Jibril and Mika'il: «عليه السلام»; Maryam: «عليها السلام»; the Prophet: «ﷺ». No other
 * card has one (no «رحمه الله» in v1).
 */
export const Honorific = v.picklist(['رضي الله عنه', 'رضي الله عنها', 'رضي الله عنهما', 'عليه السلام', 'عليها السلام', 'ﷺ']);

export const PersonKind = v.picklist(['companion', 'successor', 'scholar', 'quran', 'story', 'author']);

/** A person card (D75): content/people.json is a list of these; pipeline/tools/people-check.ts ties the content's names to them. */
export const Person = v.object({
  id: v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/)),
  /** the name as the app writes it, without an honorific */
  name: v.pipe(v.string(), v.minLength(2)),
  honorific: v.optional(Honorific),
  full: v.pipe(v.string(), v.minLength(2)),
  /** every spelling the content uses for this person */
  aliases: v.pipe(v.array(v.string()), v.minLength(1)),
  /** kind 'quran' only: where the Quran names them (`Named`), the rows of «مَن سمّاهم القرآن». A 'story' card is
   *  someone the Quran leaves unnamed, and never has it (cards.ts, card-named). */
  named: v.optional(v.pipe(v.array(Named), v.minLength(1))),
  kind: PersonKind,
  /** year of death, hijri */
  died: v.optional(v.pipe(v.number(), v.integer())),
  card: v.pipe(v.string(), v.minLength(2)),
  source: v.pipe(v.string(), v.minLength(2)),
  /**
   * Verse keys where the Quran leaves someone unnamed and this card is one of the identifications reported (أورميا
   * and عزير at 2:259). The card then says the Quran did not name him («والقرآن لم يسمِّ ذلك الرجل», gate rule
   * card-unnamed) and attributes the identification.
   */
  identifies: v.optional(v.pipe(v.array(VerseKey), v.minLength(1))),
  /**
   * Most of what he tells is from the books of the Jews and Christians, as the card's source says (وهب بن منبه، كعب
   * الأحبار). A view only such men hold, or a sentence that marks one of them, is checked as a report from those books
   * (D47; gate rule isr-holder).
   */
  isr: v.optional(v.literal(true)),
});

export const People = v.pipe(
  v.array(Person),
  v.check((cards) => new Set(cards.map((c) => c.id)).size === cards.length, 'a card id is used once'),
);

/** A card id: lower-case Latin letters, digits and «-». */
const CardId = v.pipe(v.string(), v.regex(/^[a-z0-9-]+$/));
/** A list of cards whose ids are each used once. */
const cardList = <T extends v.GenericSchema<unknown, { id: string }>>(card: T) =>
  v.pipe(
    v.array(card),
    v.check((cards) => new Set(cards.map((c) => c.id)).size === cards.length, 'a card id is used once'),
  );
const order = (key: string) => key.split(':').map(Number) as [number, number];

/**
 * A story of the Quran told over a range of verses (spec §3.8): content/stories.json is a list of these. Its title is
 * from the books' own name for the story; its intro states only what the Quran states, or what al-Yasir reports with a
 * verdict (gate rule story-file). Card sentences are cited `Sentence`s, so the exact-quote check verifies them.
 */
export const Story = v.pipe(
  v.object({
    id: CardId,
    /** plain Arabic, at most 8 words */
    title: v.pipe(
      v.string(),
      v.minLength(4),
      v.check((t) => t.trim().split(/\s+/).length <= 8, 'a story title has at most 8 words'),
    ),
    from: VerseKey,
    to: VerseKey,
    intro: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(2)),
    /** person card ids */
    people: v.array(v.string()),
  }),
  v.check((x) => {
    const [fs, fa] = order(x.from);
    const [ts, ta] = order(x.to);
    return fs === ts && fa <= ta;
  }, 'a story runs forwards within one surah'),
);
export const Stories = cardList(Story);

/** A group the Quran speaks to or about (spec §4.4): content/communities.json. «community» in code, since «group»
 *  already names the holders of a view; the reader never sees the word. */
export const Community = v.object({
  id: CardId,
  name: v.pipe(v.string(), v.minLength(2)),
  /** every spelling the content uses for the group («بني إسرائيل», «بنو إسرائيل») */
  aliases: v.pipe(v.array(v.string()), v.minLength(1)),
  /** where the Quran names the group (`Named`): rows of «فئات يذكرها القرآن», before the verses its who lines mark */
  named: v.optional(v.pipe(v.array(Named), v.minLength(1))),
  card: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(3)),
  /** runs of verses about the group whose words do not name it (2:8–20 on the hypocrites, «يخادعون الله…»), each
   *  over a quote that says whom they are about (pipeline/check/cards.ts): their verses are rows of the group's list */
  passages: v.optional(
    v.array(
      v.pipe(
        v.object({ from: VerseKey, to: VerseKey, cites: v.pipe(v.array(Cite), v.minLength(1)) }),
        v.check((x) => {
          const [fs, fa] = order(x.from);
          const [ts, ta] = order(x.to);
          return fs === ts && fa <= ta;
        }, 'a passage runs forwards within one surah'),
      ),
    ),
  ),
});
export const Communities = cardList(Community);

/** A place our books name (spec §3.10): content/places.json. No modern atlas and no maps: only the books' words. */
export const Place = v.object({
  id: CardId,
  name: v.pipe(v.string(), v.minLength(2)),
  aliases: v.pipe(v.array(v.string()), v.minLength(1)),
  /** where the Quran names it (`Named`), in the finished verses; none for a place only the explanations name
   *  («المدينة», «الشام»), whose card is then reached from its marks alone */
  named: v.optional(v.pipe(v.array(Named), v.minLength(1))),
  card: v.pipe(v.array(Sentence), v.minLength(1), v.maxLength(3)),
  /** where the books disagree on its location: the point that gives the views */
  disputed: v.optional(v.object({ key: VerseKey, point: PointRef })),
});
export const Places = cardList(Place);

export type VerseContent = v.InferOutput<typeof VerseContent>;
export type Sentence = v.InferOutput<typeof Sentence>;
export type Point = v.InferOutput<typeof Point>;
export type View = v.InferOutput<typeof View>;
export type Term = v.InferOutput<typeof Term>;
export type GlossaryTerm = v.InferOutput<typeof GlossaryTerm>;
export type HardWord = v.InferOutput<typeof HardWord>;
export type Segment = v.InferOutput<typeof Segment>;
export type SurahSources = v.InferOutput<typeof SurahSources>;
export type SurahIntro = v.InferOutput<typeof SurahIntro>;
export type VerseSources = v.InferOutput<typeof VerseSources>;
export type Honorific = v.InferOutput<typeof Honorific>;
export type Person = v.InferOutput<typeof Person>;
export type ReasonVerdict = v.InferOutput<typeof ReasonVerdict>;
export type ListMark = v.InferOutput<typeof ListMark>;
export type ConflictWith = v.InferOutput<typeof ConflictWith>;
export type WhoLine = v.InferOutput<typeof WhoLine>;
export type Prayer = v.InferOutput<typeof Prayer>;
export type Story = v.InferOutput<typeof Story>;
export type Community = v.InferOutput<typeof Community>;
export type Place = v.InferOutput<typeof Place>;
