// Whether this device has had its first visit. app.html reads the same key before the first paint and, on a first
// visit, sets data-first on <html>, which shows home's one-line note. Closing the note, or opening «كيف يعمل تبيان»,
// marks the first visit over.
export const WELCOMED = 'tibyan:welcomed';

export function markWelcomed(): void {
  delete document.documentElement.dataset.first;
  try {
    localStorage.setItem(WELCOMED, '1');
  } catch {
    // storage blocked: the note shows again next time, which is harmless
  }
}
