// The reader is drawn in the browser only: its text needs the data files and fonts, and the empty shell
// is the fastest first paint. The static host serves the shell (200.html) for every reader URL (docs/hosting.md).
export const ssr = false;
export const prerender = false;
