// Installing the app on the phone: the button on home's bar and the section in Settings. Android browsers (Chrome,
// Samsung Internet, Brave, Edge) fire «beforeinstallprompt» when the app can be installed; the event can come before
// the app's code runs, so app.html keeps it (window.tibyanInstall) and this module takes it from there. The button then
// opens the browser's own install dialog. iPhone and iPad have no such event: Settings shows Safari's steps. Once the
// app is installed, or opened from the home screen, the button is gone.

/** The browser's «can install» event (not in TypeScript's DOM types). */
type PromptEvent = Event & { prompt(): Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

declare global {
  interface Window {
    tibyanInstall?: PromptEvent;
    /** set by app.html when the app is installed while another page is open */
    tibyanInstalled?: boolean;
  }
}

export const install = $state<{ event: PromptEvent | null; installed: boolean }>({ event: null, installed: false });

let started = false;

/** Called by the two pages that show it, home and Settings: the other pages never load this module (each page's
 *  first load stays within its budget, tests/e2e/budgets.spec.ts), and app.html keeps what happens meanwhile. */
export function startInstall(): void {
  if (started) return;
  started = true;
  install.installed =
    window.tibyanInstalled === true || matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  install.event = window.tibyanInstall ?? null;
  addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    install.event = e as PromptEvent;
  });
  addEventListener('appinstalled', () => {
    install.installed = true;
    install.event = null;
  });
}

/** Opens the browser's install dialog. An event opens it once, so the button goes until the browser offers again. */
export async function promptInstall(): Promise<void> {
  const e = install.event;
  if (!e) return;
  install.event = null;
  window.tibyanInstall = undefined;
  await e.prompt();
  if ((await e.userChoice).outcome === 'accepted') install.installed = true;
}

/** iPhone or iPad (an iPad says it is a Mac, with a touch screen): installed from Safari's Share menu. */
export const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
