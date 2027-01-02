<script lang="ts">
  // The explanation after the summary (D68 order, design A): the summary's source line, the who/what lines (Who.svelte),
  // «في هذه الآية» with the reading time, the bar of the list the reader came from («من قائمة …»), «تفصيل المعاني»,
  // «ما استنبطه العلماء من الآية», «ما قاله العلماء في ألفاظ الآية» (with the other verses' comparisons of this one), «معاني الكلمات», «آيات في
  // معناها», and last the lists the verse is in. Drawn a frame after the top of the page, and loaded then too, so they
  // cost the first frame and the first load nothing; the verse's lists come with them (ex.lists, Explanation.svelte).
  import { goto } from '$app/navigation';
  import { page } from '$app/state';
  import { onMount } from 'svelte';
  import { CARD_LISTS, IN_LISTS, LIST_NEXT, LIST_PREV } from '../content/labels.ts';
  import type { VersePlace } from '../content/lists.ts';
  import { bookName } from '../content/titles.ts';
  import Heading from '../fihris/Heading.svelte';
  import { peekSurah } from '../quran/data.ts';
  import { parseKey, surahInfo } from '../quran/surahs.ts';
  import { repoUrl, siteUrl } from '../config.ts';
  import { afterPaint } from '../ready.ts';
  import { ar, minutesCount, verseRef } from '../text/arabic.ts';
  import { done } from '../user/progress.svelte.ts';
  import { initFolds, jump, questionIds, setAll } from './fold.ts';
  import { glance, HEADINGS, minutes, versePart } from './glance.ts';
  import { groupHardWords } from './glosses.ts';
  import { andList } from '../text/lists.ts';
  import { pointSentences } from './point.ts';
  import Points from './Points.svelte';
  import Prose from './Prose.svelte';
  import SrcLine from './SrcLine.svelte';
  import type { Explain } from './state.svelte.ts';
  import Who from './Who.svelte';

  let { ex }: { ex: Explain } = $props();
  // svelte-ignore state_referenced_locally
  const c = ex.content!;
  const notes = c.connections.verses.flatMap((l) => (l.note ? [l.note] : []));
  const glanced = glance(c);
  const reading = minutes([...(c.connections.previous ?? []), ...c.summary, ...[...c.points, ...c.lessons, ...c.eloquence].flatMap(pointSentences)]);
  const words = groupHardWords(c.hardWords).map((g) => Object.assign(g, { dk: quoted(ex.s, ex.a, g.words) }));
  /** the related verses shown before «اعرض الـN الباقية» */
  const SHOW = 5;
  let allLinks = $state(false);

  // svelte-ignore state_referenced_locally
  initFolds(ex);
  // svelte-ignore state_referenced_locally
  const ids = questionIds(ex);
  const anyClosed = $derived(ids.some((id) => !ex.opened[id]));

  // ---------- the lists (content/lists.ts) ----------
  // svelte-ignore state_referenced_locally
  const places = ex.lists?.lists ?? [];
  /** the list and group the reader came from (?l=call&g=0, from «فهرس»), when this verse is in it */
  const from = $derived.by(() => {
    const p = page.url.searchParams;
    const id = p.get('l');
    const g = Number(p.get('g') ?? 0);
    return places.find((x) => x.id === id && x.group === g) ?? null;
  });
  const cardList = (x: VersePlace) => (CARD_LISTS as readonly string[]).includes(x.id);
  /** a list's page in «فهرس», at its group */
  /** a mistake in this verse's explanation, reported on the code's public page (the form content-mistake.yml), with
   *  the verse already filled in: no person reviews the explanation before it is published (the method page), so a
   *  reader who sees a mistake is told where to say so. GitHub needs an account, and the line says so. */
  const reportHref = $derived(
    `${repoUrl}/issues/new?${new URLSearchParams({
      template: 'content-mistake.yml',
      title: `[خطأ] سورة ${surahInfo(ex.s).name} الآية ${ar(ex.a)}`,
      verse: `${surahInfo(ex.s).name} ${ar(ex.a)} (${siteUrl}/${ex.s}/${ex.a})`,
    })}`,
  );
  const listHref = (x: VersePlace) => `/fihris?by=${cardList(x) ? 'cards' : 'list'}&l=${x.id}&g=${x.group}`;
  /** a verse of the same list, keeping the list in the address */
  const stepHref = (key: string, x: VersePlace) => {
    const { s, a } = parseKey(key);
    return `/${s}/${a}?l=${x.id}&g=${x.group}`;
  };
  /** «هذه الآية في قوائم الفهرس:»: each list once (by its name), a card's group by its own title (a story, a place) */
  const inLists = places.filter((x, i) => cardList(x) || places.findIndex((y) => y.id === x.id) === i);
  /** the other verses' similar-wording points on this one, where it has none of its own (spec §4.7) */
  // svelte-ignore state_referenced_locally
  const back = ex.lists?.back ?? [];
  /** al-Samarra'i by his card's full name; the book is in the point's source line */
  const samarrai = $derived(ex.people?.byId.get('samarrai')?.full ?? 'فاضل صالح السامرائي');
  const otherVerse = (key: string) => {
    const { s, a } = parseKey(key);
    return `الآية ${ar(a)} من سورة ${surahInfo(s).name}`;
  };

  onMount(() => {
    // a link to a question (/2/30#p5, from «الفهرس» or «تابع القراءة»): open it and go there
    const id = decodeURIComponent(location.hash.slice(1));
    if (/^[ple]\d+$/.test(id)) void jump(ex, id);
    void afterPaint().then(() => (ex.rest = true));
  });

  function quoted(s: number, a: number, [first, last]: [number, number]): string {
    const v = peekSurah(s)?.verses[a - 1];
    return v
      ? v.words
          .filter((w) => !w.end && w.p >= first && w.p <= last)
          .map((w) => w.dk.replace(/\u06de\s*/g, ''))
          .join(' ')
      : '';
  }
  function go(e: MouseEvent, id: string) {
    e.preventDefault();
    void jump(ex, id);
  }
  function open(e: MouseEvent, s: number, a: number, hash = '') {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    void goto(`/${s}/${a}${hash}`, { reset: false, state: { ...page.state, opener: undefined, from: verseRef(ex.s, ex.a) } });
  }
</script>

<SrcLine q="الخلاصة" groups={[{ sentences: c.summary }]} />

<Who {ex} />

<nav class="glance" aria-label="في هذه الآية">
  <span class="glance-h">في هذه الآية:</span>
  {#each glanced.counts as it, i (i)}<span class="item">
      <a class="jump" href="#{it.target}" onclick={(e) => go(e, it.target)}>{it.text}</a>{#if it.aside}<span class="aside">{` (${it.aside})`}</span>{/if}
    </span><span class="sep">{' · '}</span>{/each}{#each glanced.tags as it, i (i)}<a class="jump" href="#{it.target}" onclick={(e) => go(e, it.target)}>
      {it.text}
    </a><span class="sep">{' · '}</span>{/each}<span class="aside">نحو {minutesCount(reading)}</span>
</nav>

{#if from}
  <!-- the list the reader came from: where this verse stands in it, and its verses before and after -->
  <nav class="lbar" aria-label="من قائمة «{from.name}»">
    <p class="lb-t">
      من قائمة <a href={listHref(from)}>«{from.name}»</a>{#if from.title && !cardList(from)}<span class="sep">{' · '}</span><Heading
          q={from.title}
        />{/if}{#if from.title && cardList(from)}<span class="sep">{' · '}</span>{from.title}{/if}
    </p>
    <div class="lb-row">
      <span class="lb-n">{ar(from.i)} من {ar(from.n)}</span>
      {#if from.prev}
        {const v = $derived(parseKey(from.prev))}
        <a class="lb-step" href={stepHref(from.prev, from)} rel="prev">{LIST_PREV}<span class="sr-only"> في القائمة: {verseRef(v.s, v.a)}</span></a>
      {/if}
      {#if from.next}
        {const v = $derived(parseKey(from.next))}
        <a class="lb-step" href={stepHref(from.next, from)} rel="next">{LIST_NEXT}<span class="sr-only"> في القائمة: {verseRef(v.s, v.a)}</span></a>
      {/if}
    </div>
  </nav>
{/if}

{#if c.points.length}
  <section class="sec" aria-labelledby="h-points">
    <div class="sec-hw">
      <h2 class="sec-h" id="h-points" tabindex="-1">{HEADINGS.points}</h2>
      {#if ids.length > 1}
        <button type="button" class="fold-all" aria-expanded={!anyClosed} onclick={() => setAll(ex, anyClosed)}>{anyClosed ? 'افتح الكل' : 'أغلق الكل'}</button>
      {/if}
    </div>
    <Points list={c.points} prefix="p" />
  </section>
{/if}

{#if c.lessons.length}
  <section class="sec defer-layout" aria-labelledby="h-lessons">
    <div class="sec-hw"><h2 class="sec-h" id="h-lessons" tabindex="-1">{HEADINGS.lessons}</h2></div>
    <Points list={c.lessons} prefix="l" />
  </section>
{/if}

{#if c.eloquence.length || back.length}
  <section class="sec defer-layout" aria-labelledby="h-eloquence">
    <div class="sec-hw"><h2 class="sec-h" id="h-eloquence" tabindex="-1">{HEADINGS.eloquence}</h2></div>
    <p class="sec-sub">ما ذكره العلماء في اختيار كلمات الآية وترتيبها، وما يضيفه ذلك إلى المعنى.</p>
    {#if c.eloquence.length}<Points list={c.eloquence} prefix="e" />{/if}
    {#if back.length}
      <!-- another verse's comparison of this one with it (al-Samarra'i), where this verse has no point of its own on the
           pair: a line that goes to that point -->
      <ul class="back">
        {#each back as b, i (i)}
          {const v = $derived(parseKey(b.from))}
          <li>
            <a class="wl" href="/{v.s}/{v.a}#{b.point}" onclick={(e) => open(e, v.s, v.a, `#${b.point}`)}>
              قارن {samarrai} بين لفظ هذه الآية ولفظ {otherVerse(b.from)}<span class="arr" aria-hidden="true">{' ←'}</span>
            </a>
          </li>
        {/each}
      </ul>
    {/if}
  </section>
{/if}

{#if words.length}
  <section class="sec defer-layout" aria-labelledby="h-words">
    <div class="sec-hw"><h2 class="sec-h" id="h-words" tabindex="-1">معاني الكلمات</h2></div>
    <p class="sec-sub">من كتب معاني الكلمات، بحروفها.</p>
    <dl class="wordlist">
      {#each words as g, i (i)}
        <div class="wd">
          <dt lang="ar">{g.dk}</dt>
          {#each g.glosses as gl, j (j)}<dd>
              <span class="gloss">{gl.gloss}</span><span class="by">{andList(gl.books.map((b) => bookName(b)))}</span>
            </dd>{/each}
        </div>
      {/each}
    </dl>
  </section>
{/if}

{#if c.connections.verses.length}
  <section class={['sec', 'links', 'defer-layout', { all: allLinks }]} aria-labelledby="h-links">
    <div class="sec-hw"><h2 class="sec-h" id="h-links" tabindex="-1">آيات استشهد بها العلماء</h2></div>
    <ul>
      {#each c.connections.verses as link, i (i)}
        {const [ls, la] = $derived(link.key.split(':').map(Number) as [number, number])}
        {const shown = $derived(versePart(peekSurah(ls)?.verses[la - 1]?.words ?? []))}
        {const end = $derived(peekSurah(ls)?.verses[la - 1]?.words.find((w) => w.end)?.dk ?? '')}
        <li class={{ later: i >= SHOW }}>
          <a class="link-row" href="/{ls}/{la}" onclick={(e) => open(e, ls, la)}>
            <span class="link-ref">
              {#if done.has(link.key)}<i class="mk" aria-hidden="true"></i>{/if}{shown.part
                ? `${surahInfo(ls).name}، من الآية ${ar(la)}`
                : verseRef(ls, la)}{#if done.has(link.key)}<span class="mk-l"><span class="sr-only">، </span>مفهومة</span>{/if}
            </span>
            <span class="link-verse" lang="ar">
              {#if shown.part}<span class="orn">﴿</span>{shown.words.map((w) => w.dk.replace(/\u06de\s*/g, '')).join(' ')}<span class="orn">﴾</span> …{:else}{shown.words
                  .map((w) => w.dk)
                  .join(' ')}
                {end}{/if}
            </span>
          </a>
          {#if link.note}<div class="link-note"><Prose list={[link.note]} /></div>{/if}
        </li>
      {/each}
    </ul>
    {#if c.connections.verses.length > SHOW && !allLinks}
      <button type="button" class="more" onclick={() => (allLinks = true)}>اعرض الـ{ar(c.connections.verses.length - SHOW)} الباقية</button>
    {/if}
    {#if notes.length}<SrcLine q="آيات استشهد بها العلماء" groups={[{ sentences: notes }]} />{/if}
  </section>
{/if}

{#if inLists.length}
  <nav class="inlists" aria-label="قوائم الفهرس التي فيها هذه الآية">
    <span class="il-h">{IN_LISTS}</span>
    {#each inLists as x, i (i)}{#if i}<span class="sep">{' · '}</span>{/if}<a class="jump" href={listHref(x)}>
        {#if cardList(x) && x.title}{x.title}{:else}{x.name}{/if}
      </a>{/each}
  </nav>
{/if}

<p class="report">
  رأيت في شرح هذه الآية خطأً، أو جملةً لا تقولها نصوص كتبها؟ <a class="jump" href={reportHref} rel="noopener">أبلغ عنه</a>
  <span class="aside">(في موقع GitHub، ويحتاج حسابًا فيه)</span>
</p>

<style>
  .glance {
    margin-block-start: 18px;
    padding-block: 12px;
    border-block: 1px solid var(--line);
    font-size: calc(0.9375rem * var(--r));
    line-height: 2;
  }
  .glance-h {
    color: var(--ink-2);
  }
  .sep {
    color: var(--line-strong);
  }
  .jump {
    display: inline-block;
    padding: 8px 2px;
    margin: -8px -2px;
    font-weight: 600;
    text-decoration: underline 1px var(--ink-2);
    text-underline-offset: 6px;
  }
  .aside {
    color: var(--ink-2);
  }
  .sec {
    margin-block-start: 36px;
    scroll-margin-block-start: calc(var(--bar) + 8px);
    --defer-size: 16rem;
  }
  /* a section opens under a rule in the ink, its title well above the questions' size (17 px), so where one section
     ends and the next begins shows at a glance, even in a long list of folded questions */
  .sec-hw {
    display: flex;
    align-items: center;
    gap: 8px;
    padding-block-start: 12px;
    border-block-start: 2px solid var(--ink);
  }
  .sec-h {
    flex: 1;
    min-inline-size: 0;
    font-size: calc(1.5rem * var(--r));
    font-weight: 700;
    line-height: 1.4;
    outline: none;
  }
  .sec-hw + :global(.pt),
  .sec-sub + :global(.pt) {
    margin-block-start: 10px;
  }
  .sec-sub {
    margin-block-start: 2px;
    font-size: calc(0.875rem * var(--r));
    color: var(--ink-2);
  }
  .fold-all {
    flex: none;
    min-block-size: 44px;
    padding-inline: 8px;
    font-size: calc(0.875rem * var(--r));
    font-weight: 600;
    color: var(--ink);
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
  .wordlist {
    margin-block-start: 10px;
  }
  .wd {
    padding-block: 12px;
    border-block-start: 1px solid var(--line);
  }
  .wd dt {
    font-family: var(--quran);
    font-size: min(calc(1.5625rem * var(--q)), 100cqi / 5.2);
    line-height: 2;
    word-spacing: var(--q-space);
  }
  .wd dd {
    font-family: var(--read);
    font-size: calc(1.125rem * var(--r));
    line-height: 2;
  }
  .by {
    font-family: var(--ui);
    font-size: calc(0.8125rem * var(--r));
    color: var(--ink-2);
    margin-inline-start: 8px;
  }
  .links ul {
    margin-block-start: 10px;
  }
  .links li {
    border-block-start: 1px solid var(--line);
  }
  .links li.later {
    display: none;
  }
  .links.all li.later {
    display: block;
  }
  .link-row {
    display: block;
    padding-block: 12px 6px;
    border-radius: var(--r-s);
    text-decoration: none;
  }
  @media (hover: hover) {
    .link-row:hover {
      background: var(--wash);
    }
  }
  .link-row:active {
    background: var(--wash);
  }
  .link-ref {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 8px;
    font-size: calc(0.875rem * var(--r));
    font-weight: 600;
    color: var(--ink-2);
  }
  .link-verse {
    display: block;
    margin-block-start: 2px;
    font-family: var(--quran);
    font-size: min(calc(1.3125rem * var(--q)), 100cqi / 5.2);
    line-height: 2.05;
    word-spacing: var(--q-space);
  }
  .orn {
    color: var(--ink);
  }
  .link-note {
    margin-block-end: 12px;
  }
  /* the bar of the list the reader came from: ruled like «في هذه الآية», its steps as the page's other links */
  .lbar {
    margin-block-start: 14px;
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: var(--r-m);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.8;
  }
  .lb-t a {
    font-weight: 600;
    text-decoration: underline 1px var(--ink-2);
    text-underline-offset: 6px;
  }
  .lb-row {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px 16px;
  }
  .lb-n {
    flex: 1;
    min-inline-size: max-content;
    color: var(--ink-2);
  }
  .lb-step {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    padding-inline: 4px;
    font-weight: 600;
    text-decoration: underline 1px var(--ink-2);
    text-underline-offset: 6px;
  }
  /* other verses' comparisons with this one: plain lines after the section's points */
  .back {
    margin-block-start: 12px;
    padding-block-start: 10px;
    border-block-start: 1px solid var(--line);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.9;
  }
  .back li + li {
    margin-block-start: 6px;
  }
  .wl {
    padding-block: 8px;
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 6px;
  }
  .arr {
    color: var(--ink-2);
  }
  /* the lists the verse is in, at the end of the explanation */
  .inlists {
    margin-block-start: 36px;
    padding-block: 12px;
    border-block: 1px solid var(--line);
    font-size: calc(0.9375rem * var(--r));
    line-height: 2;
  }
  .il-h {
    color: var(--ink-2);
    margin-inline-end: 4px;
  }
  /* where to report a mistake, after everything else */
  .report {
    margin-block-start: 24px;
    font-size: calc(0.9375rem * var(--r));
    line-height: 2;
    color: var(--ink-2);
  }
  .more {
    display: inline-flex;
    align-items: center;
    min-block-size: 44px;
    margin-block-start: 4px;
    padding-inline: 2px;
    font-size: calc(0.9375rem * var(--r));
    font-weight: 600;
    text-decoration: underline 1px var(--line-strong);
    text-underline-offset: 5px;
  }
</style>
