// The icon set of «الضبط»: drawn on a 24 grid, 2 px padding, one 1.75 stroke, round ends. The one recurring shape
// is the pen dot (r 1.75, twice the stroke): a filled dot where an icon needs a point, such as the dot of «؟» or a
// list bullet. Icons are drawn for right-to-left reading: «backward» (back, previous) points right, «forward» (next,
// into a row) points left; a book's spine is on its right, as an Arabic book's is; «؟» opens to the right; bullets
// and ticks stand at the start of the line. The designer's icons are marked A; the rest are drawn to the same rules.
// The markup is static and written here, never from data.
//
// The set is drawn once per page, as an SVG sprite in the HTML (hooks.server.ts puts it where src/app.html says
// %tibyan.icons%); each icon is then a <use> of its symbol (Icon.svelte). So icons are in no page's code, cost no
// request, and draw with the first paint.
const dot = (cx: number, cy: number, r = 1.75) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="currentColor" stroke="none"/>`;
export const icons = {
  // A
  search: '<circle cx="13.5" cy="10.5" r="6.25"/><path d="M9 15L4 20"/>',
  backward: '<path d="M9.5 5.5L16 12l-6.5 6.5"/>',
  forward: '<path d="M14.5 5.5L8 12l6.5 6.5"/>',
  next: '<path d="M19.5 12h-15"/><path d="M10.5 6l-6 6 6 6"/>',
  previous: '<path d="M4.5 12h15"/><path d="M13.5 6l6 6-6 6"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  theme: '<circle cx="12" cy="12" r="8.25"/><path d="M12 3.75a8.25 8.25 0 0 0 0 16.5z" fill="currentColor" stroke="none"/>',
  settings: `<path d="M4 6.5h7.5M17 6.5h3M4 12h2.5M12 12h8M4 17.5h9.5M19 17.5h1"/>${dot(14.25, 6.5, 2.25)}${dot(9.25, 12, 2.25)}${dot(16.25, 17.5, 2.25)}`,
  share: '<path d="M12 14.5V3.5"/><path d="M7.5 8L12 3.5 16.5 8"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>',
  // the share icon's arrow turned into the tray: onto this device
  install: '<path d="M12 3.5v11"/><path d="M7.5 10L12 14.5 16.5 10"/><path d="M5 12.5V19a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19v-6.5"/>',
  copy: '<rect x="4" y="8" width="11.5" height="12.5" rx="2"/><path d="M8.5 5.25V5a1.5 1.5 0 0 1 1.5-1.5h8.5A1.5 1.5 0 0 1 20 5v10a1.5 1.5 0 0 1-1.5 1.5h-.25"/>',
  bookmark: '<path d="M6.5 3.5h11v17L12 16.25 6.5 20.5z"/>',
  bookmarked: '<path d="M6.5 3.5h11v17L12 16.25 6.5 20.5z" fill="currentColor"/>',
  understood: `<circle cx="12" cy="12" r="8.25"/>${dot(12, 12, 3.5)}`,
  index: `${dot(18.25, 6.5)}${dot(18.25, 12)}${dot(18.25, 17.5)}<path d="M14 6.5H4M14 12H6.5M14 17.5H4"/>`,
  method: '<path d="M18.5 3.5h-13v17h13z"/><path d="M15.5 8H8.5M15.5 12H8.5"/><path d="M14.5 15.5l-1.75 1.75-1-1"/>',
  meaning: `<rect x="3.75" y="3.75" width="16.5" height="16.5" rx="3"/><path transform="matrix(-1 0 0 1 24 0)" d="M9.75 9.5a2.25 2.25 0 1 1 3.4 1.95c-.7.4-1.15.9-1.15 1.7v.35"/>${dot(12, 16.25, 1.25)}`,
  lessons: '<path d="M15.75 6.5l1.5 1.5 2.75-3"/><path d="M12.5 6.5H4M19 12H4M19 17.5H4"/>',
  eloquence: `<path d="M12 3.5l5.5 7.5L12 20.5 6.5 11z"/><path d="M12 20.5V14"/>${dot(12, 11.25)}`,
  words: `<path d="M19.5 5v6.5a2 2 0 0 1-2 2h-10A3 3 0 0 1 4.5 10.5"/>${dot(7, 19)}${dot(12, 19)}${dot(17, 19)}`,
  links:
    '<path d="M10.25 13.75a3.75 3.75 0 0 0 5.3 0l3.2-3.2a3.75 3.75 0 0 0-5.3-5.3l-1.1 1.1"/><path d="M13.75 10.25a3.75 3.75 0 0 0-5.3 0l-3.2 3.2a3.75 3.75 0 0 0 5.3 5.3l1.1-1.1"/>',
  offline: `<path d="M3.5 9.25a12 12 0 0 1 17 0M6.5 12.5a7.75 7.75 0 0 1 11 0"/>${dot(12, 17.5)}<path d="M4 4l16 16"/>`,
  book: '<path d="M5 17V3.5h11a3 3 0 0 1 3 3V18"/><path d="M5 17h11a2 2 0 0 1 0 4H5"/><path d="M14.5 7.5H9"/>',
  down: '<path d="M6.5 9.5L12 15l5.5-5.5"/>',
  info: `<circle cx="12" cy="12" r="8.25"/><path d="M12 11v5.25"/>${dot(12, 7.75, 1.25)}`,
  sections: `<path d="M15 6.5H4M15 12H4M15 17.5H4"/>${dot(19, 6.5, 1.25)}${dot(19, 12, 1.25)}${dot(19, 17.5, 1.25)}`,
  // drawn to A's rules for what A does not draw
  home: '<path d="M4.5 10.25L12 4l7.5 6.25V19.5a1 1 0 0 1-1 1h-4v-5.75h-5v5.75h-4a1 1 0 0 1-1-1z"/>',
  // media controls keep their universal direction: play points right in every script
  play: '<path d="M8 5.75v12.5a.5.5 0 0 0 .77.42l9.6-6.25a.5.5 0 0 0 0-.84l-9.6-6.25A.5.5 0 0 0 8 5.75z" fill="currentColor"/>',
  pause:
    '<rect x="7" y="5.5" width="3.25" height="13" rx="1" fill="currentColor"/><rect x="13.75" y="5.5" width="3.25" height="13" rx="1" fill="currentColor"/>',
  skipForward: '<path d="M15.5 6l-6 6 6 6"/><path d="M6.5 6v12"/>',
  skipBackward: '<path d="M8.5 6l6 6-6 6"/><path d="M17.5 6v12"/>',
  voice:
    '<path d="M4.5 14v-2a7.5 7.5 0 0 1 15 0v2"/><rect x="4.5" y="13.5" width="3.5" height="6" rx="1.5"/><rect x="16" y="13.5" width="3.5" height="6" rx="1.5"/>',
  // the two views: the text flowing verse after verse (lines that start at the right), and the mushaf's pages
  flow: '<path d="M4 6.5h16M4 12h16M9 17.5h11"/>',
  page: '<rect x="5" y="3.5" width="14" height="17" rx="1.5"/><path d="M8.5 8h7M8.5 12h7M8.5 16h7"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
} as const;
export type IconName = keyof typeof icons;

/** The sprite: one <symbol> per icon, hidden; Icon.svelte draws one with <use href="#i-name">. */
export const sprite =
  '<svg xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style="position:absolute;inline-size:0;block-size:0;overflow:hidden">' +
  Object.entries(icons)
    .map(([name, markup]) => `<symbol id="i-${name}" viewBox="0 0 24 24">${markup}</symbol>`)
    .join('') +
  '</svg>';
