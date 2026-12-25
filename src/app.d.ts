declare global {
  namespace App {
    interface PageState {
      /** the explanation was opened from the reader, so closing it is a Back */
      fromReader?: boolean;
      /** the explanation was opened from another verse's links («البقرة: ٢٥٥»), so Back returns there */
      from?: string;
    }
  }
}

// oxlint-disable-next-line require-module-specifiers -- makes this file a module, so `declare global` applies
export {};
