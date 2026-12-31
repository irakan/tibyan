// The parts of a verse page drawn after its first frame, in one piece of code: the sections after the summary,
// the end of the verse, the bottom bar, the scroll work, the contents, the notes that float at the foot. One
// import, so the first load carries one short list of what to fetch, and the browser makes one trip, not eight.
// The sheet is not here: it loads on the first tap (ExSheet.svelte). With them, what the sections need besides their
// code (more.ts), and the way to «فهمتُها» (to-end.ts).
export { default as Rest } from './Rest.svelte';
export { default as Done } from './Done.svelte';
export { default as BottomBar } from './BottomBar.svelte';
export { default as ExScroll } from './ExScroll.svelte';
export { default as Toc } from './Toc.svelte';
export { default as Float } from './Float.svelte';
export { loadMore } from './more.ts';
export { toEnd } from './to-end.ts';
