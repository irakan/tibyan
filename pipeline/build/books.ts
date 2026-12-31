// Build content/books/{id}.json: the pages of a whole book (not a per-verse source) that the app quotes, as Shamela
// serves them, so pipeline/check/definitions.ts can check every quote (devices.ts and explainers.ts `Definition`) on
// its page (spec §2.4). The pages are fetched first by pipeline/fetch/shamela.ts (one request every 1.5 s, a generic
// User-Agent), which keeps the bytes and their SHA-256 in sources/shamela/{book}/ (D41, D42); nothing is fetched here.
//
// Each page is keyed by its printed page, the number a `Definition` cites and the reader sees, and carries:
//   shamela  the Shamela page (its URL: shamela.ws/book/{shamela}/{page});
//   text     the page's own text as served, without the editor's footnotes (Shamela's «hamesh»), as the per-verse
//            sources are taken (pipeline/lib/sources.ts shamelaPages);
//   sha256   the SHA-256 of the page's HTML as Shamela served it (the same hash sources/shamela/{book}/provenance.json
//            records for the download).
// `offset` is printed page − Shamela page. Shamela says both books' numbering follows the print («ترقيم الكتاب موافق
// للمطبوع»); each page's printed number is read from the page itself (data-page-num), and the build stops if the
// offset is not the same on every stored page.
//
// «شرح البلاغة من كتاب قواعد اللغة العربية» is not on Shamela: its pages are typed from the scan
// (content/books/sharh-balagha.json, by hand, with the scan's SHA-256), and this script does not touch that file.
// Usage: node pipeline/build/books.ts
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { contentDir, sourcesDir } from '../lib/paths.ts';
import { shamelaPages } from '../lib/sources.ts';
import type { Provenance } from '../lib/provenance.ts';

/** The books of role «definitions» read from Shamela, and the Shamela pages of each that the app quotes. */
/**
 * The books read from Shamela, and the Shamela pages of each that the app quotes. `offset` (printed − Shamela), when
 * given, is checked on every page; a book whose numbering skips (front matter in the middle, a second volume) gives
 * none, and each page is keyed by the printed number read from the page itself. `volumes`: a book of several volumes,
 * its pages keyed «{volume}/{page}» («1/52»), as a `Definition` with `vol` cites them; or a book whose front matter
 * is numbered apart from its body, keyed «المقدمة/{page}» as Shamela names that part.
 */
export const SHAMELA_BOOKS: Record<string, { shamela: number; pages: number[]; offset?: number; volumes?: true }> = {
  // «أصول في التفسير»: سبب النزول (/8–9), المحكم والمتشابه and موهم التعارض (/38–44), الإسرائيليات (/51–52), and the
  // two device definitions (الإظهار في موضع الإضمار /55, الالتفات /58). Printed = Shamela + 2 (spec §2.4).
  'usul-tafsir': { shamela: 21796, pages: [8, 9, 38, 39, 40, 41, 42, 43, 44, 51, 52, 55, 58], offset: 2 },
  // «مقدمة في أصول التفسير»: the isra'iliyyat and what the Quran leaves unnamed (/41–42), and the near-synonyms of the
  // Quran, «اختيار اللفظ»'s definition (/12). Printed = Shamela + 1 on /41–42 but + 5 on /12 (the front pages count
  // apart), so no offset: each page is keyed by the number printed on it.
  'muqaddima-usul': { shamela: 12081, pages: [12, 41, 42] },
  // al-Sa'di's «القواعد الحسان لتفسير القرآن»: «مناسبة ختام الآية»'s definition, rule 19 (/48). Printed = Shamela + 5.
  'qawaid-hisan': { shamela: 9077, pages: [48], offset: 5 },
  // Ibn 'Uthaymin's books quoted for the glossary (content/glossary.json, D92): the terms of creed, fiqh and hadith
  // that no tafsir book of the library defines, sects included, in his words.
  // «شرح العقيدة الواسطية», two volumes: Ahl al-Sunna, the sects, تحريف، تعطيل، تكييف، تمثيل، تأويل، تفويض، البدعة،
  // الخلفاء الراشدون.
  'sharh-wasitiyya': {
    shamela: 11250,
    // and 1/10–11: the death years of al-Sa'di and al-Shinqiti, in the biography of Ibn 'Uthaymin at the book's
    // front (content/people.json); and 1/53 (Shamela 51) and 2/65 (Shamela 522): the Ash'aris, the Maturidis and the
    // Mu'tazila in his words, the proof of the method page's line on them (standings.ts `sectsProof`)
    pages: [10, 11, 30, 50, 51, 52, 84, 85, 87, 88, 89, 91, 95, 96, 100, 109, 373, 382, 522, 523, 526, 531, 532, 752, 767, 769],
    volumes: true,
  },
  // «مصطلح الحديث»: الصحيح، الحسن، الضعيف، الإسناد، المتواتر، المرسل، المنقطع، المرفوع، الموقوف، الصحابي، التابعي;
  // the third glossary batch: الحديث القدسي (/5), الغريب (/7), أصحاب السنن (/46).
  // Printed = Shamela + 2.
  'mustalah-hadith': { shamela: 21581, pages: [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 28, 30, 31, 33, 34, 44], offset: 2 },
  // «شرح ثلاثة الأصول»: مراتب الدين، آيات الأنبياء، الإحسان; الحنيفية (/37) and التوحيد (/39–40).
  'sharh-thalathat-al-usul': { shamela: 11257, pages: [35, 38, 39, 50, 109, 173, 174] },
  // «الأصول من علم الأصول»: الإجماع، القياس; الحكم الشرعي (/10–12), المطلق والمقيد (/44–45), القياس الجلي and قياس
  // العكس (/72, /74), الاجتهاد and التقليد (/85–87). Printed = Shamela + 5.
  'usul-min-ilm-al-usul': { shamela: 9942, pages: [5, 6, 7, 39, 40, 59, 63, 67, 69, 80, 81, 82], offset: 5 },
  // «شرح العقيدة السفارينية»: المعجزة, and the four imams, each named (the offset varies: 10, 12, 15).
  'sharh-safariniyya': { shamela: 9725, pages: [545, 630, 731] },
  // «مجموع فتاوى ورسائل العثيمين»: التوسل (2/335); Ibn Baz's foreword to «القواعد المثلى» (3/265–266), Ibn
  // 'Uthaymin's standing (standings.ts); الكهانة (2/183–184), علم الكلام (4/75).
  'majmu-fatawa-uthaymin': { shamela: 12293, pages: [465, 466, 607, 872, 873, 1027], volumes: true },
  // «الشرح الممتع»: الحنابلة, «أصحاب الإمام أحمد» (7/220); Ibn 'Uthaymin's death year, in the closing note (15/525);
  // the third glossary batch's fiqh terms: الجنب، النفاس، الاستسقاء، رمي الجمار، فرض الكفاية، الذمة والجزية، السلم،
  // العصبة، الركن، الولي، الحد، الردة.
  'sharh-mumti': { shamela: 10649, pages: [329, 334, 502, 503, 1843, 2785, 2883, 2885, 2914, 2915, 3072, 3073, 3119, 3120, 3128, 3571, 3572, 4622, 4759, 4792, 4793, 5967, 5968, 5969, 6169, 6170, 6753], volumes: true },
  // al-Shinqiti's «أضواء البيان»: المالكية (5/116) and الشافعية (5/527), each beside its imam's school, in his own words
  // (after the passage he quotes has closed); no book of Ibn 'Uthaymin's ties these two schools to their imams.
  'adwa-al-bayan': { shamela: 20766, pages: [2850, 3261], volumes: true },
  // The standings (src/lib/content/standings.ts): a scholar's printed words on an author, or on his book's method. Three are
  // in the library's own editions, in a foreword or preface: al-Sa'di's (Ibn 'Uthaymin's foreword, p. 11), «التفسير
  // الميسر» (the preface's first rule: Shamela's front-matter page 9, which the print letters «ز») and «المختصر» (the
  // preface, front-matter page 6).
  'saadi': { shamela: 42, pages: [4] },
  'muyassar': { shamela: 1407, pages: [9], volumes: true },
  'mukhtasar': { shamela: 18102, pages: [5], volumes: true },
  // Ibn Taymiyya on al-Tabari (13/385), and on Ibn Hazm (4/19, the method page's «ما يُترك عمدًا»); الصوفية (11/5–6),
  // القراء السبعة and القراءات (13/390–391).
  'majmu-fatawa-ibn-taymiyya': { shamela: 7289, pages: [1341, 5350, 5351, 7024, 7029, 7030], volumes: true },
  // Ibn Baz on Ibn Kathir (5/270) and on Ibn Taymiyya (7/178).
  'majmu-fatawa-ibn-baz': { shamela: 21537, pages: [2262, 3239], volumes: true },
  // 'Atiyya Salim's biography of al-Shinqiti (9/491), printed at the end of «أضواء البيان» in the Dar al-Fikr
  // edition; the library's edition of «أضواء البيان» (above) does not print it.
  'tarjamat-al-shinqiti': { shamela: 22918, pages: [4330], volumes: true },
};

export type StoredPage = { shamela?: number; text: string; sha256?: string };
export type StoredBook = { book: string; pages: Record<string, StoredPage> };

async function build(id: string, { shamela, pages: wanted, offset, volumes }: (typeof SHAMELA_BOOKS)[string]): Promise<void> {
  const dir = path.join(sourcesDir, 'shamela', String(shamela));
  const provenance = JSON.parse(await readFile(path.join(dir, 'provenance.json'), 'utf8')) as Provenance[];
  const fetched = new Map(provenance.map((p) => [p.file, p]));
  const found = (await shamelaPages(shamela, Math.min(...wanted), Math.max(...wanted))).filter((p) => wanted.includes(p.id!));
  const missing = wanted.filter((n) => !found.some((p) => p.id === n));
  if (missing.length) throw new Error(`${id}: Shamela ${shamela} pages ${missing.join(', ')} not fetched: node pipeline/fetch/shamela.ts ${shamela} <from>-<to>`);
  const pages: Record<string, StoredPage> = {};
  const times: string[] = [];
  for (const p of found) {
    if (offset !== undefined && p.page !== p.id! + offset)
      throw new Error(`${id}: Shamela page ${p.id} is printed page ${p.page}, not ${p.id! + offset}: the offset is not ${offset}`);
    if (volumes && !p.vol) throw new Error(`${id}: Shamela page ${p.id} names no volume`);
    const prov = fetched.get(`${p.id}.html.gz`);
    if (!prov) throw new Error(`${id}: no provenance for Shamela ${shamela}/${p.id}`);
    const key = volumes ? `${p.vol}/${p.page}` : String(p.page);
    if (pages[key]) throw new Error(`${id}: two Shamela pages are printed page ${key}`);
    pages[key] = { shamela: p.id!, text: p.text, sha256: prov.sha256 };
    times.push(prov.fetchedAt);
  }
  const out = {
    book: id,
    shamela,
    fetchedAt: times.sort()[0],
    ...(offset !== undefined ? { offset } : {}),
    note: `Pages keyed by the printed page${volumes ? ', after its volume («1/52»)' : ''}, read from the page itself; each page's \`shamela\` is its Shamela page (shamela.ws/book/${shamela}/{page}). text: the page as served, without the editor's footnotes. sha256: the page's HTML as served (pipeline/build/books.ts).`,
    pages,
  };
  await mkdir(path.join(contentDir, 'books'), { recursive: true });
  await writeFile(path.join(contentDir, 'books', `${id}.json`), JSON.stringify(out, null, 1) + '\n');
  console.log(`${id}: ${found.length} pages (printed ${Object.keys(pages).join(', ')})`);
}

if (import.meta.main) for (const [id, spec] of Object.entries(SHAMELA_BOOKS)) await build(id, spec);
