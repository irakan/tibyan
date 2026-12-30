// Builds the test fixtures in tests/fixtures/content/verses/ (TEST DATA, not real explanations).
// The sentences below are written for testing only and every file is marked `writer: "fixture"`, which the app
// shows as «بيانات اختبار». The citations are real: each quote is copied by code from the real source texts in
// content/sources (from the start of one anchor to the end of another), so the exact-quote rule holds and no
// scholar is quoted with words he did not write. Quran words appear only as tokens (⟦s:a:w⟧), never as text.
// It also writes, for the knowledge layer's tests, a few real verses with who/what lines added (their own points'
// cites, marked `writer: "fixture"`, so the page says they are test data), until the real lines are written.
// Usage: node tests/fixtures/build.ts
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import * as v from 'valibot';
import { VerseContent, type HardWord, type Point, type Sentence, type Segment, type VerseSources, type WhoLine } from '../../src/lib/content/schema.ts';
import { normaliseStrict } from '../../src/lib/text/normalise.ts';

const root = path.resolve(import.meta.dirname, '..', '..');
const read = <T>(rel: string) => JSON.parse(readFileSync(path.join(root, rel), 'utf8')) as T;
const segText = new Map<string, string>();
const segRaw = new Map<string, Segment>();
for (const [s, a] of [
  [1, 1],
  [1, 2],
  [1, 3],
  [1, 4],
  [1, 5],
  [1, 6],
  [1, 7],
  [2, 67],
  [2, 255],
] as const) {
  for (const seg of read<VerseSources>(`content/sources/${s}/${a}.json`).segments) {
    segText.set(seg.id, normaliseStrict(seg.text));
    segRaw.set(seg.id, seg);
  }
}

// Anchors are matched without diacritics (so they need not reproduce the edition's exact harakat); the quote
// itself is then sliced from the source text with all its marks.
const MARKS = /[\u064b-\u065f\u0670]/;
function bare(text: string): { text: string; map: number[] } {
  let out = '';
  const map: number[] = [];
  for (let i = 0; i < text.length; i++) {
    if (MARKS.test(text[i]!)) continue;
    out += text[i];
    map.push(i);
  }
  return { text: out, map };
}

/** A citation: the source text from the start of `from` to the end of `to` (or of `from` itself). */
function cite(seg: string, from: string, to?: string) {
  const text = segText.get(seg);
  if (!text) throw new Error(`no segment ${seg}`);
  const b = bare(text);
  const f = bare(normaliseStrict(from)).text;
  const at = b.text.indexOf(f);
  if (at < 0) throw new Error(`${seg}: anchor not found: ${from}`);
  let last = at + f.length - 1;
  if (to) {
    const t = bare(normaliseStrict(to)).text;
    const e = b.text.indexOf(t, at);
    if (e < 0) throw new Error(`${seg}: end anchor not found: ${to}`);
    last = e + t.length - 1;
  }
  let end = b.map[last]! + 1;
  while (end < text.length && MARKS.test(text[end]!)) end++;
  return { seg, quote: text.slice(b.map[at]!, end) };
}

/**
 * Around al-Yasir's takhrij that holds `inside` (D83): a citation of the committee's words in it, and one of Ibn
 * Kathir's words that reads across it (a few words before it and after it, the takhrij and the space before it left
 * out, as a quote typed from his full text reads; takhrij-text.ts). The words are cut from the text by position,
 * so no harakat are typed by hand.
 */
function aroundTakhrij(seg: string, inside: string) {
  const s = segRaw.get(seg)!;
  const t = s.takhrij?.find((x) => s.text.slice(x.start, x.end).includes(inside));
  if (!t) throw new Error(`${seg}: no takhrij holding ${inside}`);
  const from = s.text.lastIndexOf(' ', t.start - 12) + 1;
  const to = s.text.indexOf(' ', t.end + 25);
  const at = s.text.indexOf(inside, t.start);
  return {
    across: { seg, quote: s.text.slice(from, t.start - 1) + s.text.slice(t.end, to) },
    inside: { seg, quote: s.text.slice(at, at + inside.length) },
  };
}

const S = (text: string, cites: { seg: string; quote: string }[], words?: [number, number]): Sentence => (words ? { text, cites, words } : { text, cites });
const P = (q: string, kind: Point['kind'], sentences: Sentence[], views?: Point['views']): Point =>
  views ? { q, kind, sentences, views } : { q, kind, sentences };

const meta = {
  generatedAt: '2026-12-23T00:00:00Z',
  writer: 'fixture',
  checker: 'fixture',
  attempts: 0,
  checks: { schema: { pass: true }, exactQuote: { pass: true }, backing: { pass: true }, completeness: { pass: true } },
};
const hard = (s: number, a: number) => read<Record<string, HardWord[]>>(`content/hardwords/${s}.json`)[`${s}:${a}`] ?? [];

function verse(s: number, a: number, c: Partial<Omit<VerseContent, 'key' | 'meta'>>): VerseContent {
  return v.parse(VerseContent, {
    key: `${s}:${a}`,
    status: 'ready',
    summary: [],
    points: [],
    lessons: [],
    eloquence: [],
    connections: { verses: [] },
    terms: [],
    hardWords: hard(s, a),
    ...c,
    meta,
  });
}

const fixtures: VerseContent[] = [
  verse(1, 1, {
    summary: [
      S(
        'يبدأ القارئ قراءته مستعينًا بـ⟦1:1:2⟧، وهو اسم المعبود بحقّ وحده، لا يُسمّى به غيره.',
        [cite('muyassar:1:1', 'أبتدئ قراءة القرآن باسم الله مستعينًا به'), cite('muyassar:1:1', 'علم على الرب', 'ولا يسمى به غيره سبحانه')],
        [1, 2],
      ),
      S(
        '⟦1:1:3⟧ و⟦1:1:4⟧ اسمان يدلّان على رحمته الواسعة التي وسعت كل شيء، وللمؤمنين منها الرحمة الكاملة.',
        [
          cite('saadi:1:1', 'اسمان دالان على أنه تعالى ذو الرحمة الواسعة', 'وسعت كل شيء'),
          cite('muyassar:1:1', 'ذي الرحمة العامة الذي وسعت رحمته جميع الخلق'),
          // a citation of another verse's text: al-Tabari explains these two names at 1:3
          cite('tabari:1:3', 'قد مضى البيان عن تأويل قوله'),
        ],
        [3, 4],
      ),
    ],
    points: [
      P('لماذا يبدأ القارئ بـ⟦1:1:1-2⟧؟', 'meaning', [
        S(
          'لأن «الاسم» هنا يعمّ أسماء الله الحسنى كلها، فهو يبدأ بكل اسم لله.',
          [cite('saadi:1:1', 'أبتدئ بكل اسم لله تعالى', 'فيعم جميع الأسماء الحسنى')],
          [1, 1],
        ),
      ]),
      P('ما الذي يُثبته الاسمان من صفات الله؟', 'meaning', [
        S(
          'يُثبتان لله ⟦t:rahma⟧صفة الرحمة⟦/t⟧ كما يليق بجلاله، والنعم كلها أثر من آثارها.',
          [cite('muyassar:1:1', 'يتضمنان إثبات صفة الرحمة لله تعالى', 'كما يليق بجلاله'), cite('saadi:1:1', 'فالنعم كلها أثر من آثار رحمته')],
          [3, 4],
        ),
      ]),
    ],
    lessons: [
      P('ما الذي يُؤخذ من الآية؟', 'lesson', [
        S('أن يبدأ المسلم قراءة القرآن مستعينًا بالله.', [cite('muyassar:1:1', 'أبتدئ قراءة القرآن باسم الله مستعينًا به')]),
      ]),
    ],
    connections: { verses: [{ key: '1:3' }] },
    terms: [
      {
        id: 'rahma',
        label: 'صفة الرحمة',
        definition: [
          S('صفة ثابتة لله على ما يليق بجلاله، ومن آثارها النعم كلها.', [
            cite('saadi:1:1', 'فيؤمنون مثلًا بأنه رحمن رحيم ذو الرحمة التي اتصف بها', 'فالنعم كلها أثر من آثار رحمته'),
          ]),
        ],
      },
    ],
  }),
  verse(1, 2, {
    summary: [
      S(
        'الحمد هو الثناء على الله بصفات الكمال وبنعمه الظاهرة والباطنة.',
        [cite('muyassar:1:2', 'الثناء على الله بصفاته التي كلُّها أوصاف كمال', 'الدينية والدنيوية'), cite('saadi:1:2', 'هو: الثناء على الله بصفات الكمال')],
        [1, 2],
      ),
      S(
        'و⟦1:2:3⟧ هو المربّي لجميع خلقه بنعمه، ولأوليائه بالإيمان والعمل الصالح.',
        [cite('muyassar:1:2', 'المربي لجميع خلقه بنعمه', 'بالإيمان والعمل الصالح')],
        [3, 4],
      ),
    ],
    points: [
      P('ما أنواع تربية الله لخلقه؟', 'meaning', [
        S(
          'نوعان: تربية عامة بالخلق والرزق والهداية لمصالحهم، وتربية خاصة لأوليائه بالإيمان والتوفيق.',
          [cite('saadi:1:2', 'وتربيته تعالى لخلقه نوعان', 'ويوفقهم له')],
          [3, 4],
        ),
      ]),
    ],
  }),
  verse(1, 3, {
    summary: [S('⟦1:3:1⟧ ذو الرحمة العامة لجميع الخلق، و⟦1:3:2⟧ بالمؤمنين.', [cite('muyassar:1:3', 'ذي الرحمة العامة الذي وسعت رحمته جميع الخلق')], [1, 2])],
  }),
  verse(1, 4, {
    summary: [
      S(
        'الله وحده مالك يوم القيامة، وهو يوم الجزاء على الأعمال.',
        [cite('muyassar:1:4', 'وهو سبحانه وحده مالك يوم القيامة', 'وهو يوم الجزاء على الأعمال.')],
        [1, 3],
      ),
      S(
        'وخصّ ذلك اليوم بالذكر لأن كمال ملكه وعدله يظهر فيه تمام الظهور، وهو مالك سائر الأيام.',
        [cite('saadi:1:4', 'لأن في ذلك اليوم يظهر للخلق تمام الظهور', 'وعدله وحكمته'), cite('saadi:1:4', 'وإلا فهو المالك ليوم الدين وغيره من الأيام')],
        [2, 3],
      ),
    ],
    points: [
      P('ما القراءة الأخرى في ⟦1:4:1⟧؟', 'reading', [
        S('قرأها بعض القرّاء بمعنى «المُلك»، وهي القراءة التي صحّحها الطبري.', [cite('tabari:1:4', 'وأصحُّ القراءتين في التلاوة عندي', 'بمعنى "المُلك"')], [1, 1]),
      ]),
    ],
    lessons: [
      P('ما الذي يُؤخذ من الآية؟', 'lesson', [
        S('في قراءتها في كل ركعة تذكير بالآخرة وحثّ على العمل الصالح.', [
          cite('muyassar:1:4', 'وفي قراءة المسلم لهذه الآية في كل ركعة', 'الاستعداد بالعمل الصالح'),
        ]),
      ]),
    ],
  }),
  verse(1, 5, {
    summary: [
      S(
        'نخصّك وحدك بالعبادة، ونستعين بك وحدك في جميع أمورنا.',
        [cite('muyassar:1:5', 'إنا نخصك وحدك بالعبادة', 'في جميع أمورنا'), cite('saadi:1:5', 'نخصك وحدك بالعبادة والاستعانة')],
        [1, 4],
      ),
    ],
    points: [
      P('لماذا قُدّمت ⟦1:5:1⟧ على الفعل؟', 'eloquence', [
        S('لأن تقديم المعمول يفيد الحصر: نعبدك ولا نعبد غيرك.', [cite('saadi:1:5', 'لأن تقديم المعمول يفيد الحصر', 'ولا نعبد غيرك')], [1, 2]),
      ]),
    ],
  }),
  verse(1, 6, {
    summary: [
      S(
        'دُلّنا وأرشدنا ووفّقنا إلى الطريق الواضح الموصل إلى الله وإلى جنته.',
        [cite('muyassar:1:6', 'دُلَّنا، وأرشدنا، ووفقنا إلى الطريق المستقيم'), cite('saadi:1:6', 'وهو الطريق الواضح الموصل إلى الله وإلى جنته')],
        [1, 3],
      ),
    ],
  }),
  verse(1, 7, {
    points: [
      P('مَن ⟦1:7:6-7⟧، ومَن ⟦1:7:9⟧؟', 'meaning', [
        S('المغضوب عليهم هم اليهود الذين عرفوا الحق ولم يعملوا به.', [cite('muyassar:1:7', 'الذين عرفوا الحق ولم يعملوا به، وهم اليهود')], [6, 7]),
        S('والضالون هم النصارى الذين لم يهتدوا عن جهل منهم.', [cite('muyassar:1:7', 'وهم الذين لم يهتدوا عن جهل منهم', 'وهم النصارى')], [9, 9]),
      ]),
    ],
    who: [
      {
        kind: 'meant',
        point: 'p0',
        words: [6, 9],
        line: S('المقصود بـ⟦1:7:6-7⟧: اليهود، وبـ⟦1:7:9⟧: النصارى.', [
          cite('muyassar:1:7', 'الذين عرفوا الحق ولم يعملوا به، وهم اليهود'),
          cite('muyassar:1:7', 'وهم الذين لم يهتدوا عن جهل منهم', 'وهم النصارى'),
        ]),
      },
    ],
    summary: [
      S('طريق الذين أنعم الله عليهم من النبيين والصدّيقين والشهداء والصالحين.', [cite('muyassar:1:7', 'طريق الذين أنعمت عليهم', 'والصالحين')], [1, 4]),
      S(
        'لا طريق الذين عرفوا الحق وتركوه، ولا الذين تركوه عن جهل وضلال.',
        [cite('saadi:1:7', 'الذين عرفوا الحق وتركوه'), cite('saadi:1:7', 'الذين تركوا الحق على جهل وضلال')],
        [5, 9],
      ),
    ],
  }),
  verse(2, 255, {
    summary: [
      S('هذه أعظم آية في القرآن، وتُسمّى آية الكرسي، لما فيها من معاني ⟦t:tawhid⟧التوحيد⟦/t⟧ والعظمة.', [
        cite('muyassar:2:255', 'وهذه الآية أعظم آية في القرآن', '(آية الكرسي)'),
        cite('saadi:2:255', 'لما اشتملت عليه من الأمور العظيمة والصفات الكريمة'),
      ]),
      S(
        '⟦2:255:1⟧ وحده المستحق للعبادة، ⟦2:255:6⟧ الذي له الحياة الكاملة، ⟦2:255:7⟧ القائم بنفسه المقيم لكل شيء.',
        [
          cite('muyassar:2:255', 'الله الذي لا يستحق الألوهية والعبودية إلا هو', 'القائم على كل شيء'),
          cite('saadi:2:255', 'والقيوم: هو الذي قام بنفسه وقام بغيره'),
        ],
        [1, 7],
      ),
      S(
        'لا يصيبه نعاس ولا نوم، وذلك من تمام حياته وقيّوميته.',
        [cite('muyassar:2:255', 'لا تأخذه سِنَة أي: نعاس، ولا نوم'), cite('saadi:2:255', 'ومن تمام حياته وقيوميته أن')],
        [8, 12],
      ),
    ],
    points: [
      P('هل يشفع عنده أحد بغير إذنه؟', 'meaning', [
        S(
          'لا يشفع أحد عنده إلا بإذنه، فالشفاعة كلها لله، ولا يبتدئ الشافع قبل الإذن.',
          [cite('muyassar:2:255', 'ولا يتجاسر أحد أن يشفع عنده إلا بإذنه'), cite('saadi:2:255', 'لا أحد يشفع عنده بدون إذنه', 'لا يبتدئ الشافع قبل الإذن')],
          [20, 26],
        ),
      ]),
      P(
        'ما المراد بـ⟦2:255:42⟧؟',
        'disagreement',
        [],
        [
          {
            label: 'علم الله',
            holders: ['ابن عباس'],
            sentences: [
              S('فسّره بعضهم بعلم الله تعالى.', [cite('tabari:2:255', 'فقال بعضهم: هو علم الله تعالى ذكره.')], [42, 42]),
              S('ورجّحه الطبري بأن أصل الكلمة في اللغة العلم.', [cite('tabari:2:255', 'قال أبو جعفر: وأصل"الكرسي" العلم.')]),
            ],
            preferredBy: ['الطبري'],
          },
          {
            label: 'موضع القدمين',
            holders: ['أبو موسى الأشعري', 'السدي'],
            sentences: [
              S('وقال آخرون: هو موضع القدمين، ولا يعلم كيفيته إلا الله.', [
                cite('tabari:2:255', 'وقال آخرون:"الكرسي": موضع القدمين.'),
                cite('muyassar:2:255', 'والكرسي: هو موضع قدمي الرب', 'ولا يعلم كيفيته إلا الله سبحانه'),
              ]),
            ],
          },
          {
            label: 'العرش نفسه',
            holders: ['الحسن البصري'],
            sentences: [S('وقال آخرون: هو العرش نفسه.', [cite('tabari:2:255', 'وقال آخرون: الكرسي: هو العرش نفسه.')])],
          },
        ],
      ),
      P('ما معنى ⟦2:255:49-50⟧؟', 'meaning', [
        S(
          'هو العليّ بذاته وصفاته على جميع خلقه، الجامع لصفات العظمة والكبرياء.',
          [
            cite('muyassar:2:255', 'وهو العلي بذاته وصفاته على جميع مخلوقاته', 'صفات العظمة والكبرياء'),
            cite('saadi:2:255', 'بذاته فوق عرشه، العلي بقهره لجميع المخلوقات', 'لكمال صفاته'),
          ],
          [48, 50],
        ),
      ]),
      // al-Yasir's takhrij in Ibn Kathir's text: one quote reads across it, one is the committee's own words (D83)
      (() => {
        const t = aroundTakhrij('ibn-kathir:2:255', 'مسلم/ ١٧٩');
        return P('ما الدليل من السنة على أن الله لا ينام؟', 'meaning', [
          S('وفي الصحيح عن أبي موسى أن رسول الله ﷺ قام فيهم بأربع كلمات.', [t.across]),
          S('والحديث في «صحيح مسلم».', [t.inside]),
        ]);
      })(),
    ],
    lessons: [
      P('ما الذي يُؤخذ من الآية؟', 'lesson', [
        S('إثبات أسماء الله التي ذُكرت فيها وما تضمّنته من الصفات.', [cite('ibn-uthaymin:2:255', 'من فوائد الآية : إثبات هذه الأسماء الخمسة')]),
        S('وهي وحدها عقيدة في أسماء الله وصفاته.', [cite('saadi:2:255', 'فهذه الآية بمفردها عقيدة في أسماء الله وصفاته')]),
      ]),
    ],
    eloquence: [
      {
        ...P('لماذا نفى عنه النعاس والنوم بعد ذكر حياته وقيّوميته؟', 'eloquence', [
          S('لأن ذلك من تمام حياته وقيّوميته.', [cite('saadi:2:255', 'ومن تمام حياته وقيوميته أن')], [8, 12]),
        ]),
        device: ['itnab'],
      },
    ],
    connections: {
      verses: [
        {
          key: '19:93',
          note: S('هو المالك، وكل ما سواه مملوك له.', [cite('saadi:2:255', 'أي: هو المالك وما سواه مملوك')]),
        },
        {
          key: '39:44',
          note: S('الشفاعة كلها لله، فلا يشفع أحد إلا بإذنه.', [cite('saadi:2:255', 'فالشفاعة كلها لله تعالى')]),
        },
      ],
    },
    terms: [
      {
        id: 'tawhid',
        label: 'التوحيد',
        definition: [S('ألّا يُعبد إلا الله، فلا معبود بحق سواه.', [cite('saadi:2:255', 'لا معبود بحق سواه')])],
      },
    ],
  }),
];

// Real verses with who/what lines (knowledge-layer spec §4.1): each written line cites its point's own first quote.
const real = (key: string) => read<VerseContent>(`content/verses/${key.replace(':', '/')}.json`);
const pointAt = (c: VerseContent, ref: string) => (ref[0] === 'p' ? c.points : ref[0] === 'l' ? c.lessons : c.eloquence)[Number(ref.slice(1))]!;
function withWho(key: string, who: (c: VerseContent) => WhoLine[]): VerseContent {
  const c = real(key);
  return v.parse(VerseContent, { ...c, who: who(c), meta: { ...c.meta, writer: 'fixture' } });
}
const firstCite = (c: VerseContent, ref: string) => [pointAt(c, ref).sentences[0]!.cites[0]!];
fixtures.push(
  // a speaker (p4), and two disagreements on what is meant (p3, four views; p8, five views): derived lines
  withWho('2:30', (c) => [
    { kind: 'speaker', point: 'p4', line: S('القائل هنا: الملائكة، يخاطبون ربهم.', firstCite(c, 'p4')) },
    { kind: 'meant', point: 'p3', words: [9, 9] },
    { kind: 'meant', point: 'p8', words: [21, 22] },
  ]),
  // a disagreement on who is meant: «للعلماء في المقصود بـ﴿…﴾ ثلاثة أقوال ←», which opens p0
  withWho('2:6', () => [{ kind: 'meant', point: 'p0', words: [2, 3] }]),
  // the addressee, from a lesson that already says it (l5)
  withWho('2:120', (c) => [{ kind: 'addressee', point: 'l5', line: S('الكلام هنا موجَّه إلى النبي ﷺ، وأمته داخلة فيه.', firstCite(c, 'l5')) }]),
);

for (const f of fixtures) {
  const [s, a] = f.key.split(':');
  const dir = path.join(root, 'tests', 'fixtures', 'content', 'verses', s!);
  mkdirSync(dir, { recursive: true });
  writeFileSync(path.join(dir, `${a}.json`), JSON.stringify(f, null, 2) + '\n');
}
console.log(`wrote ${fixtures.length} fixtures`);
