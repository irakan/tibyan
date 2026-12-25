// Aligning Ibn Kathir's full text with the OCR of al-Yasir's abridgement: what the abridgement kept at the
// end of a passage, where its OCR garbles the Quran script.
import { describe, expect, it } from 'vitest';
import { alignKept, inOrderMatches, keptSpans, tokenize, trigramIndex } from './align.ts';

describe('inOrderMatches', () => {
  it('counts the words of one list found in order in the other, fuzzily', () => {
    expect(inOrderMatches(['ولا', 'نكتم', 'شهادة', 'الله'], ['اولا', 'تكثر', 'شهاده', 'لله'], 0.6)).toBe(3);
    expect(inOrderMatches(['شهادة', 'الله'], ['الله', 'شهادة'], 0.6)).toBe(1);
    expect(inOrderMatches(['ولا', 'نكتم'], [], 0.6)).toBe(0);
  });
});

// Ibn Kathir on 2:283, shortened: al-Yasir keeps «…وهذه كقوله تعالى: ﴿ولا نكتم…﴾ [المائدة: ١٠٦]» and drops
// the second verse; its OCR (p. 304) reads the first in a few garbled words.
const FULL =
  'وقوله: ﴿ولا تكتموا الشهادة﴾ أي: لا تخفوها وتغلوها ولا تظهروها. قال ابن عباس وغيره: شهادة الزور من أكبر الكبائر، وكتمانها كذلك. ' +
  'ولهذا قال: ﴿ومن يكتمها فإنه آثم قلبه﴾ قال السدي: يعني: فاجر قلبه، وهذه كقوله تعالى: ' +
  '﴿ولا نكتم شهادة الله إنا إذا لمن الآثمين﴾ [المائدة: ١٠٦]، وقال تعالى: ' +
  '﴿يا أيها الذين آمنوا كونوا قوامين بالقسط شهداء لله ولو على أنفسكم أو الوالدين والأقربين﴾ [النساء: ١٣٥]، ' +
  'وهكذا قال هاهنا: ﴿ولا تكتموا الشهادة ومن يكتمها فإنه آثم قلبه والله بما تعملون عليم﴾.';
const OCR =
  'وقوله ولا تكتموا الشهاده اي لا تخفوها وتغلوها ولا تظهروها قال ابن عباس وغيره شهادة الزور من اكبر الكبائر وكتمانها كذلك ' +
  'ولهذا قال ومن يحتنها فته عانم قال السدي يعني فاجر قلبه وهذا كقوله تعالي اولا تكثر كبدة له ان ذا لن الاثيين المائده ١٠٦ ' +
  'لله ما في السموات وما في الارض وان تبدوا ما في انفسكم او تخفوه يحاسبكم به الله فيغفر لمن يشاء ويعذب من يشاء';

/** The passages alignKept keeps of `full` against `ocrText`, joined by « … ». */
function keptOf(full: string, ocrText: string): string {
  const words = tokenize(full);
  const ocr = ocrText.split(' ');
  const r = alignKept(
    words.map((w) => w.norm),
    ocr,
    trigramIndex(ocr),
    [0, ocr.length],
    Uint8Array.from(words, (w) => (w.styled ? 1 : 0)),
  );
  return keptSpans(words, r.kept)
    .map((s) => full.slice(s.from, s.to))
    .join(' … ');
}

describe('alignKept', () => {
  it('keeps a closing quote the OCR holds in garbled words, with its reference, and drops the verse after it', () => {
    const kept = keptOf(FULL, OCR);
    expect(kept).toMatch(/وهذه كقوله تعالى: ﴿ولا نكتم شهادة الله إنا إذا لمن الآثمين﴾ \[المائدة: ١٠٦\]/);
    expect(kept).not.toContain('قوامين');
  });
  it('ends a passage before a word the OCR lacks when only function words match after it', () => {
    // 2:80's end: al-Yasir has «ورواه الإمام أحمد والبخاري.», then its next verse heading, garbled, with a «من»
    const full = 'فقالوا: أردنا إن كنت كاذبا أن نستريح منك، وإن كنت نبيا لم يضرك. ورواه أحمد، والبخاري، والنسائي، من حديث الليث بن سعد بنحوه.';
    const ocr = 'فقالوا اردنا ان كنت كاذبا ان نستريح منك وان كنت نبيا لم يضرك ورواه الامام احمد 4817 والبخاري 441 نب من كب متكه وحك بوء';
    const kept = keptOf(full, ocr);
    expect(kept).toContain('ورواه أحمد، والبخاري');
    expect(kept).not.toContain('والنسائي');
  });
});
