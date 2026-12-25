<script lang="ts">
  // The recitation controls (spec «Audio»): a slim bar above the bottom edge while a recitation is active.
  import { player } from '../audio/player.svelte.ts';
  import { styleName } from '../audio/timings.ts';
  import Icon from '../components/Icon.svelte';
  import Sheet from '../components/Sheet.svelte';
  import { parseKey } from '../quran/surahs.ts';
  import { settings, SPEEDS } from '../settings.svelte.ts';
  import { verseRef } from '../text/arabic.ts';

  let { fallback }: { fallback: () => { s: number; a: number } } = $props();
  let picker = $state(false);
  const playing = $derived(player.status === 'playing' || player.status === 'loading');
  const where = $derived(player.verse ? verseRef(parseKey(player.verse).s, parseKey(player.verse).a) : '');
  const speedLabel = (v: number) =>
    `${String(v)
      .replace('.', '٫')
      .replace(/\d/g, (d) => '٠١٢٣٤٥٦٧٨٩'[Number(d)]!)}×`;

  function nextSpeed() {
    const i = SPEEDS.indexOf(settings.speed as (typeof SPEEDS)[number]);
    player.setSpeed(SPEEDS[(i + 1) % SPEEDS.length]!);
  }
</script>

<div class="player" role="region" aria-label="التلاوة">
  <div class="info">
    <button type="button" class="reciter" onclick={() => (picker = true)} aria-haspopup="dialog">
      <Icon name="voice" /><span>{player.reciter?.name ?? 'القارئ'}</span>
    </button>
    <span class="where" aria-live="polite">{player.error ?? where}</span>
  </div>
  <div class="controls">
    <!-- every control shows its word under its icon (UX 17: no icon alone); the name each one has for a screen reader
         holds the word it shows -->
    <button type="button" class="pc" aria-label="الآية السابقة" onclick={() => player.step(-1)} disabled={!player.verse}>
      <span class="pc-i"><Icon name="skipBackward" /></span><span class="pc-l">السابقة</span>
    </button>
    <button type="button" class="pc play" onclick={() => player.toggle(fallback())}>
      <span class="pc-i"><Icon name={playing ? 'pause' : 'play'} /></span><span class="pc-l">{playing ? 'إيقاف مؤقت' : 'تشغيل'}</span>
    </button>
    <button type="button" class="pc" aria-label="الآية التالية" onclick={() => player.step(1)} disabled={!player.verse}>
      <span class="pc-i"><Icon name="skipForward" /></span><span class="pc-l">التالية</span>
    </button>
    <button type="button" class="pc" aria-label="السرعة {speedLabel(settings.speed)}" onclick={nextSpeed}>
      <span class="pc-i speed">{speedLabel(settings.speed)}</span><span class="pc-l">السرعة</span>
    </button>
    <button
      type="button"
      class="pc"
      aria-pressed={settings.follow}
      aria-label="المتابعة: يتحرك النص وتُقلَّب الصفحات مع التلاوة"
      onclick={() => (settings.follow = !settings.follow)}
    >
      <span class="pc-i"><Icon name="book" /></span><span class="pc-l">المتابعة</span>
    </button>
    <button type="button" class="pc" aria-label="إغلاق التلاوة" onclick={() => player.stop()}>
      <span class="pc-i"><Icon name="close" /></span><span class="pc-l">إغلاق</span>
    </button>
  </div>
</div>

<Sheet bind:open={picker} title="اختر القارئ">
  <ul class="reciters">
    {#each player.reciters as r (r.id)}
      <li>
        <button
          type="button"
          class="choice"
          aria-pressed={settings.reciter === r.id}
          onclick={() => {
            void player.setReciter(r.id);
            picker = false;
          }}
        >
          <span class="name">{r.name}</span>
          <span class="sub">{[styleName(r.style), r.wordTimings ? '' : 'تُظلَّل الآية كلها، لا كل كلمة'].filter(Boolean).join('، ')}</span>
          {#if settings.reciter === r.id}<Icon name="check" />{/if}
        </button>
      </li>
    {/each}
  </ul>
</Sheet>

<style>
  .player {
    position: fixed;
    inset-inline: 0;
    inset-block-end: 0;
    z-index: 15;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    justify-content: space-between;
    gap: 0 0.5rem;
    padding: 0.25rem 0.75rem calc(0.25rem + var(--safe-bottom));
    background: color-mix(in srgb, var(--paper-up) 94%, transparent);
    backdrop-filter: blur(10px);
    border-block-start: 1px solid var(--line);
  }
  .info {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-inline-size: 0;
    flex: 1 1 12rem;
  }
  .reciter {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-block-size: 44px;
    padding-inline: 0.5rem;
    border: 0;
    border-radius: var(--r-m);
    background: none;
    color: var(--ink);
    font-weight: 600;
    white-space: nowrap;
  }
  .reciter :global(svg) {
    inline-size: 20px;
    block-size: 20px;
    color: var(--ink);
  }
  .where {
    color: var(--ink-2);
    font-size: 0.875rem;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .controls {
    display: flex;
    flex: 1 0 auto;
    align-items: flex-start;
    justify-content: flex-end;
  }
  @media (max-width: 32.5rem) {
    .controls {
      justify-content: space-between;
    }
  }
  /* a control: its icon over its word, 48 px wide at least, the whole column the target */
  .pc {
    display: inline-flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    min-inline-size: 48px;
    min-block-size: 48px;
    padding: 2px 3px 3px;
    border: 0;
    border-radius: var(--r-m);
    background: none;
    color: var(--ink-2);
  }
  .pc-i {
    display: inline-grid;
    place-items: center;
    min-inline-size: 34px;
    block-size: 30px;
    padding-inline: 4px;
    border-radius: 15px;
  }
  .pc-i :global(svg) {
    inline-size: 20px;
    block-size: 20px;
  }
  .pc-l {
    font-size: 0.75rem;
    font-weight: 600;
    line-height: 1.2;
    white-space: nowrap;
  }
  .speed {
    font-size: 0.875rem;
    font-weight: 700;
  }
  @media (hover: hover) {
    .pc:not(:disabled):hover {
      color: var(--ink);
    }
    .pc:not(:disabled):hover .pc-i {
      background: var(--wash);
    }
    /* the play button keeps its filled circle: the wash above put its light icon on a light ground (1.1:1) */
    .play:not(:disabled):hover .pc-i {
      background: var(--ink);
      color: var(--paper);
      box-shadow: 0 0 0 3px var(--wash);
    }
  }
  .pc:active .pc-i {
    background: var(--wash);
    scale: 0.94;
  }
  .play {
    color: var(--ink);
  }
  .play .pc-i,
  .play:active .pc-i,
  .play:hover .pc-i {
    background: var(--ink);
    color: var(--paper);
  }
  /* following on: the icon sits in a ruled box, so the state is a shape and not only a colour */
  .pc[aria-pressed='true'] {
    color: var(--ink);
  }
  .pc[aria-pressed='true'] .pc-i {
    background: var(--wash);
    box-shadow: inset 0 0 0 1.5px var(--ink);
  }
  .pc:disabled {
    opacity: 0.35;
    cursor: default;
  }
  .reciters {
    display: grid;
    gap: 0.25rem;
  }
  .choice {
    display: grid;
    grid-template-columns: 1fr auto;
    grid-template-areas: 'name check' 'sub check';
    align-items: center;
    inline-size: 100%;
    min-block-size: 52px;
    padding: 0.4rem 0.75rem;
    border: 0;
    border-radius: 12px;
    background: none;
    text-align: start;
  }
  .choice:hover,
  .choice[aria-pressed='true'] {
    background: var(--wash);
  }
  .name {
    grid-area: name;
    font-weight: 600;
  }
  .sub {
    grid-area: sub;
    color: var(--ink-2);
    font-size: 0.8125rem;
  }
  .choice :global(svg) {
    grid-area: check;
    inline-size: 22px;
    block-size: 22px;
    color: var(--ink);
  }
</style>
