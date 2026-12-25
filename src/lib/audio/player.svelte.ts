// The recitation player: one <audio> element for the whole session, made on first use and owned by this module
// (a singleton), so client-side navigation never stops it; one file per surah; and a requestAnimationFrame loop
// that reads currentTime and moves the word highlight (timeupdate fires only every 250 ms). Media Session gives
// lock-screen controls (D13, stack.md §9). Screens that never play load none of this (first-load budget).
import { loadSurah, peekSurah } from '../quran/data.ts';
import { parseKey, stepVerse, surahInfo } from '../quran/surahs.ts';
import { settings } from '../settings.svelte.ts';
import { ar } from '../text/arabic.ts';
import { appName } from '../config.ts';
import { highlightWords } from '../highlight.ts';
import { lastStartingBefore, positionAt, type Reciter, type Timings } from './timings.ts';

type Status = 'idle' | 'loading' | 'playing' | 'paused';

class Player {
  status: Status = $state('idle');
  /** the verse being recited ("2:255") */
  verse: string | null = $state(null);
  /** the word being recited ("2:255:3"), or null between words: not reactive, nothing re-renders per word */
  #word: string | null = null;
  error: string | null = $state(null);
  reciters: Reciter[] = $state([]);

  #el: HTMLAudioElement | null = null;
  #timings: Timings | null = null;
  #surah = 0;
  #reciter = 0;
  #raf = 0;
  #vi = -1;

  /** The recitation highlight, straight from the rAF loop: one word, O(1) DOM work (highlight.ts), no
   *  reactive state in between. Reciters without word timings highlight the whole verse. */
  #highlight(): void {
    const hasWords = this.reciter?.wordTimings !== false;
    highlightWords('recite', this.status === 'idle' ? [] : this.#word ? [this.#word] : !hasWords && this.verse ? this.verseWords() : []);
  }

  get active() {
    return this.status !== 'idle';
  }
  get reciter(): Reciter | undefined {
    return this.reciters.find((r) => r.id === settings.reciter);
  }

  /** The session's audio element, made on first use. Not in the document: it plays the same, and an <audio> in
   *  the page makes the browser load its media-controls stylesheet (125 KB of CSS parsed on the first tap). */
  #element(): HTMLAudioElement {
    if (this.#el) return this.#el;
    const el = document.createElement('audio');
    el.preload = 'none';
    el.crossOrigin = 'anonymous';
    this.#el = el;
    el.addEventListener('play', () => this.#onPlay());
    el.addEventListener('pause', () => this.#onPause());
    el.addEventListener('ended', () => void this.#onEnded());
    el.addEventListener('seeked', () => this.#sync());
    el.addEventListener('ratechange', () => this.#positionState());
    el.addEventListener('waiting', () => {
      if (!el.paused) this.status = 'loading';
    });
    el.addEventListener('playing', () => (this.status = 'playing'));
    el.addEventListener('error', () => {
      this.status = 'paused';
      this.error = navigator.onLine ? 'تعذّر تشغيل التلاوة.' : 'التلاوة غير متاحة دون اتصال.';
    });
    this.#mediaSession();
    return el;
  }

  async loadReciters(): Promise<Reciter[]> {
    if (!this.reciters.length) {
      const res = await fetch('/content/audio/reciters.json');
      if (res.ok) this.reciters = (await res.json()) as Reciter[];
    }
    return this.reciters;
  }

  async #timingsFor(s: number): Promise<Timings | null> {
    if (this.#timings && this.#surah === s && this.#reciter === settings.reciter) return this.#timings;
    let res: Response;
    try {
      res = await fetch(`/content/audio/${settings.reciter}/${s}.json`);
    } catch {
      this.error = 'التلاوة غير متاحة دون اتصال.';
      return null;
    }
    if (!res.ok) {
      this.error = 'لا تتوفر تلاوة هذه السورة بعد.';
      return null;
    }
    this.#timings = (await res.json()) as Timings;
    this.#surah = s;
    this.#reciter = settings.reciter;
    this.#vi = -1;
    return this.#timings;
  }

  /** Plays from the start of verse s:a. */
  async playFrom(s: number, a: number): Promise<void> {
    const el = this.#element();
    this.error = null;
    this.status = 'loading';
    await this.loadReciters();
    const t = await this.#timingsFor(s);
    const v = t?.verses[a - 1];
    if (!t || !v) {
      this.status = this.verse ? 'paused' : 'idle';
      return;
    }
    if (el.src !== t.url) el.src = t.url;
    try {
      el.playbackRate = settings.speed;
    } catch {
      el.playbackRate = 1;
    }
    el.currentTime = v.from / 1000;
    this.verse = v.key;
    this.#vi = a - 1;
    void loadSurah(s);
    try {
      await el.play();
    } catch {
      this.status = 'paused';
    }
  }

  toggle(fallback: { s: number; a: number }): void {
    const el = this.#el;
    if (!el) return void this.playFrom(fallback.s, fallback.a);
    if (this.status === 'playing' || this.status === 'loading') return el.pause();
    if (this.verse && el.src) {
      this.error = null;
      void el.play().catch(() => (this.status = 'paused'));
      return;
    }
    void this.playFrom(fallback.s, fallback.a);
  }

  step(dir: 1 | -1): void {
    if (!this.verse) return;
    const { s, a } = parseKey(this.verse);
    const next = stepVerse(s, a, dir);
    if (next) void this.playFrom(next.s, next.a);
  }

  stop(): void {
    this.#el?.pause();
    this.status = 'idle';
    this.verse = null;
    this.#word = null;
    this.#highlight();
  }

  setSpeed(speed: number): void {
    settings.speed = speed;
    if (this.#el) this.#el.playbackRate = speed;
  }

  /** Switches reciter; if playing, continues from the current verse with the new voice. */
  async setReciter(id: number): Promise<void> {
    settings.reciter = id;
    if (this.verse && this.status !== 'idle') {
      const { s, a } = parseKey(this.verse);
      const wasPlaying = this.status === 'playing';
      await this.playFrom(s, a);
      if (!wasPlaying) this.#el?.pause();
    }
  }

  #onPlay(): void {
    this.status = 'playing';
    if ('audioSession' in navigator) (navigator as Navigator & { audioSession: { type: string } }).audioSession.type = 'playback';
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
    this.#metadata();
    cancelAnimationFrame(this.#raf);
    this.#raf = requestAnimationFrame(this.#tick);
  }

  #onPause(): void {
    if (this.status !== 'idle') this.status = 'paused';
    cancelAnimationFrame(this.#raf);
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
  }

  async #onEnded(): Promise<void> {
    const next = this.#surah < 114 ? this.#surah + 1 : 0;
    if (next) await this.playFrom(next, 1);
    if (this.status !== 'playing') this.stop();
  }

  #tick = (): void => {
    this.#sync();
    if (this.#el && !this.#el.paused) this.#raf = requestAnimationFrame(this.#tick);
  };

  /** Moves the verse/word state to the audio's current time. */
  #sync(): void {
    const el = this.#el;
    const t = this.#timings;
    if (!el || !t) return;
    const ms = el.currentTime * 1000;
    const cur = t.verses[this.#vi];
    // the common case: still inside the same verse, so only the word lookup runs
    const vi =
      cur && ms >= cur.from && ms < cur.to
        ? this.#vi
        : Math.max(
            lastStartingBefore(t.verses, ms, (v) => v.from),
            0,
          );
    let changed = false;
    if (vi !== this.#vi || !this.verse) {
      this.#vi = vi;
      this.verse = t.verses[vi]!.key;
      this.#metadata();
      changed = true;
    }
    const word = positionAt({ url: t.url, verses: [t.verses[vi]!] }, ms)?.word ?? null;
    if (word !== this.#word || changed) {
      this.#word = word;
      this.#highlight();
    }
  }

  /** Every word key of the current verse, for reciters without word timings (the verse is highlighted). */
  verseWords(): string[] {
    if (!this.verse) return [];
    const { s, a } = parseKey(this.verse);
    const v = peekSurah(s)?.verses[a - 1];
    return v ? v.words.filter((w) => !w.end).map((w) => `${v.key}:${w.p}`) : [];
  }

  #metadata(): void {
    if (!('mediaSession' in navigator) || !this.verse) return;
    const { s, a } = parseKey(this.verse);
    navigator.mediaSession.metadata = new MediaMetadata({
      title: `سورة ${surahInfo(s).name} — الآية ${ar(a)}`,
      artist: this.reciter?.name ?? '',
      album: appName,
      artwork: [
        { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      ],
    });
    this.#positionState();
  }

  #positionState(): void {
    const el = this.#el;
    if (!el || !('mediaSession' in navigator) || !Number.isFinite(el.duration)) return;
    try {
      navigator.mediaSession.setPositionState({ duration: el.duration, playbackRate: el.playbackRate, position: Math.min(el.currentTime, el.duration) });
    } catch {
      /* some engines reject while metadata loads */
    }
  }

  #mediaSession(): void {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    const el = this.#el!;
    const handlers: [MediaSessionAction, MediaSessionActionHandler][] = [
      ['play', () => void el.play()],
      ['pause', () => el.pause()],
      ['previoustrack', () => this.step(-1)],
      ['nexttrack', () => this.step(1)],
      ['seekbackward', (d) => (el.currentTime = Math.max(0, el.currentTime - (d.seekOffset ?? 10)))],
      ['seekforward', (d) => (el.currentTime = Math.min(el.duration || Infinity, el.currentTime + (d.seekOffset ?? 10)))],
      ['seekto', (d) => d.seekTime !== undefined && (el.currentTime = d.seekTime)],
      ['stop', () => this.stop()],
    ];
    for (const [action, handler] of handlers) {
      try {
        ms.setActionHandler(action, handler);
      } catch {
        /* action not supported here */
      }
    }
  }
}

export const player = new Player();
