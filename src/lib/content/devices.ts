// The rhetorical devices (الأساليب) an eloquence point may be labelled with (Point.device in schema.ts).
// The label is the app's own classification; what the device is, and what it does in the verse, is said in the
// scholars' words: the point's sentences, and the device's definition, quoted from a book on eloquence.
// A fixed list: an id is never renamed or reused. No مجاز and no استعارة, ever: the app follows the Salaf in
// creed, and those labels would read Allah's attributes as figures of speech.
export const DEVICE_IDS = [
  'iltifat',
  'taqdim',
  'hasr',
  'hadhf',
  'ijaz',
  'itnab',
  'tarif',
  'ifrad',
  'wasl',
  'izhar',
  'tibaq',
  'tashbih',
  'kinaya',
  'tawkid',
  'istifham',
  'udul',
  'tikrar',
  'khatm',
  'ikhtiyar',
] as const;
export type DeviceId = (typeof DEVICE_IDS)[number];

export type Device = {
  id: DeviceId;
  label: string;
  /** what the device is, in Tibyan's own plain words for a reader who has studied nothing (D75), with an example
   *  from al-Fatiha or al-Baqara where a point of the content is labelled with it; may hold Quran tokens */
  plain: string;
  /** what the device is, in a scholar's words: one unbroken quote, its book (books.ts, role «definitions») and page;
   *  absent where no book of the library defines it */
  definition?: Definition;
};

/**
 * A quote from a whole book (not a per-verse segment), so it carries its own page: the printed page, as the reader
 * sees it. `vol` only for a book printed in several volumes (Ibn 'Uthaymin's «تفسير القرآن الكريم», which the
 * explainer card on abrogation may quote, explainers.ts). pipeline/check/definitions.ts finds every one on its page.
 */
export type Definition = { quote: string; book: string; page: number; vol?: string };

const labels: Record<DeviceId, string> = {
  iltifat: 'الالتفات',
  taqdim: 'التقديم والتأخير',
  hasr: 'الحصر',
  hadhf: 'الحذف',
  ijaz: 'الإيجاز',
  itnab: 'الإطناب',
  tarif: 'التعريف والتنكير',
  ifrad: 'الإفراد والجمع',
  wasl: 'الفصل والوصل',
  izhar: 'الإظهار في موضع الإضمار',
  tibaq: 'الطباق والمقابلة',
  tashbih: 'التشبيه',
  kinaya: 'الكناية',
  tawkid: 'التوكيد',
  istifham: 'الاستفهام لغير حقيقته',
  udul: 'العدول عن صيغة إلى أخرى',
  tikrar: 'التكرار',
  khatm: 'مناسبة ختام الآية',
  ikhtiyar: 'اختيار اللفظ',
};

/**
 * Definitions, by device: Ibn 'Uthaymin's own words, verified against the print («شرح البلاغة», read page by page from
 * a scan of the 1st edition; the print's partial vowel marks left out) or Shamela («أصول في التفسير», whose pages
 * follow the print), on 2026-12-23. Copied from the verified data as they are, «يقول المؤلف» included: one unbroken
 * stretch of his commentary each, with no examples. Seven devices have none in his books. Two of them are defined by
 * others (research «sources-for-labels», 2026-12-31, each found on its stored page): «مناسبة ختام الآية» by al-Sa'di's
 * rule on verse endings («القواعد الحسان» p. 53; it speaks of endings with Allah's names, as most such points are), and
 * «اختيار اللفظ» by Ibn Taymiyya's rule that the Quran's words are near in meaning, not the same («مقدمة في أصول
 * التفسير» p. 17). The other five (التقديم والتأخير، التعريف والتنكير، الإفراد والجمع، التوكيد، العدول) have no one
 * unbroken definition in a book of the library, and show none.
 */
const definitions: Partial<Record<DeviceId, Definition>> = {
  iltifat: { quote: "الالتفات: تحويل أسلوب الكلام من وجه إلى آخر", book: "usul-tafsir", page: 60 },
  hasr: { quote: "يسمى القصر أيضا بالحصر، يقول المؤلف: «تخصيص شيء بشيء بطريق مخصوص» هذا هو القصر، وإن شئت فقل: «الحصر تخصيص شيء بشيء بطريق مخصوص».", book: "sharh-balagha", page: 169 },
  hadhf: { quote: "لكن إذا كان إيجازا بحذف كلمة، أو كلمتين، أو جملة، أو جملتين، مع القرينة، فهذا يسمى إيجاز حذف؛ لأن في الكلام شيئا محذوفا", book: "sharh-balagha", page: 211 },
  ijaz: { quote: "إذن فالإيجاز: هو تأدية المعنى بعبارة ناقصة عنه مع وفائها بالغرض، وينتج عن هذا أنه لا بد أن يكون المعنى أكثر، واللفظ أقل، لكنه يؤدي المعنى", book: "sharh-balagha", page: 198 },
  itnab: { quote: "وفي الإطناب يكون اللفظ أكثر من المعنى، ولكن لفائدة.", book: "sharh-balagha", page: 203 },
  wasl: { quote: "يعنون بالوصل: العطف بين الجملتين بالواو، والفصل: ترك ذلك العطف.", book: "sharh-balagha", page: 181 },
  izhar: { quote: "وربما يؤتى مكان الضمير بالاسم الظاهر وهو ما يسمى (الإظهار في موضع الإضمار)", book: "usul-tafsir", page: 57 },
  tibaq: { quote: "وهذا هو الفرق بين الطباق والمقابلة، فإذا كان التضاد بين لفظ ولفظ يسمى طباقا، وإذا كان بين اثنين فأكثر، واثنين فأكثر، فإنه يسمى مقابلة.", book: "sharh-balagha", page: 336 },
  tashbih: { quote: "التشبيه: إلحاق أمر بأمر في وصف بأداة لغرض، والملحق هو المشبه، والملحق به هو المشبه به.", book: "sharh-balagha", page: 229 },
  kinaya: { quote: "الكناية: عبارة عن كلمة أو جملة تدل على معنى مراد، ملازم لها، أو هي لفظ أريد به لازم معناه، مع جواز إرادة ذلك المعنى.", book: "sharh-balagha", page: 314 },
  istifham: { quote: "ولكن الاستفهام قد يخرج عن هذا المعنى الأصلي إلى معان أخر، تستفاد وتفهم من سياق الكلام.", book: "sharh-balagha", page: 122 },
  khatm: { quote: "يختم الله الآيات بأسماء الله الحسنى ليدل على أن الحكم المذكور له تعلق بذلك الاسم الكريم.", book: "qawaid-hisan", page: 53 },
  ikhtiyar: { quote: "فإن الترادف في اللغة قليل، وأما في ألفاظ القرآن فإما نادر وإما معدوم، وقَلَّ أن يعبر عن لفظ واحد بلفظ واحد يؤدي جميع معناه", book: "muqaddima-usul", page: 17 },
  tikrar: { quote: "التكرير لغرض: حيث يكرر الكلام، أو الجملة، لغرض، والأغراض كثيرة في باب التكرير", book: "sharh-balagha", page: 216 },
};

/** Plain explanations (D75). Each example is a point the content labels with the device, at that verse. */
const plain: Record<DeviceId, string> = {
  iltifat: 'أن ينتقل الكلام فجأة من الحديث عن أحد إلى مخاطبته، أو من مخاطبته إلى الحديث عنه. مثاله: في أول الفاتحة يُثنى على الله والكلام عنه، ثم يخاطبه القارئ مباشرة: ⟦1:5⟧.',
  taqdim: 'أن تأتي كلمة قبل موضعها المعتاد في الكلام، لمعنى يقصده المتكلم. مثاله: ⟦1:5:1-2⟧، جاءت ⟦1:5:1⟧ أولًا، فصار المعنى: نعبدك أنت وحدك.',
  hasr: 'أن يدل الكلام على أن الشيء لواحد وحده، لا يشاركه فيه غيره. مثاله: ⟦1:5:1-2⟧، يعني: لا نعبد أحدًا غيرك.',
  hadhf: 'أن تُترك كلمة يفهمها السامع، فلا تُذكر. مثاله: ⟦1:1:1-2⟧، فمعناها: باسم الله أقرأ، أو أبدأ، ولم تُذكر هذه الكلمة لأن القارئ يفهمها من حاله.',
  ijaz: 'أن تؤدي كلماتٌ قليلة معنًى كثيرًا. مثاله: ⟦2:179:1-4⟧، كلمات قليلة معناها أن قتل القاتل يمنع القتل، فيحيا الناس.',
  itnab: 'أن يُزاد في الكلام لفائدة، كأن يُذكر الشيء مجملًا ثم يُبيَّن. مثاله: ⟦1:7:1-4⟧، جاء بيانًا للطريق الذي ذُكر قبله ولم يُبيَّن: ⟦1:6⟧.',
  tarif: 'أن تأتي الكلمة بـ«ال» أو بدونها، ولكلٍّ منهما معنى. مثاله: ⟦1:2:1⟧ جاءت بـ«ال»، ولم يقل: حمدًا لله.',
  ifrad: 'أن تأتي الكلمة لواحد أو لأكثر من واحد، لمعنى يقصده الكلام. مثاله: ⟦1:5:2⟧ جاءت بلفظ الجماعة، والذي يقرأ الفاتحة قد يكون واحدًا.',
  wasl: 'أن تُربط الجملة بما قبلها بحرف الواو، أو تأتي بلا واو، ولكلٍّ معنى. مثاله: ⟦2:18:1-3⟧ جاءت بلا واو بين الكلمات، وجاءت في سورة الأنعام بالواو: ⟦6:39:4-7⟧.',
  izhar: 'أن يُعاد ذكر الاسم بلفظه، بدل أن يُكتفى بكلمة مثل: هو، أو هم، لفائدة. مثاله: قال ⟦2:59:1-3⟧، ولم يقل: فبدّلوا.',
  tibaq: 'أن يُجمع في الكلام بين الشيء وما يقابله، كالمغفرة في مقابل الفحشاء، والفضل في مقابل الفقر، في ⟦2:268:1-10⟧.',
  tashbih: 'أن يُشبَّه شيء بشيء ليتّضح ويقرب من الفهم. مثاله: شبّه الله المنافقين بمن أوقد نارًا ليستضيء بها، في ⟦2:17⟧.',
  kinaya: 'أن يُعبَّر عن المعنى بشيء يلزم منه، لا بلفظه المباشر. مثاله: ⟦2:187:5⟧، والمراد الجماع، ذُكر بلفظ يدل عليه دون التصريح باسمه.',
  tawkid: 'أن يُقوّى الكلام ويُثبَّت في نفس السامع، بكلمة أو حرف يزيده قوة. مثاله: كلمة ⟦2:5:7⟧ في ⟦2:5:6-8⟧.',
  istifham: 'أن يأتي الكلام في صورة سؤال، والمقصود ليس طلب جواب، بل التعجب أو اللوم ونحوهما. مثاله: ⟦2:28:1-3⟧.',
  udul: 'أن يأتي الكلام على صورة غير التي يتوقعها السامع، لمعنى تضيفه. مثاله: قال ⟦1:2:1-2⟧، ولم يقل: أحمدُ الله، أو نحمدُ الله.',
  tikrar: 'أن تُعاد كلمة أو جملة لغرض، كتقوية المعنى. مثاله: أُعيدت ⟦1:5:1⟧ مع ⟦1:5:4⟧.',
  khatm: 'أن تُختم الآية بكلمات تناسب ما جاء فيها. مثاله: خُتمت ⟦2:7⟧ بقوله: ⟦2:7:10-12⟧، بعد أن ذكرت حال الكافرين.',
  ikhtiyar: 'أن تُختار كلمة بعينها دون كلمة قريبة منها في المعنى، لأنها أدق في أداء المقصود. مثاله: قال ⟦1:2:1-2⟧ باسمه «الله»، ولم يقل: الحمد للخالق.',
};

/**
 * The words the books use when they name each style, as the books spell them (gate rule device-named). A label says
 * the scholars call the point's wording by that name, so it is shown only where one of the point's own quotes uses one
 * of these words. The books state the kin names themselves: «يسمى القصر أيضا بالحصر» («شرح البلاغة» p. 169), «الإيذان
 * بالاختصاص المسمَّى بالحصر» (Ibn al-Qayyim, «مدارج السالكين» 1/119), «ومن الطباق المقابلة» (p. 336), «يسمى تعريضا …
 * وهذه كناية التعريض» (p. 324), «والتكرير: فهو أيضا توكيد» (p. 79), «تغيير الأسلوب» for الالتفات and the change of form
 * (Ibn 'Uthaymin, «تفسير: الفرقان» p. 198, «تفسير: لقمان» p. 195). Two labels are not names a scholar gives a wording
 * but what the question is about, and are read otherwise: «مناسبة ختام الآية» (the point is about the verse's last
 * words, which its own Quran words show) and «اختيار اللفظ» (the question asks why this word and not a near one; Ibn
 * Taymiyya: «فإن الترادف في اللغة قليل، وأما في ألفاظ القرآن فإما نادر وإما معدوم», «مقدمة في أصول التفسير» p. 17).
 * A word that as often means something else is left out, and the books' set phrase kept: «لإظهار شدة القبح» is not
 * «الإظهار في موضع الإضمار», nor is «إشارة» a كناية, «مثل» a تشبيه, «عرف» an تعريف, «العدل» an عدول, or «فصل» (a section) الفصل.
 */
export const NAMED: Record<Exclude<DeviceId, 'khatm' | 'ikhtiyar'>, string> = {
  iltifat: 'التفات|التفت|يلتفت|تحويل أسلوب|تغيير الأسلوب|من الغيبة إلى|من الخطاب إلى|من التكلم إلى|إلى الخطاب|إلى الغيبة|عدل عن الخطاب|عن الغائب بعد',
  taqdim: 'تقديم|قدم|قدمه|قدمها|قدمت|يقدم|مقدم|تأخير|أخره|أخرت|يؤخر|مؤخر',
  hasr: 'حصر|يحصر|محصور|قصر|يقصر|اختصاص|يختص|اختص|تخصيص|يخص|نخص|خص',
  hadhf: 'حذف|يحذف|حذفت|محذوف|مقدر|تقدير|إضمار|مضمر|بني للمفعول',
  ijaz: 'إيجاز|موجز|أوجز|اختصار|مختصر|جوامع',
  itnab: 'إطناب|الخاص بعد العام|العام بعد الخاص|عطف الخاص على العام|عطف العام على الخاص|الإيضاح بعد الإبهام|التفصيل بعد الإجمال|تفسير للمجمل|جملة اعتراضية|معترضة|تذييل|احتراس',
  tarif: 'تعريف|معرف|عرفه باللام|تنكير|نكر|نكره|نكرة|الألف واللام|للعهد|المعهود|للاستغراق|للجنس',
  ifrad: 'إفراد|أفرد|مفرد|جمع|جمعه|جمعها|مجموع|تثنية|مثنى',
  wasl: 'وصل|عطف|عطفه|معطوف|بالواو|بغير واو|بلا واو|ترك العطف',
  izhar: 'موضع الإضمار|مقام الإضمار|مكان الإضمار|موضع الضمير|مكان الضمير|موضع المضمر|محل المضمر',
  tibaq: 'طباق|مطابقة|مقابلة|قابل|قوبل|ضد|أضداد|تضاد|متقابل|المتقابلات',
  tashbih: 'تشبيه|شبه|المشبه|تمثيل|مثلا|المثل|الأمثال',
  kinaya: 'كناية|كنى|يكني|يكنى|يكنوا|تعريض|إيماء',
  tawkid: 'توكيد|تأكيد|أكد|يؤكد|مؤكد|المؤكدات',
  istifham: 'استفهام|إنكار|إنكاري|تقرير|تقريري|تشويق|تحقير|تعجب|توبيخ',
  udul: 'عدول|يعدل|عدل عن|تغيير الأسلوب|تغيير النظم|التفنن|صيغة|الجملة الاسمية|الجملة الفعلية|الثبوت|التجدد|بالمضارع|بالماضي|الفعل المضارع|الفعل الماضي|فعلا ماضيا|فعلا مضارعا|حكاية الحال|للماضي|للمستقبل|عبر عنه|عبر عنها',
  tikrar: 'تكرار|تكرير|كرر|يكرر|مكرر|أعاد|أعيد|إعادة|يعيد|توكيد لفظي',
};

export const devices: Device[] = DEVICE_IDS.map((id) => ({ id, label: labels[id], plain: plain[id], ...(definitions[id] ? { definition: definitions[id] } : {}) }));
export const deviceById = new Map<DeviceId, Device>(devices.map((d) => [d.id, d]));
