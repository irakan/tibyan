<script lang="ts">
  // From 1100 px, beside the flowing text (design A): how much of the surah you have understood, and the questions
  // its introduction answers, each a way into it. Loaded only on a wide screen, after the text.
  import { goto } from '$app/navigation';
  import { onMount } from 'svelte';
  import QText from '../components/QText.svelte';
  import { parseTokens, quranTokens } from '../content/tokens.ts';
  import { loadIntro, loadSurah } from '../quran/data.ts';
  import { releasedSurahs } from '../config.ts';
  import { surahInfo } from '../quran/surahs.ts';
  import { ar } from '../text/arabic.ts';
  import { done, doneBySurah, loadUser } from '../user/progress.svelte.ts';

  let { s }: { s: number } = $props();
  const info = $derived(surahInfo(s));
  const n = $derived(doneBySurah(done.keys()).get(s) ?? 0);
  let questions = $state<string[]>([]);

  async function load(of: number) {
    const intro = await loadIntro(of).catch(() => null);
    const list = intro?.status === 'ready' ? intro.points.map((p) => p.q) : [];
    await Promise.all([...new Set(list.flatMap((q) => quranTokens(parseTokens(q)).map((t) => t.s)))].map((x) => loadSurah(x).catch(() => null)));
    if (of === s) questions = list;
  }
  $effect(() => {
    questions = [];
    void load(s);
  });
  onMount(() => void loadUser());

  function open(e: MouseEvent, href: string) {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
    e.preventDefault();
    void goto(href, { reset: false, state: { fromReader: true } });
  }
</script>

<aside class="side" aria-label="عن سورة {info.name}">
  <p class="label">سورة {info.name}</p>
  {#if s <= releasedSurahs}
    <p class="status">تقدّمك: {ar(n)} من {ar(info.verses)}</p>
    <span class="pbar" aria-hidden="true"><i style:--p="{((n / info.verses) * 100).toFixed(2)}%"></i></span>
  {:else}
    <p class="status not-yet">لم يُعدّ الشرح بعد</p>
  {/if}
  {#if questions.length}
    <h2 class="side-h">عن السورة</h2>
    <ul class="qs">
      {#each questions as q, i (i)}
        <li><a href="/{s}/intro#a{i}" onclick={(e) => open(e, `/${s}/intro#a${i}`)}><QText text={q} /></a></li>
      {/each}
    </ul>
  {/if}
</aside>

<style>
  .side {
    position: sticky;
    inset-block-start: calc(var(--bar) + 16px);
    align-self: start;
    max-block-size: calc(100dvh - var(--bar) - 32px);
    overflow-y: auto;
    padding: 18px 20px;
    border-radius: var(--r-l);
    box-shadow: inset 0 0 0 1px var(--line);
  }
  .label {
    font-size: 0.8125rem;
    color: var(--ink-2);
  }
  .status {
    margin-block-start: 2px;
    font-size: 1.125rem;
    font-weight: 700;
  }
  .pbar {
    margin-block-start: 10px;
  }
  .side-h {
    margin-block-start: 22px;
    font-size: 0.9375rem;
    font-weight: 700;
  }
  .qs {
    margin-block-start: 4px;
  }
  .qs a {
    display: block;
    padding: 8px;
    margin-inline: -8px;
    border-radius: var(--r-s);
    font-size: calc(0.9375rem * var(--r));
    line-height: 1.7;
    color: var(--ink);
    text-decoration: none;
  }
  @media (hover: hover) {
    .qs a:hover {
      background: var(--wash);
    }
  }
  .qs a:active {
    background: var(--wash);
  }
</style>
