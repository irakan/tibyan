// people-check (people-check.ts): which words in the app's text are a card's person, and which names have no card.
// Fixtures are short, real-shaped sentences from the verse files where the old check went wrong.
import { describe, expect, it } from 'vitest';
import { findPeople, type Card, type Doc } from './people-check.ts';

const card = (id: string, name: string, aliases: string[], kind: Card['kind'] = 'successor'): Card => ({
  id,
  name,
  full: name,
  aliases,
  kind,
  card: '',
  source: '',
});
const CARDS: Card[] = [
  card('hakam', 'الحكم بن عتيبة', ['الحكم']),
  card('hasan', 'الحسن البصري', ['الحسن']),
  card('ali', 'علي بن أبي طالب', ['علي'], 'companion'),
  card('ibn-masud', 'ابن مسعود', ['عبد الله بن مسعود', 'عبد الله'], 'companion'),
  card('ibn-abbas', 'ابن عباس', ['ابن عباس'], 'companion'),
  card('ata', 'عطاء بن أبي رباح', ['عطاء']),
  card('mujahid', 'مجاهد', ['مجاهد']),
  card('qatada', 'قتادة', ['قتادة']),
  card('malik', 'مالك', ['مالك'], 'scholar'),
  card('hakim', 'الحاكم', ['الحاكم'], 'scholar'),
  card('tabari', 'الطبري', ['الطبري'], 'author'),
  card('hajar', 'هاجر', ['هاجر'], 'story'),
  card('ibrahim', 'إبراهيم', ['إبراهيم'], 'quran'),
  card('ubayy', 'أبي بن كعب', ['أبي'], 'companion'),
];
/** one verse file whose sentences are `texts` */
const doc = (where: string, ...texts: string[]): Doc => ({ where, data: { points: [{ q: 'ما معنى الآية؟', sentences: texts.map((text) => ({ text })) }] } });
const run = (...docs: Doc[]) => findPeople(CARDS, docs);
/** the cards the text names, in order */
const named = (...docs: Doc[]) =>
  run(...docs)
    .found.filter((f) => f.field === 'text' && f.card)
    .map((f) => f.card);
const missing = (...docs: Doc[]) => [...run(...docs).missing.keys()];

describe('a bare one-word alias in the text', () => {
  it('is not the card where it is an ordinary word', () => {
    const d = doc(
      '2:106',
      'وهذا الحكم عام في كل مطلقة.',
      'لأن الله وحده له الحكم.',
      'استغفرك وأتوب إليك، تب عليّ إنك أنت التواب الرحيم.',
      'ومَن عبدَ الله بغير ما شرعه فهو على غير هدى.',
      'وهم اليهود الذين كانوا في المدينة حين هاجر إليها النبي ﷺ.',
      'والا فهو سبحانه مالك ذلك اليوم وغيره من الأيام.',
    );
    expect(named(d)).toEqual([]);
    expect(missing(d)).toEqual([]);
  });

  it('is the card after a reporting word, «عن» or «الإمام», and before a verb of saying', () => {
    const d = doc(
      '2:239',
      'قال الحكم: هي ركعة.',
      'وروي ذلك عن علي.',
      'فسّره عطاء بالشرك.',
      'عن عبد الله قال: من أتى كاهنًا فقد كفر.',
      'وهو قول الإمام مالك.',
      'وظن الطبري أن قتادة أراد ذلك.',
    );
    expect(named(d)).toEqual(['hakam', 'ali', 'ata', 'ibn-masud', 'malik', 'tabari', 'qatada']);
  });

  it('is the card in a list of names, across a comma, an honorific or «في رواية», and before an honorific', () => {
    expect(named(doc('2:96', 'وبه قال ابن عباس رضي الله عنهما، ومجاهد في رواية، وقتادة.'))).toEqual(['ibn-abbas', 'mujahid', 'qatada']);
    expect(named(doc('2:255', 'وفسّر الحكم ومجاهد الدنيا.'))).toEqual(['hakam', 'mujahid']);
    expect(named(doc('2:1', 'وصلى علي رضي الله عنه خلفه.'))).toEqual(['ali']);
    expect(named(doc('2:279', 'وفيه أن عليًّا رضي الله عنه باع صاعين.'))).toEqual(['ali']);
    expect(missing(doc('2:279', 'وفيه أن بلالًا رضي الله عنه باع صاعين.'))).toEqual(['بلال']);
  });

  it('after a word that a name or a thing may follow, is the card only if the alias is mostly a name', () => {
    const d = doc(
      '2:175',
      'قال الحسن: هي فريضة.',
      'وذكر الحسن أن الله أذلهم.',
      'فذكر الحكم ثم أمر بالاستغفار.',
      'وهذا الحكم عام.',
      'ونسخ الحكم باقٍ.',
      'وعند مالك: من منعه مرض أُحصر.',
      'وقال مالك: ذلك أحب إليّ.',
      'فدعوا إلى أدائها عند الحاكم.',
      'ورأى الحاكم باجتهاده.',
      'ونهى عن الحكم بغير ما أنزل الله.',
    );
    // «الحسن» and «مالك» stand where names stand in half their uses; «الحكم» and «الحاكم» (the judge) in none
    expect(named(d).toSorted()).toEqual(['hasan', 'hasan', 'malik', 'malik']);
  });

  it('is always the card for the Quran’s figures, a nisba, and a lone kunya word', () => {
    expect(named(doc('2:135', 'واتبعوا ملة إبراهيم حنيفًا.'))).toEqual(['ibrahim']);
    expect(named(doc('2:143', 'وهو اختيار الطبري.'))).toEqual(['tabari']);
    const kunya = doc('2:2', 'وسأل عمر رضي الله عنه أبيًّا عن التقوى، فقال له أبي: أما سلكت طريقًا ذا شوك؟');
    expect(named(kunya)).toContain('ubayy');
    expect(missing(kunya)).not.toContain('ابي اما');
  });

  it('counts as a holder wherever it stands', () => {
    const f = run({ where: '2:239', data: { views: [{ label: 'تكفيه ركعة', holders: ['الحكم', 'الحسن في رواية'] }] } }).found;
    expect(f.map((x) => [x.field, x.card])).toEqual([
      ['holders', 'hakam'],
      ['holders', 'hasan'],
    ]);
  });
});

describe('a name with no card', () => {
  it('is not an ordinary word after a reporting word, «عن» or a name', () => {
    const d = doc(
      '2:283',
      'وسأل ابن عباس عن الرؤيا فقال: هي من النبوة.',
      'وفي حديث الرؤيا أن النبي ﷺ قصّها على أصحابه.',
      'وسأل ابن عباس عن الصلاة في السفر.',
      'وفي حديث الإفك نزلت الآيات.',
      'وفسّرها بالتأجيل جماعة.',
      'وذكر غير واحد أنه مات ابن أربعين سنة.',
      'لأنه جاء شابًّا وولده شيوخ.',
      'وهو قول مروي عن الشافعي.',
      'وذكر الطبري أن ابن عباس قال بنحو قوله.',
    );
    expect(missing(d)).toEqual([]);
  });

  it('is still found: a kunya or «ابن» name, «عن» a nisba in a chain, one word after «قال»', () => {
    const d = doc('2:1', 'وقال ابن أبي حاتم: هذا إسناد جيد.', 'وروي عن الزهري مثله.', 'وقال الفراء: هي حروف.');
    expect(missing(d)).toEqual(['ابن ابي حاتم', 'الزهري', 'الفراء']);
  });
});
