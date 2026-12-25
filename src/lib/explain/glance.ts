// «في هذه الآية» (D68): the line under the summary that says what the verse's explanation holds, each item a link
// to its section or point. Pure functions, unit-tested (tests/unit/outline.test.ts); drawn with the sections after
// the first frame (Rest.svelte), so not first-load code.
import { READING_TAG, REASON_TAG, REASON_TAG_LEGACY } from '../content/labels.ts';
import type { Point, Sentence, VerseContent } from '../content/schema.ts';
import { ar, counted as countedAr } from '../text/arabic.ts';
import { wordCount } from './text.ts';

/** The forms of a counted noun: one («مسألة واحدة»), two («مسألتان»), 3–10 («مسائل»), 11 and up («مسألة»). */
type Forms = readonly [string, string, string, string];

/** «مسألة واحدة»، «مسألتان»، «٣ مسائل»، «١١ مسألة»، «١٠٣ مسائل»: the noun agrees with the number (arabic.ts). */
export const counted = (n: number, [one, two, few, many]: Forms): string => countedAr(n, { one, two, few, many });

/** The headings of the sections a count opens (Rest.svelte draws them from here): a count says the same name. */
export const HEADINGS = { points: 'تفصيل المعاني', lessons: 'ما استنبطه العلماء من الآية', eloquence: 'ما قاله العلماء في ألفاظ الآية' } as const;

const POINTS: Forms = ['سؤال واحد', 'سؤالان', 'أسئلة', 'سؤالًا'];
const LESSONS: Forms = ['فائدة واحدة', 'فائدتان', 'فوائد', 'فائدة'];
const RULINGS: Forms = ['حكم واحد', 'حكمان', 'أحكام', 'حكمًا'];
/** after «في»: «في موضع واحد»، «في موضعين»، «في ٣ مواضع»، «في ١١ موضعًا» */
const PLACES: Forms = ['موضع واحد', 'موضعين', 'مواضع', 'موضعًا'];

/** a count and what it says more: «٢٢ مسألة، ١٠ فيها أكثر من قول» */
const and = (count: string, more: string | false) => (more ? `${count}، ${more}` : count);

/** One item of «في هذه الآية»: its words (a count's are its section's heading), an aside, and the id of what it jumps to. */
export type GlanceItem = { text: string; aside?: string; target: string };

/** Where the first point that passes `test` is, as a point id (`p3`, `l0`), for the tags that jump to it. */
function first(c: VerseContent, test: (p: Point) => boolean): string | null {
  const p = c.points.findIndex(test);
  if (p >= 0) return `p${p}`;
  const l = c.lessons.findIndex(test);
  return l >= 0 ? `l${l}` : null;
}

/**
 * The tag a reason point carries (knowledge-layer spec K1, D85): «سبب نزول الآية» only where «المحرر في أسباب نزول
 * القرآن» establishes the reason; none where it does not (the heading already asks, «هل نزلت الآية بسبب حادثة
 * معيّنة؟»); the old «ما رُوي في سبب نزولها» while the point has no verdict yet. Not a reason point: none.
 */
export function reasonTag(p: Point): string | null {
  if (p.kind !== 'reason') return null;
  if (!p.reason) return REASON_TAG_LEGACY;
  return p.reason.verdict === 'established' ? REASON_TAG : null;
}

/**
 * «في هذه الآية» (design A): the verse's sections by their headings, each with how many points it holds («تفصيل
 * المعاني (١١ مسألة، ٣ فيها أكثر من قول)»), each jumping to its section, so a tap lands where it says; then the rare
 * tags that tell a verse apart: a reason for revelation (reasonTag), another reading (each jumps to its point). «خلاف» is not a
 * verse tag (it is on most verses): a disagreement says so on its own question. Nor is «من آيات الصفات» (dropped
 * for v1): no reliable per-verse signal, and a tag on most verses tells the reader nothing. The reading time is
 * added by the page (text.ts `minutes`).
 */
export function glance(c: VerseContent): { counts: GlanceItem[]; tags: GlanceItem[] } {
  const counts: GlanceItem[] = [];
  const disputed = c.points.filter((p) => p.views?.length).length;
  const rulings = c.lessons.filter((p) => p.kind === 'ruling').length;
  const some = disputed === 1 ? 'واحد' : disputed === 2 ? 'اثنين' : ar(disputed);
  if (c.points.length)
    counts.push({ text: HEADINGS.points, aside: and(counted(c.points.length, POINTS), disputed > 0 && `في ${some} منها أكثر من قول`), target: 'h-points' });
  if (c.lessons.length)
    counts.push({
      text: HEADINGS.lessons,
      aside: and(counted(c.lessons.length, LESSONS), rulings > 0 && `منها ${counted(rulings, RULINGS)}`),
      target: 'h-lessons',
    });
  if (c.eloquence.length) counts.push({ text: HEADINGS.eloquence, aside: `في ${counted(c.eloquence.length, PLACES)}`, target: 'h-eloquence' });
  const tags: GlanceItem[] = [];
  // the first reason point that carries a tag: an established one, else one with no verdict yet
  for (const text of [REASON_TAG, REASON_TAG_LEGACY]) {
    const reason = first(c, (p) => reasonTag(p) === text);
    if (reason) {
      tags.push({ text, target: reason });
      break;
    }
  }
  const reading = first(c, (p) => p.kind === 'reading');
  if (reading) tags.push({ text: READING_TAG, target: reading });
  return { counts, tags };
}

/** Reading time at 180 words a minute, at least one minute. */
export const minutes = (list: Sentence[]) => Math.max(1, Math.round(list.reduce((n, s) => n + wordCount(s.text), 0) / 180));

export { versePart } from '../quran/part.ts';
