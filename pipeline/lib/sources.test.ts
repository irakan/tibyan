// Completing a Quranpedia record of Ibn 'Uthaymin cut short, from the print it was digitised from (Shamela 544):
// the print as one running text, its typesetting turned into Quranpedia's, and the join.
import { describe, expect, it } from 'vitest';
import { completeFromPrint, printText, quranpediaStyle, withoutCorrectorNotes, type PrintPage } from './sources.ts';

const page = (n: number, text: string): PrintPage => ({ page: n, text });

// two records of a print, the first running across a page turn (the wording is shortened from Shamela 544)
const PAGES = [
  page(
    401,
    [
      'القرآن',
      '(يا أيها الذين آمنوا إذا تداينتم بدين إلى أجل مسمى فاكتبوه) (البقرة: ٢٨٢)',
      'التفسير:',
      'قوله تعالى: {يا أيها الذين آمنوا} تصدير الحكم بالنداء يدل على العناية به (١)، وتوجيه النداء إلى المؤمنين يدل على أن التزامه من مقتضى الإيمان.',
      'قوله تعالى: {ولا يضار كاتب ولا شهيد} يحتمل أن تكون مبنية للفاعل، أو للمفعول؛ ويختلف إعراب {كاتب}، و{شهيد} بحسب بناء',
    ].join('\n'),
  ),
  page(
    402,
    [
      'الفعل؛ فإن كانت مبنية للفاعل فـ {كاتب} فاعل؛ وإن كانت للمفعول فنائب فاعل.',
      'قوله تعالى: {واتقوا الله} أي اتخذوا وقاية من عذاب الله؛ وذلك بفعل أوامره، واجتناب نواهيه.',
      'القرآن',
      '(وإن كنتم على سفر ولم تجدوا كاتبا فرهان مقبوضة) (البقرة: ٢٨٣)',
      'التفسير:',
      'قوله تعالى: {وإن كنتم على سفر} أي مسافرين، ولم تجدوا كاتبا يكتب لكم الدين، فالوثيقة رهان مقبوضة.',
    ].join('\n'),
  ),
];

// the same records as Quranpedia gives them: its typesetting, and the first one cut inside a word
const RECORD_282 = [
  '(يا أيها الذين آمنوا إذا تداينتم بدين إلى أجل مسمى فاكتبوه) (البقرة: ٢٨٢)',
  'التفسير :',
  'قوله تعالى :﴿يا أيها الذين آمنوا﴾ تصدير الحكم بالنداء يدل على العناية به (٢)، وتوجيه النداء إلى المؤمنين يدل على أن التزامه من مقتضى الإيمان.',
  'قوله تعالى :﴿ولا يضار كاتب ولا شهيد﴾ يحتمل أن تكون مبنية للفاعل، أو للمفعول ؛ ويختلف إعراب ﴿كاتب﴾، و ﴿شه',
].join('\n');
const RECORD_283 = [
  '(وإن كنتم على سفر ولم تجدوا كاتبا فرهان مقبوضة) (البقرة: ٢٨٣)',
  'التفسير :',
  'قوله تعالى :﴿وإن كنتم على سفر﴾ أي مسافرين، ولم تجدوا كاتبا يكتب لكم الدين، فالوثيقة رهان مقبوضة.',
].join('\n');

describe('printText', () => {
  it('runs a paragraph on across the page turn, and breaks where a page ends a sentence or the next opens a paragraph', () => {
    const { text } = printText([page(1, 'ويختلف إعراب الفعل بحسب'), page(2, 'بنائه.'), page(3, 'القرآن\n(آية)'), page(4, 'تنبيه: كذا')]);
    expect(text).toBe('ويختلف إعراب الفعل بحسب بنائه.\nالقرآن\n(آية)\nتنبيه: كذا');
  });
  it('drops the note markers, which two printings number differently', () => {
    expect(printText([page(1, 'يدل على العناية به (١)، وتوجيه النداء')]).text).toBe('يدل على العناية به، وتوجيه النداء');
  });
});

describe('quranpediaStyle', () => {
  it('sets the print in Quranpedia’s typesetting', () => {
    expect(quranpediaStyle('قوله تعالى: {واتقوا الله} أي اتخذوا وقاية؛ وذلك بفعل أوامره')).toBe('قوله تعالى :﴿واتقوا الله﴾ أي اتخذوا وقاية ؛ وذلك بفعل أوامره');
    expect(quranpediaStyle('الفوائد:\nو «الفسق» في اللغة الخروج؟')).toBe('الفوائد :\nو «الفسق » في اللغة الخروج ؟');
  });
  it('keeps the colon of a reference', () => {
    expect(quranpediaStyle('{لعلكم تتقون} [البقرة: ٢١]')).toBe('﴿لعلكم تتقون﴾ [البقرة: ٢١]');
  });
});

describe('completeFromPrint', () => {
  const print = printText(PAGES);

  it('completes a record cut inside a word, up to the next verse heading, in the record’s typesetting', () => {
    const r = completeFromPrint(RECORD_282, RECORD_283, print);
    expect(r?.text).toBe(
      RECORD_282.slice(0, RECORD_282.lastIndexOf('﴿شه')).trimEnd() +
        '﴿شهيد﴾ بحسب بناء الفعل ؛ فإن كانت مبنية للفاعل فـ ﴿كاتب﴾ فاعل ؛ وإن كانت للمفعول فنائب فاعل.\n' +
        'قوله تعالى :﴿واتقوا الله﴾ أي اتخذوا وقاية من عذاب الله ؛ وذلك بفعل أوامره، واجتناب نواهيه.',
    );
    expect(r?.text).not.toContain('سفر');
  });

  it('stops at the next record’s first line when the print has no heading between them', () => {
    const flat = printText(PAGES.map((p) => page(p.page, p.text.replace('\nالقرآن\n', '\n'))));
    const r = completeFromPrint(RECORD_282, RECORD_283, flat);
    expect(r?.text).toMatch(/واجتناب نواهيه\.$/);
  });

  it('adds nothing to a record that is whole, and reports where it starts', () => {
    const whole = RECORD_283;
    const r = completeFromPrint(whole, null, print);
    expect(r?.text).toBeNull();
    expect(r?.start).toBeGreaterThan(0);
  });

  it('gives up when the record’s end is not in the print', () => {
    expect(completeFromPrint(RECORD_282.replace('ويختلف إعراب', 'ويتغير حكم'), RECORD_283, print)).toBeNull();
  });

  it('stops at the end of a volume', () => {
    const volume = printText([PAGES[0]!, page(402, PAGES[1]!.text.replace('\nالقرآن\n', '\n* * *\nانتهى المجلد الأول من التفسير\nالقرآن\n'))]);
    const r = completeFromPrint(RECORD_282, null, volume);
    expect(r?.text).toMatch(/واجتناب نواهيه\.$/);
  });

  it('adds nothing when the next record starts inside this one: that record holds the rest', () => {
    // as Quranpedia's 2:201 record starts with the paragraph 2:200's record breaks off in
    const next = 'قوله تعالى :﴿ولا يضار كاتب ولا شهيد﴾ يحتمل أن تكون مبنية للفاعل، أو للمفعول ؛ ويختلف إعراب ﴿كاتب﴾، و ﴿شهيد﴾ بحسب بناء الفعل';
    expect(completeFromPrint(RECORD_282, next, print)?.text).toBeNull();
  });

  it('takes the place of a closing sentence whose preceding words agree, when the sentence recurs', () => {
    // 2:214: its last فائدة repeats the opening of its first
    const twice = printText([
      page(
        1,
        [
          'القرآن',
          '(أم حسبتم أن تدخلوا الجنة) (البقرة: ٢١٤)',
          'الفوائد:',
          '١ - من فوائد الآية: أنه لا وصول إلى الكمال إلا بعد تجرع كأس الصبر على الأذى في الله والثبات عليه؛ وهكذا جاء في السنة تثبيتا للمؤمنين.',
          '٢ - ومنها: إثبات الجنة، وأنها لا تنال إلا بالصبر على ما يناله المؤمن من الأذى في الله عز وجل.',
          '٣ - ومنها: أنه لا وصول إلى الكمال إلا بعد تجرع كأس الصبر على الأذى في الله والثبات عليه.',
          'القرآن',
          '(يسألونك ماذا ينفقون) (البقرة: ٢١٥)',
        ].join('\n'),
      ),
    ]);
    const record = [
      'الفوائد :',
      '١ - من فوائد الآية : أنه لا وصول إلى الكمال إلا بعد تجرع كأس الصبر على الأذى في الله والثبات عليه ؛ وهكذا جاء في السنة تثبيتا للمؤمنين.',
      '٢ - ومنها : إثبات الجنة، وأنها لا تنال إلا بالصبر على ما يناله المؤمن من الأذى في الله عز وجل.',
      '٣ - ومنها : أنه لا وصول إلى الكمال إلا بعد تجرع كأس الصبر على الأذى في الله والثبات عليه.',
    ].join('\n');
    expect(completeFromPrint(record, null, twice)?.text).toBeNull();
  });
});

describe("withoutCorrectorNotes (al-Muharrar, the digital copy's corrector)", () => {
  it('drops each note line and the markers that point to it, and nothing else', () => {
    const text = [
      'وقال بعضهم: بل ليتألف العرب لأنها مفخرتهم (١).',
      'رأيت رسول الله واقفاً على الحزورة فقال:',
      '(١) في غاية البعد البعيد. اهـ (مصحح النسخة الإلكترونية).',
      '(والله إنك لخير أرض الله).',
      '',
      'قال (٢) المؤلف: ومنها (١) في الباب.',
    ].join('\n');
    expect(withoutCorrectorNotes(text)).toBe(
      [
        'وقال بعضهم: بل ليتألف العرب لأنها مفخرتهم.',
        'رأيت رسول الله واقفاً على الحزورة فقال:',
        '(والله إنك لخير أرض الله).',
        '',
        'قال (٢) المؤلف: ومنها في الباب.',
      ].join('\n'),
    );
    expect(withoutCorrectorNotes('نص.\n(١) نعم لو كان.\n(١) هذه الصفحة وضعت سهوًا. اهـ (مصحح النسخة الإلكترونية).')).toBe('نص.\nنعم لو كان.');
    expect(withoutCorrectorNotes('نص (١).\n(١) حاشية المؤلف.')).toBe('نص (١).\n(١) حاشية المؤلف.');
  });
});
