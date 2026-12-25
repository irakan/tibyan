// The gate's warnings in verse.ts: views named by their number, a summary that counts the views, a view opening
// «وفي رواية أخرى», and al-Samarra'i's reasoning with no speaker. Fixtures are real-shaped sentences from the verses.
import { describe, expect, it } from 'vitest';
import { countedSummary, countedView, namesSpeaker, otherReportOpening, unnamedSamarrai } from './verse.ts';

const cite = (seg: string) => ({ seg, quote: 'x y z' });
const sam = (text: string, extra: string[] = []) => ({ text, cites: [cite('samarrai-nahw:2:178'), ...extra.map(cite)] });

describe('unnamedSamarrai', () => {
  it('warns on a sentence that stands on his cites alone and does not name him', () => {
    expect(unnamedSamarrai(sam('أما الآية الأخرى فهي في الشدة على الكافرين، فناسبتها كلمة أشد.'))).toBe(true);
    expect(unnamedSamarrai({ text: 'لأن «ال» تدل على أن الحمد كله لله.', cites: [cite('samarrai-tabir:1:2'), cite('samarrai-nahw:1:2')] })).toBe(true);
    expect(unnamedSamarrai(sam('فقال: إن ذلك أبلغ.'))).toBe(true); // «قال» does not name him
    expect(unnamedSamarrai(sam('ذكر أن الكلام هنا عن العبادة.'))).toBe(true); // «ذكر» without «و»
  });
  it('passes when another book backs the sentence: the claim stands on it', () => {
    for (const other of ['tabari:2:217', 'ibn-kathir:2:217', 'saadi:2:217', 'ibn-uthaymin:2:217'])
      expect(unnamedSamarrai(sam('أما الآية الأخرى فهي في الشدة.', [other])), other).toBe(false);
  });
  it('passes a sentence that names him or opens with «وذكر», «وعنده», «ويرى», and one with no cites', () => {
    for (const t of [
      'وعنده أن آية النحل جاءت بعد ذكر قرية.',
      'ويرى أن الضم يدل على الثبات.',
      'يرى السامرائي أن الطهارة هنا من الحيض.',
      'وذكر أن الكلام هنا عن العبادة.',
      'وهذا عند السامرائي أبلغ.',
    ]) {
      expect(namesSpeaker(t), t).toBe(true);
      expect(unnamedSamarrai(sam(t)), t).toBe(false);
    }
    expect(unnamedSamarrai({ text: 'أما الآية الأخرى فهي في الشدة.', cites: [] })).toBe(false);
  });
});

describe('countedView', () => {
  it('warns on a view named by its number or as "the other one"', () => {
    for (const [t, hit] of [
      ['ورجّح الطبري القول الآخر.', 'القول الاخر'],
      ['وذكر ابن عثيمين قولًا آخر، وهو الطهر.', 'قولا اخر'],
      ['وذكر احتمالًا آخر.', 'احتمالا اخر'],
      ['ورجّح الطبري الأول.', 'ورجح الطبري الاول'],
      ['ورجّح ابن عثيمين ما في الثاني من البيان.', 'في الثاني'],
      ['وهو أحد القولين عن مجاهد.', 'احد القولين'],
      ['وفي الرواية الأخرى عن ابن عباس: هي الكرمة.', 'وفي الروايه الاخري'],
      ['في معناه قولان، وردّ الطبري الثاني منهما.', 'ورد الطبري الثاني'],
      ['وعلى الثاني يكون المعنى: أعطوهم.', 'وعلي الثاني'],
      ['ورجّح القولين الأولين.', 'القولين الاولين'],
      ['وهو على أحد الوجهين في الآية.', 'علي احد الوجهين'],
      ['ولم يردّ الطبري الأقوال الأخرى.', 'الاقوال الاخري'],
      ['ما معنى ⟦2:208:6⟧ في القراءة الأخرى؟', 'في القراءه الاخري'],
    ])
      expect(countedView(t!), t).toBe(hit);
  });
  it('passes plain counts, stated lists, named items, quotes and other «الأول»', () => {
    for (const t of [
      'وللعلماء فيها قولان.',
      'وفيها أقوال.',
      'ذكر الطبري في فهم ذلك وجهين.',
      'وقال: «وفي الآية قول آخر».',
      'والإيمان باليوم الآخر.',
      'ثم ذكر الثاني من الأمرين بعده.',
      'ذكر ابن عثيمين في أصل اسمه قولين: من «شطن» إذا بعُد، ومن «شاط» إذا تغيّظ وغضب، وقرّب الأول.',
      'والقول الثاني: أن المراد الحيض.',
      'فيكون المعنى كما في القراءة الأخرى: «فأزالهما».',
      'هل في ⟦2:148:4⟧ قراءة أخرى؟',
      'وهو قول مجاهد في رواية عنه، وفي رواية أخرى عنه جمع بين الإسلام والفطرة.',
      'وخروج الناس من منى يسمى النفر: فالتعجل هو النفر الأول، والتأخر هو النفر الثاني.',
      'ورد في الحديث الأول.',
    ])
      expect(countedView(t), t).toBeNull();
  });
});

describe('otherReportOpening', () => {
  it('warns on a first sentence opening «وفي رواية أخرى», not on one mid-sentence or on a reading', () => {
    expect(otherReportOpening('وفي رواية أخرى عن مجاهد أنه قال: «ولكن أمر كل قوم أن يصلوا إلى الكعبة».')).toBe('وفي روايه اخري');
    expect(otherReportOpening('وهو قول مجاهد، وفي رواية أخرى عنه غير ذلك.')).toBeNull();
    expect(otherReportOpening('وفي قراءة أخرى: «يعملون».')).toBeNull();
  });
});

describe('countedSummary', () => {
  it('warns on a summary that counts the views without naming them (2:29, 2:15, 2:255)', () => {
    for (const [t, hit] of [
      ['ثم ذكر أنه ⟦2:29:10-12⟧ فخلقهن سبع سماوات، وللعلماء في معنى استوائه إليها أكثر من قول.', 'اكثر من قول'],
      ['وللعلماء أكثر من قول في صور استهزائه بهم، وفي معنى ⟦2:15:4⟧.', 'اكثر من قول'],
      ['و⟦2:255:41-44⟧، ولا يثقل عليه حفظهما، ولا يعلم كيفيته إلا الله، وللعلماء فيه أقوال أخرى.', 'اقوال'],
      ['واختلف المفسرون في المراد بها.', 'واختلف المفسرون'],
      ['وفي ⟦2:100:7-10⟧ وجهان ذكرهما الطبري.', 'وجهان'],
    ])
      expect(countedSummary(t!), t).toBe(hit);
  });
  it('passes a summary that names the views (2:30, 2:190, 2:62, 2:217)', () => {
    for (const t of [
      'فأجابهم الله: ⟦2:30:24-28⟧، وللعلماء فيما يعلمه قولان: ما في خلقهم من مصلحة تزيد على ما ذكروه من الشر، أو ما أخفاه إبليس في نفسه من الكبر.',
      'وللعلماء أكثر من قول في بقاء حكم الآية: هل هو باقٍ، أم رُفع بآيات سورة التوبة؟',
      'وللعلماء في المقصود بـ⟦2:62:8-9⟧ من هذه الطوائف أكثر من قول: أهم من آمن منهم قبل بعثة محمد ﷺ، أم إيمانهم المذكور تصديقهم بمحمد ﷺ.',
      'وللعلماء قولان: هل بقي تحريم القتال في الشهر الحرام، أم رُفع؟',
      'وفيه قولان، ورجّح الطبري أنها الحيض.',
      'وفي ⟦2:100:7-10⟧ وجهان ذكرهما الطبري: أن الناقضين أكثرهم، أو أن أكثرهم لا يصدّقون.',
      'والله يسمع جميع الأقوال، ويعلم جميع الأحوال والنيات.',
      'وقال الطبري: «وفيه قولان».',
    ])
      expect(countedSummary(t), t).toBeNull();
  });
});
