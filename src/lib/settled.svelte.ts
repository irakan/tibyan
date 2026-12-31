// A promise's outcome as state: what a first-load component uses where a template would say {#await}. The await
// block's runtime (svelte/internal/client/dom/blocks/await.js, 3.6 KB) otherwise sits in the code every screen
// loads first, which must stay under 60 KB (ADR 0021). The same three states as {#await}: waiting, done, failed.

export type Outcome<T> = { done: false; failed: false } | { done: true; failed: false; value: T } | { done: false; failed: true; error: unknown };

const WAITING = { done: false, failed: false } as const;

/**
 * The outcome of the promise `get` returns, followed as `get` changes: a new promise starts again from waiting, and
 * an older one that settles late is ignored. While `get` returns null the last outcome stays (the template's own
 * {#if} decides what is shown), so a part that closes and opens again does not flash. Call it while a component
 * is set up, like $effect.
 */
export function settled<T>(get: () => Promise<T> | null | undefined): { readonly current: Outcome<T> } {
  let outcome = $state.raw<Outcome<T>>(WAITING);
  $effect.pre(() => {
    const p = get();
    if (!p) return;
    outcome = WAITING;
    let live = true;
    p.then(
      (value) => {
        if (live) outcome = { done: true, failed: false, value };
      },
      (error: unknown) => {
        if (live) outcome = { done: false, failed: true, error };
      },
    );
    return () => {
      live = false;
    };
  });
  return {
    get current() {
      return outcome;
    },
  };
}
