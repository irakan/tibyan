<script lang="ts">
  // «كيف يعمل تبيان» (spec §3, §4, UX 15, 16): two short screens, opened only when asked for, from home and settings;
  // a first visit goes straight to home, which links here in its one-line note. The first shows what a verse page holds, with a real one (al-Fatiha 5) in three numbered parts,
  // and says at once who wrote the wording and where it comes from, so skipping still tells the truth (decisions
  // A3/F2). The second says how the wording is made and checked, with one real sentence and all its quotes.
  // Opening it marks the first visit over, so home's note doesn't show again.
  import { onMount } from 'svelte';
  import { appName, appNamePlain, appTagline } from '../config.ts';
  import Icon from '../components/Icon.svelte';
  import Logo from '../components/Logo.svelte';
  import QText from '../components/QText.svelte';
  import { AI_DIFFERENCE } from '../content/ai-difference.ts';
  import { AI_LINE } from '../content/ai-line.ts';
  import { locate, quotedText } from '../content/cites.ts';
  import { pagesAt } from '../content/printed.ts';
  import { bookName } from '../content/titles.ts';
  import type { Sentence, VerseContent } from '../content/schema.ts';
  import { hardWordRuns } from '../explain/text.ts';
  import { loadContent, loadSources, loadSurah } from '../quran/data.ts';
  import type { Verse } from '../quran/types.ts';
  import { quranFont } from '../ready.ts';
  import { pagesRef, volPage } from '../text/arabic.ts';
  import { markWelcomed } from './seen.ts';

  let { step }: { step: 1 | 2 } = $props();

  type Quote = { text: string; name: string; where: string };
  let verse = $state<Verse | null>(null);
  let content = $state<VerseContent | null>(null);
  let quotes = $state<Quote[]>([]);

  const runs = $derived(content ? hardWordRuns(content.hardWords) : []);
  const sample = $derived<Sentence | undefined>(content?.summary[0]);
  /** the verse's first two questions, whichever sections they are in */
  const questions = $derived(content ? [...content.points, ...content.lessons, ...content.eloquence].slice(0, 2) : []);
  // the tagline in two halves that never break inside, so the heading breaks at its comma
  const [t1, t2] = appTagline.split('، ');
  const runText = (r: [number, number]) =>
    verse?.words
      .filter((w) => !w.end && w.p >= r[0] && w.p <= r[1])
      .map((w) => w.dk)
      .join(' ') ?? '';

  onMount(() => {
    markWelcomed();
    void (async () => {
      const [s, c] = await Promise.all([loadSurah(1), loadContent(1, 5), quranFont()]).catch(() => [null, null]);
      if (!s || c?.status !== 'ready') return;
      verse = s.verses[4] ?? null;
      content = c;
      // every quote under the sentence, as its sheet shows them: the card says what one sentence rests on
      const segs = (await loadSources(1, 5).catch(() => null))?.segments ?? [];
      quotes = (c.summary[0]?.cites ?? []).flatMap((cite) => {
        const seg = segs.find((x) => x.id === cite.seg);
        if (!seg) return [];
        const span = locate(seg, cite.quote);
        const pages = pagesAt(seg, span?.start ?? 0);
        return [
          {
            text: span ? quotedText(seg, span) : cite.quote,
            name: bookName(seg.book),
            where:
              pages.length > 1
                ? pagesRef(
                    pages[0]!.vol,
                    pages.map((p) => p.page!),
                  )
                : volPage(pages[0]?.vol, pages[0]?.page),
          },
        ];
      });
    })();
  });
</script>

<svelte:head><title>{step === 1 ? `كيف يعمل ${appNamePlain} · ${appName}` : `من أين يأتي الشرح · ${appName}`}</title></svelte:head>

<main id="main" class="welcome">
  {#if step === 1}
    <!-- the logo's two red dots, said once where they are seen, as the logo's caption (a first-time
         reader may take them for stray dots), with where it is told: al-Dani, «المحكم في نقط المصاحف» (Dar al-Fikr,
         2nd ed. 1407): p. 4 Abu al-Aswad's order «خذ المصحف وصبغا يخالف لون المداد… وإذا كسرتهما فاجعل النقطة في
         أسفله»; p. 6 «إذ كان السابق إلى ذلك والمبتدئ به وهو الذي جعل الحركات والتنوين»; p. 19 a colour unlike the ink
         «لا يحدث في المرسوم تغييرا ولا تخليطا». -->
    <figure class="wl-fig">
      <div class="wl-mark"><Logo /></div>
      <figcaption class="wl-dots">
        النقطتان الحمراوان في الاسم: كسرةٌ تحت التاء وفتحةٌ فوق الياء، كما نقط أبو الأسود الدؤلي حركات المصحف، وهو أول من نقطها: أمر أن تُنقط بلونٍ غير لون حروفه،
        فلا يُغيِّر النقطُ من حروفه شيئًا. وكذلك يشرح {appNamePlain} الآية ولا يغيّر من حروفها شيئًا.
        <span class="wl-src">الداني، «المحكم في نقط المصاحف»، الصفحات ٤ و٦ و١٩</span>
      </figcaption>
    </figure>
    <h1 class="wl-h">
      {#if t2}<span class="nw">{t1}،</span> <span class="nw">{t2}.</span>{:else}{appTagline}.{/if}
    </h1>
    <p class="wl-p">في صفحة كل آية مشروحة: الآية، ثم خلاصة شرحها، ثم أسئلة عنها، تحت كل سؤال جوابه، تفتحه وتغلقه بالضغط على السؤال.</p>
    <p class="wl-p ink">{AI_LINE}</p>

    <figure class="wl-page" aria-label="صفحة آية: الآية ومعاني كلماتها، ثم خلاصة شرحها، ثم الأسئلة">
      <ol>
        <li>
          <span class="wl-n" aria-hidden="true">١</span>
          <div class="part verse-part">
            {#if verse}
              <p class="wl-verse" lang="ar">{verse.words.map((w) => w.dk).join(' ')}</p>
              {#if runs.length}
                <p class="hw-row">
                  <span class="hw-h">معاني الكلمات:</span>
                  {#each runs as r, i (i)}<span class="hwb" lang="ar">{runText(r)}</span>{/each}
                </p>
              {/if}
            {/if}
          </div>
        </li>
        <li>
          <span class="wl-n" aria-hidden="true">٢</span>
          <p class="part wl-sum">
            {#if sample}<QText text={sample.text} />{/if}
          </p>
        </li>
        <li>
          <span class="wl-n" aria-hidden="true">٣</span>
          <ul class="part wl-qs">
            {#each questions as p, i (i)}
              <li><span class="wl-q"><QText text={p.q} /></span><Icon name="down" /></li>
            {/each}
          </ul>
        </li>
      </ol>
      <figcaption aria-hidden="true"><span><b>١</b> الآية</span><span><b>٢</b> خلاصة شرحها</span><span><b>٣</b> أسئلة عنها</span></figcaption>
    </figure>

    <ul class="wl-list">
      <li>
        <span class="wl-ic" aria-hidden="true"><i class="hwdot"></i></span>
        <span><b>معاني الكلمات:</b> تحت الآية سطرٌ فيه كلماتها الصعبة، اضغط الكلمة لترى معناها.</span>
      </li>
      <li>
        <span class="wl-ic" aria-hidden="true"><span class="mk-u dots"></span></span>
        <span><b>ما تحته نقاط</b> في الشرح: اضغطه ليُشرح لك، كلمةً كان، أو اسمَ شخص أو قوم أو مكان، أو اسمَ أسلوب.</span>
      </li>
      <li>
        <span class="wl-ic" aria-hidden="true"><i class="udot"></i></span>
        <span><b>فهمتُها:</b> اضغطها حين تفهم الآية، فيُكتب بجانبها في القوائم «مفهومة».</span>
      </li>
    </ul>

    <div class="wl-actions">
      <a class="btn primary" href="/welcome/2">التالي</a>
      <a class="btn text" href="/">ابدأ القراءة</a>
    </div>
    <p class="sr-only">الخطوة ١ من ٢</p>
    <p class="wl-step" aria-hidden="true"><i class="on"></i><i></i></p>
  {:else}
    <h1 class="wl-h">من أين يأتي الشرح</h1>
    <p class="wl-p">
      كتب الذكاءُ الاصطناعي عبارةَ الشرح، وأخذ معانيها من كتب علماء نذكر أسماءهم، ولم يأخذ من غيرها. لا يراجعها عالم قبل نشرها، لكن برنامجًا يتحقق أن كل نص منقول
      موجود في كتابه بحروفه، ويتحقق ذكاءٌ اصطناعي آخر أن النص المنقول تحت كل جملة يقول ما تقوله الجملة.
    </p>
    <p class="wl-p wl-vs">{AI_DIFFERENCE}</p>

    <figure class="wl-card" aria-label="مثال: جملة من الشرح، وتحتها نصوص الكتب التي أُخذت منها">
      <p class="para">
        {#if sample}<span class="s"><QText text={sample.text} /></span>{/if}
      </p>
      {#each quotes as quote, i (i)}
        <blockquote class="quote">{quote.text}</blockquote>
        <p class="src">
          <b>{quote.name}</b>{quote.where ? `، ${quote.where}` : ''}
        </p>
      {/each}
    </figure>

    <p class="wl-p">اضغط أي جملة في الشرح لترى نصوص الكتب التي أُخذت منها بحروفها، مع اسم كل كتاب ومكان النص فيه.</p>
    <p class="wl-books">
      والشرح مأخوذ من كتب تفسير معروفة: تفسير الطبري، وتفسير ابن كثير من كتاب «اليسير في اختصار تفسير ابن كثير»، وتفسير السعدي، وتفسير ابن عثيمين، و«التفسير
      الميسر»، و«المختصر في تفسير القرآن الكريم»، وكتاب الشنقيطي «دفع إيهام الاضطراب عن آيات الكتاب». ومن كتب في معاني الكلمات، وفي الحوادث التي نزلت الآيات
      بسببها، وفي تعريف المصطلحات. ومن كتب فاضل السامرائي يُؤخذ ما يخص اختيار الألفاظ وحده.
    </p>
    <a class="more" href="/method#books">اعرض الكتب كلها</a>

    <div class="wl-actions">
      <a class="btn primary" href="/">ابدأ القراءة</a>
      <a class="btn text" href="/method">كيف كُتب الشرح</a>
    </div>
    <p class="sr-only">الخطوة ٢ من ٢</p>
    <p class="wl-step" aria-hidden="true"><i></i><i class="on"></i></p>
  {/if}
</main>

<style>
  .welcome {
    display: flex;
    flex-direction: column;
    max-inline-size: 520px;
    min-block-size: 100dvh;
    margin-inline: auto;
    padding: 40px 24px calc(32px + var(--safe-bottom));
  }
  .wl-mark :global(svg) {
    display: block;
    block-size: 64px;
    inline-size: auto;
  }
  .wl-dots {
    margin-block-start: 12px;
    max-inline-size: 34em;
    font-size: calc(0.8125rem * var(--r));
    line-height: 1.75;
    color: var(--ink-2);
  }
  .wl-src {
    display: block;
    margin-block-start: 2px;
  }
  .wl-h {
    margin-block-start: 20px;
    font-size: calc(1.625rem * var(--r));
    line-height: 1.5;
    font-weight: 700;
    text-wrap: balance;
  }
  .wl-p {
    margin-block-start: 10px;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.8;
    color: var(--ink-2);
  }
  .wl-p.ink {
    color: var(--ink);
  }

  /* the picture of a verse page in three numbered parts; each keeps its room before its words arrive */
  .wl-page {
    margin-block-start: 18px;
    padding: 10px 14px 12px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
    container-type: inline-size;
  }
  .wl-page ol > li {
    display: grid;
    grid-template-columns: 22px minmax(0, 1fr);
    gap: 8px;
    align-items: start;
    padding-block: 6px;
  }
  .wl-page ol > li + li {
    border-block-start: 1px solid var(--line);
  }
  .wl-n,
  .wl-page figcaption b {
    display: grid;
    place-items: center;
    border-radius: var(--r-s);
    box-shadow: inset 0 0 0 1px var(--line-strong);
    font-weight: 700;
    color: var(--ink-2);
  }
  .wl-n {
    inline-size: 22px;
    block-size: 22px;
    margin-block-start: 4px;
    font-size: 0.75rem;
  }
  .verse-part {
    min-block-size: 6.5rem;
  }
  .wl-verse {
    font-family: var(--quran);
    font-size: min(calc(1.625rem * var(--q)), 100cqi / 8);
    line-height: 2.1;
    word-spacing: var(--q-space);
  }
  .hw-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px;
    padding-block-end: 2px;
  }
  .hw-h {
    font-size: calc(0.8125rem * var(--r));
    color: var(--ink-2);
  }
  .hwb {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    min-block-size: 36px;
    padding: 2px 8px;
    border-radius: 8px;
    box-shadow: inset 0 0 0 1px var(--line);
    font-family: var(--quran);
    font-size: min(calc(1.125rem * var(--q)), 100cqi / 8);
    line-height: 1.5;
    word-spacing: var(--q-space);
  }
  .hwb::before,
  .hwdot {
    content: '';
    inline-size: 6px;
    block-size: 6px;
    border-radius: 50%;
    background: var(--red);
    flex: none;
  }
  .wl-sum {
    min-block-size: 3.6em;
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.85;
  }
  .wl-qs {
    min-block-size: 3.4em;
  }
  .wl-qs li {
    display: flex;
    align-items: center;
    gap: 6px;
    padding-block: 3px;
    font-size: calc(0.875rem * var(--r));
    font-weight: 600;
    line-height: 1.6;
  }
  .wl-qs li + li {
    border-block-start: 1px dashed var(--line);
  }
  .wl-q {
    flex: 1;
    min-inline-size: 0;
  }
  .wl-qs :global(svg) {
    flex: none;
    inline-size: 16px;
    block-size: 16px;
    color: var(--ink-2);
  }
  .wl-qs :global(.quran) {
    font-weight: 400;
  }
  .wl-page figcaption {
    display: flex;
    flex-wrap: wrap;
    gap: 2px 14px;
    margin-block-start: 8px;
    padding-block-start: 8px;
    border-block-start: 1px solid var(--line);
    font-size: calc(0.8125rem * var(--r));
    color: var(--ink-2);
  }
  .wl-page figcaption b {
    display: inline-grid;
    inline-size: 18px;
    block-size: 18px;
    margin-inline-end: 4px;
    font-size: 0.6875rem;
  }

  .wl-list {
    margin-block-start: 14px;
  }
  .wl-list li {
    display: flex;
    gap: 14px;
    align-items: flex-start;
    padding-block: 10px;
    font-size: calc(1rem * var(--r));
    line-height: 1.7;
  }
  .wl-list li + li {
    border-block-start: 1px solid var(--line);
  }
  .wl-ic {
    display: grid;
    place-items: center;
    flex: none;
    inline-size: 24px;
    margin-block-start: 4px;
  }
  .hwdot {
    display: block;
    margin-block-start: 8px;
  }
  /* five spaces under the red dotted line: the mark itself, with no word to read */
  .dots {
    cursor: default;
  }
  .dots::before {
    content: '\00a0\00a0\00a0\00a0\00a0';
  }
  .udot {
    display: block;
    inline-size: 14px;
    block-size: 14px;
    border-radius: 50%;
    background: var(--ink);
  }

  .wl-card {
    margin-block-start: 18px;
    padding: 16px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .para {
    min-block-size: 3.8em;
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.9;
  }
  .s {
    border-radius: 3px;
    background: var(--wash);
    -webkit-box-decoration-break: clone;
    box-decoration-break: clone;
  }
  .quote {
    margin-block-start: 12px;
    padding-inline-start: 14px;
    border-inline-start: 2px solid var(--red);
    font-family: var(--read);
    font-size: calc(1rem * var(--r));
    line-height: 2;
  }
  .src {
    margin-block-start: 6px;
    padding-inline-start: 16px;
    font-size: calc(0.875rem * var(--r));
    line-height: 1.6;
  }
  .wl-books {
    margin-block-start: 14px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.8;
    color: var(--ink-2);
  }
  .more {
    align-self: flex-start;
  }

  .wl-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-block-start: auto;
    padding-block-start: 28px;
  }
  .wl-actions .primary {
    flex: 1;
  }
  .wl-step {
    display: flex;
    justify-content: center;
    gap: 6px;
    margin-block-start: 18px;
  }
  .wl-step i {
    inline-size: 14px;
    block-size: 4px;
    border-radius: 2px;
    background: var(--line-strong);
  }
  .wl-step i.on {
    inline-size: 28px;
    background: var(--ink);
  }
  /* the halves stay whole where they fit; on a narrow or zoomed phone they wrap like any heading */
  @media (max-width: 19.9rem) {
    .wl-h .nw {
      white-space: normal;
    }
  }
  @media (min-width: 700px) {
    .welcome {
      min-block-size: auto;
      padding-block-start: 96px;
    }
  }
  @media (forced-colors: active) {
    .hwb::before,
    .hwdot,
    .udot {
      background: CanvasText;
      forced-color-adjust: none;
    }
  }
</style>
