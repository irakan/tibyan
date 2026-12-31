<script lang="ts">
  // Settings (spec «Other screens», design A): the look (theme, the two text sizes, the view, tajweed colours), the
  // explanation, recitation, offline use, and progress (save to a file, restore from one, clear it), then the ways to
  // the method and «كيف يعمل تبيان». Each choice is a row of buttons that says its state.
  import { appName, appNamePlain, releasedSurahs } from '#lib/config.ts';
  import { AI_LINE } from '#lib/content/ai-line.ts';
  import { onMount } from 'svelte';
  import { player } from '#lib/audio/player.svelte.ts';
  import AppBar from '#lib/components/AppBar.svelte';
  import Icon from '#lib/components/Icon.svelte';
  import Sheet from '#lib/components/Sheet.svelte';
  import { SCALES, settings, SPEEDS, type Theme } from '#lib/settings.svelte.ts';
  import { install, isApple, promptInstall, startInstall } from '#lib/install.svelte.ts';
  import { ar, versesCount } from '#lib/text/arabic.ts';
  import { loadSurah } from '#lib/quran/data.ts';
  import { versesThrough } from '#lib/quran/surahs.ts';
  import { dkWords } from '#lib/quran/render.ts';
  import type { Verse } from '#lib/quran/types.ts';
  import { clearDone, done, loadUser } from '#lib/user/progress.svelte.ts';

  let sample = $state<Verse | null>(null);
  let message = $state('');
  let file: HTMLInputElement;

  /** Offline use: the service worker installed (ready), installing (saving), or not, e.g. for lack of space. */
  let offline = $state<'ready' | 'saving' | 'not'>('saving');
  let full = $state(false);
  /** iPhone or iPad: installing is Safari's, so Settings gives its steps (set on mount: the server knows no device) */
  let apple = $state(false);

  let looks = 0;
  async function checkOffline(): Promise<void> {
    const reg = await navigator.serviceWorker?.getRegistration();
    // the app registers its worker once the page is idle: until then (10 s at most) it is still to come, not missing
    if (!reg && navigator.serviceWorker && looks++ < 10) {
      setTimeout(() => void checkOffline(), 1000);
      return;
    }
    const worker = reg?.installing ?? reg?.waiting;
    if (worker) worker.addEventListener('statechange', () => void checkOffline(), { once: true });
    offline = reg?.active ? 'ready' : worker ? 'saving' : 'not';
    if (offline !== 'not') return;
    const est = await navigator.storage?.estimate?.().catch(() => null);
    full ||= !!est?.quota && est.quota - (est.usage ?? 0) < 10e6;
  }

  /** Asks the browser to install the worker again (it also tries at every visit). */
  async function retryOffline(): Promise<void> {
    offline = 'saving';
    await navigator.serviceWorker?.register('/service-worker.js', { type: 'module' }).catch(() => null);
    await checkOffline();
  }

  let clearing = $state(false);
  async function clearNow() {
    try {
      await clearDone();
      message = 'مُسح التقدّم.';
    } catch (err) {
      message = err instanceof Error ? err.message : 'تعذّر مسح التقدّم.';
    }
    clearing = false;
  }

  onMount(() => {
    startInstall();
    apple = isApple();
    void loadUser();
    void player.loadReciters();
    void loadSurah(1).then((s) => (sample = s.verses[1] ?? null));
    // a worker that could not install says why (service-worker/index.ts)
    navigator.serviceWorker?.addEventListener('message', (e: MessageEvent<{ type?: string; full?: boolean }>) => {
      if (e.data?.type !== 'install-failed') return;
      full ||= !!e.data.full;
      void checkOffline();
    });
    navigator.serviceWorker?.startMessages();
    // the app registers its worker once the page has loaded
    if (document.readyState === 'complete') void checkOffline();
    else addEventListener('load', () => setTimeout(checkOffline, 100), { once: true });
  });

  const themes: [Theme, string][] = [
    ['system', 'حسب الجهاز'],
    ['light', 'فاتح'],
    ['dark', 'داكن'],
  ];
  const pct = (n: number) => `${ar(Math.round(n * 100))}٪`;
  const speedLabel = (v: number) =>
    `${String(v)
      .replace('.', '٫')
      .replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!)}×`;

  async function exportData() {
    const [{ db }, { makeBackup }, { readPosition }] = await Promise.all([
      import('#lib/user/db.ts'),
      import('#lib/user/backup.ts'),
      import('#lib/user/position.ts'),
    ]);
    const backup = makeBackup(await db.done.toArray(), await db.bookmarks.toArray(), readPosition(), { ...settings });
    const url = URL.createObjectURL(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `tibyan-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    message = 'حُفظت نسخة من تقدّمك في ملف.';
  }

  async function importData(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const [{ db }, backup, progress, pos] = await Promise.all([
        import('#lib/user/db.ts'),
        import('#lib/user/backup.ts'),
        import('#lib/user/progress.svelte.ts'),
        import('#lib/user/position.ts'),
      ]);
      const data = backup.parseBackup(JSON.parse(await f.text()));
      const doneNew = backup.newer(await db.done.toArray(), data.done);
      const marksNew = backup.newer(await db.bookmarks.toArray(), data.bookmarks);
      await db.done.bulkPut(doneNew);
      await db.bookmarks.bulkPut(marksNew);
      for (const m of doneNew) {
        if (m.deleted) progress.done.delete(m.key);
        else progress.done.set(m.key, m.updatedAt);
      }
      for (const m of marksNew) {
        if (m.deleted) progress.bookmarks.delete(m.key);
        else progress.bookmarks.set(m.key, m.updatedAt);
      }
      const current = pos.readPosition();
      if (data.position && (!current || current.at < data.position.at)) pos.writePosition(data.position);
      Object.assign(settings, backup.mergedSettings({ ...settings }, data.settings));
      message =
        `استُرجع تقدّمك من الملف: أُضيف ما لم يكن على هذا الجهاز، أو كان أحدث مما عليه (${ar(doneNew.length)} من الآيات المفهومة، و${ar(marksNew.length)} من الآيات المحفوظة).` +
        (data.skipped ? ` وتُرك من الملف ما لا يُقرأ (${ar(data.skipped)}).` : '');
    } catch (err) {
      message = err instanceof SyntaxError ? 'تعذّرت قراءة الملف.' : err instanceof Error ? err.message : 'تعذّر استرجاع التقدّم من الملف.';
    }
    file.value = '';
  }
</script>

<svelte:head><title>الإعدادات · {appName}</title></svelte:head>

<AppBar back={{ href: '/', label: 'الرئيسية' }} title="الإعدادات" />

<main id="main" class="settings">
  <h1>الإعدادات</h1>

  {#snippet seg(label: string, options: [string, string][], current: string, pick: (v: string) => void)}
    <div class="seg full" role="group" aria-label={label}>
      {#each options as [value, text] (value)}<button type="button" aria-pressed={current === value} onclick={() => pick(value)}>{text}</button>{/each}
    </div>
  {/snippet}

  <section class="set" aria-labelledby="s-theme">
    <h2 id="s-theme">المظهر</h2>
    {@render seg('المظهر', themes, settings.theme, (v) => (settings.theme = v as Theme))}
  </section>

  {#snippet size(key: 'scale' | 'quranScale', label: string)}
    {const at = $derived(Math.max(0, SCALES.indexOf(settings[key] as (typeof SCALES)[number])))}
    <section class="set" aria-labelledby="s-{key}">
      <h2 id="s-{key}">{label}</h2>
      <div class="set-box">
        {#if key === 'quranScale'}
          <p class="sample quran" aria-hidden="true">{sample ? dkWords(sample) : ''}</p>
        {:else}
          <p class="sample text" aria-hidden="true">{AI_LINE}</p>
        {/if}
        <div class="stepper">
          <button type="button" class="btn sm" aria-label="أصغر: {label}" disabled={at === 0} onclick={() => (settings[key] = SCALES[at - 1]!)}>أصغر</button>
          <span class="dots" aria-hidden="true">
            {#each SCALES as _, i (i)}<i class={{ on: i === at }} style:block-size="{6 + i * 2}px"></i>{/each}
          </span>
          <button type="button" class="btn sm" aria-label="أكبر: {label}" disabled={at === SCALES.length - 1} onclick={() => (settings[key] = SCALES[at + 1]!)}>
            أكبر
          </button>
          <output class="pc" aria-live="polite">{pct(settings[key])}</output>
        </div>
      </div>
    </section>
  {/snippet}
  {@render size('quranScale', 'حجم خط القرآن')}
  {@render size('scale', 'حجم خط الشرح')}

  <section class="set" aria-labelledby="s-view">
    <h2 id="s-view">طريقة العرض</h2>
    {@render seg(
      'طريقة العرض',
      [
        ['flow', 'آيةً بعد آية'],
        ['page', 'صفحات المصحف'],
      ],
      settings.view,
      (v) => (settings.view = v as 'flow' | 'page'),
    )}
  </section>

  <section class="set" aria-labelledby="s-tajweed">
    <h2 id="s-tajweed">ألوان التجويد</h2>
    {@render seg(
      'ألوان التجويد',
      [
        ['1', 'تظهر'],
        ['0', 'لا تظهر'],
      ],
      settings.tajweed ? '1' : '0',
      (v) => (settings.tajweed = v === '1'),
    )}
    <p class="note">في صفحات المصحف. دونها تُعرض الصفحات بلون واحد، كمصحف المدينة المعتاد.</p>
  </section>

  <section class="set" aria-labelledby="s-open">
    <h2 id="s-open">الشرح</h2>
    <label class="check">
      <span class="grow">افتح الكل دائمًا<small>تُعرض أجوبة الأسئلة في الآيات الطويلة مفتوحةً كلها، لا الأسئلة وحدها</small></span>
      <input type="checkbox" checked={settings.openAll} onchange={(e) => (settings.openAll = e.currentTarget.checked)} />
    </label>
  </section>

  <section class="set" aria-labelledby="s-recite">
    <h2 id="s-recite">التلاوة</h2>
    <label class="field select">
      <span class="lbl">القارئ</span>
      <select onchange={(e) => void player.setReciter(Number(e.currentTarget.value))}>
        {#each player.reciters as r (r.id)}<option value={String(r.id)} selected={r.id === settings.reciter}>{r.name}</option>{/each}
      </select>
      <Icon name="down" />
    </label>
    <h3 class="sub" id="s-speed">السرعة</h3>
    <div class="seg full" role="group" aria-labelledby="s-speed">
      {#each SPEEDS as v (v)}<button type="button" aria-pressed={settings.speed === v} onclick={() => player.setSpeed(v)}>{speedLabel(v)}</button>{/each}
    </div>
    <label class="check">
      <span class="grow">متابعة التلاوة<small>يتحرك النص وتُقلَّب الصفحات مع التلاوة</small></span>
      <input type="checkbox" checked={settings.follow} onchange={(e) => (settings.follow = e.currentTarget.checked)} />
    </label>
  </section>

  <section class="set" aria-labelledby="s-install">
    <h2 id="s-install">التطبيق على هاتفك</h2>
    {#if install.installed}
      <p class="note">{appNamePlain} مثبّت على هذا الجهاز.</p>
    {:else if install.event}
      <p class="note">ثبّته على شاشتك الرئيسية ليُفتح كأي تطبيق، بملء الشاشة، ويعمل دون اتصال.</p>
      <div class="btns"><button type="button" class="btn" onclick={promptInstall}>ثبّت التطبيق</button></div>
    {:else if apple}
      <p class="note">في Safari: اضغط زر المشاركة، ثم اختر «إضافة إلى الشاشة الرئيسية».</p>
    {:else}
      <p class="note">من قائمة المتصفح، اختر «تثبيت التطبيق» أو «الإضافة إلى الشاشة الرئيسية» إن وُجد فيها.</p>
    {/if}
  </section>

  <section class="set" aria-labelledby="s-offline">
    <h2 id="s-offline">القراءة دون اتصال</h2>
    <p class="note" role="status">
      {offline === 'ready'
        ? 'التطبيق محفوظ على هذا الجهاز ويعمل دون اتصال، ومعه كل ما فُتح عليه من السور والشروح.'
        : offline === 'saving'
          ? 'جارٍ حفظ التطبيق على هذا الجهاز ليعمل دون اتصال…'
          : `لم يُحفظ التطبيق على هذا الجهاز للعمل دون اتصال${full ? '، لأن مساحة التخزين ممتلئة' : ''}. يعمل مع الاتصال كالمعتاد.`}
    </p>
    {#if offline === 'not'}<div class="btns"><button type="button" class="btn" onclick={retryOffline}>جرّب مرة أخرى</button></div>{/if}
  </section>

  <section class="set" aria-labelledby="s-progress">
    <h2 id="s-progress">تقدّمك</h2>
    <p class="note">
      يُحفظ تقدّمك على هذا الجهاز وحده، فانقله إلى جهاز آخر بملف. تقدّمك حتى الآن: {done.size
        ? `${versesCount(done.size)} من ${ar(versesThrough(releasedSurahs))} آية مشروحة`
        : 'لم تُسجَّل آية بعد'}.
    </p>
    <div class="btns">
      <button type="button" class="btn" onclick={exportData}>احفظ تقدّمك في ملف</button>
      <button type="button" class="btn" onclick={() => file.click()}>استرجع تقدّمك من ملف</button>
      <button type="button" class="btn text" disabled={!done.size} onclick={() => (clearing = true)}>امسح التقدّم</button>
      <input bind:this={file} type="file" accept="application/json,.json" hidden onchange={importData} />
    </div>
    {#if message}<p class="message" role="status">{message}</p>{/if}
  </section>

  <ul class="rows links">
    <li><a class="row" href="/method"><Icon name="method" /><span class="grow">كيف كُتب الشرح</span><Icon name="forward" /></a></li>
    <li><a class="row" href="/welcome"><Icon name="info" /><span class="grow">كيف يعمل {appNamePlain}</span><Icon name="forward" /></a></li>
  </ul>
</main>

<Sheet bind:open={clearing} title="مسح التقدّم">
  <p class="sheet-text">تُمسح «فهمتُها» من كل الآيات ({versesCount(done.size)}). تبقى المفضّلة والإعدادات.</p>
  {#snippet foot()}
    <button type="button" class="btn primary" onclick={clearNow}>امسح</button>
    <button type="button" class="btn" onclick={() => (clearing = false)}>تراجع</button>
  {/snippet}
</Sheet>

<style>
  .settings {
    container-type: inline-size;
    max-inline-size: 600px;
    margin-inline: auto;
    padding: 8px 20px 48px;
  }
  h1 {
    font-size: 1.5rem;
    font-weight: 700;
    line-height: 1.4;
  }
  .set {
    margin-block-start: 26px;
  }
  /* a choice with many options (the speeds) wraps to a second row on a narrow or zoomed screen */
  .settings :global(.seg) {
    flex-wrap: wrap;
  }
  .set h2 {
    margin-block-end: 10px;
    font-size: 0.9375rem;
    font-weight: 700;
  }
  .sub {
    margin-block: 14px 8px;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .note {
    margin-block-start: 8px;
    color: var(--ink-2);
    font-size: 0.9375rem;
    line-height: 1.8;
  }
  .set-box {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding: 10px 14px 8px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .sample.quran {
    font-family: var(--quran);
    font-size: min(calc(1.5625rem * var(--q)), 100cqi / 5.2);
    line-height: 2.1;
    word-spacing: var(--q-space);
  }
  .sample.text {
    font-size: calc(1.0625rem * var(--r));
    line-height: 1.85;
  }
  .stepper {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 6px 10px;
    padding-block-start: 6px;
    border-block-start: 1px solid var(--line);
  }
  .dots {
    display: flex;
    align-items: flex-end;
    gap: 3px;
  }
  .dots i {
    inline-size: 4px;
    border-radius: 1px;
    background: var(--line-strong);
  }
  .dots i.on {
    background: var(--ink);
  }
  .pc {
    color: var(--ink-2);
    font-size: 0.875rem;
  }
  .select {
    position: relative;
  }
  .select .lbl {
    flex: none;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 600;
  }
  .select select {
    flex: 1;
    min-inline-size: 0;
    block-size: 48px;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
    font: inherit;
    appearance: none;
  }
  .select :global(svg) {
    pointer-events: none;
  }
  .check {
    display: flex;
    align-items: center;
    gap: 14px;
    min-block-size: 56px;
    margin-block-start: 12px;
    padding: 10px 14px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
    cursor: pointer;
  }
  .check .grow {
    flex: 1;
    min-inline-size: 0;
    font-weight: 600;
  }
  .check small {
    display: block;
    margin-block-start: 2px;
    color: var(--ink-2);
    font-size: 0.875rem;
    font-weight: 400;
    line-height: 1.7;
  }
  .check input {
    flex: none;
    inline-size: 22px;
    block-size: 22px;
    accent-color: var(--ink);
  }
  .btns {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-block-start: 12px;
  }
  .message {
    margin-block-start: 10px;
    line-height: 1.8;
  }
  .links {
    margin-block-start: 30px;
  }
  .sheet-text {
    padding-inline: 20px;
    line-height: 1.8;
  }
</style>
