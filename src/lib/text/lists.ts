// Lists of names in Arabic: «و» before every item after the first, the way Arabic joins them, never a bare comma.
// Two items take no comma («الحسن وابن إسحاق»); three or more, a comma before each «و» («ابن عباس، وقتادة، ومجاهد»),
// or none in a running sentence («رُويت عن ابن عباس ومجاهد والشعبي»). The «و» joins the word after it.

/** What goes before item `i` of `n`: nothing for the first, else «و» with or without a comma. */
export function andSep(i: number, n: number, comma = true): string {
  if (i === 0) return '';
  return comma && n > 2 ? '، و' : ' و';
}

/** andSep cut in two: what may end a line (the comma and space), and the «و» that must stay with the item after it,
 *  for an item that is a button (wrap the «و» and the button in `.and`). */
export function andSplit(i: number, n: number, comma = true): [string, string] {
  const sep = andSep(i, n, comma);
  return [sep.slice(0, -1), sep.slice(-1)];
}

/** The items joined as Arabic joins a list of names. */
export function andList(items: string[], comma = true): string {
  return items.map((x, i) => andSep(i, items.length, comma) + x).join('');
}
