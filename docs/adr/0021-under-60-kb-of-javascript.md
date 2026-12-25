# Under 60 KB of JavaScript for each main screen

Many readers will be on modest phones and slow connections, so the first load of each main screen stays under 60 KB of compressed JavaScript, and a browser test (`tests/e2e/budgets.spec.ts`) checks it. That is why the service worker is written by hand and the reader's data uses IndexedDB directly, without a library.
