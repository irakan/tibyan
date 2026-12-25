// Isra'iliyyat on the page (knowledge-layer spec K6): which marked sentence is itself the verdict on such reports.
// The verdict phrases are the gate's (pipeline/check/rules.ts ISR_VERDICT, ISR_TALK), on loose-normalised text:
// «لا يُصدَّق ولا يُكذَّب», «لا يُعرف صدقها», «أبهمه الله», «لا طائل», «الإسرائيليات». Such a sentence carries no tag:
// it says what the tag would.
import { normaliseLoose } from '../text/normalise.ts';

const VERDICT = /لا [يتن]صدق ولا [يتن]كذب|لا يعرف صدق|ابهمه الله|لا طايل|الاسراييليات/;

/** Whether a sentence is itself the verdict on a report from the books of the Jews and Christians. */
export const isrVerdict = (text: string): boolean => VERDICT.test(normaliseLoose(text));
