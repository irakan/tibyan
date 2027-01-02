declare global {
  namespace App {
    interface PageState {
      /** the explanation was opened from the reader, so closing it is a Back */
      fromReader?: boolean;
      /** the explanation was opened from another verse's links («البقرة: ٢٥٥»), so Back returns there */
      from?: string;
      /** the screen this entry was opened from, whose name the bar's way back shows (lib/nav/back.ts); null: none,
       *  kept by a navigation that replaced the entry */
      opener?: { href: string; label: string } | null;
    }
  }
}

// oxlint-disable-next-line require-module-specifiers -- makes this file a module, so `declare global` applies
export {};
