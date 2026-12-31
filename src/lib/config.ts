// The app's name (D20): a working name that can change at any time, so it lives only here.
export const appName = 'تِبْيَان';
export const appNamePlain = 'تبيان';
/** the official site's address: a shared link's picture must be a full address (app.html, og:image). A copy on
 * another address changes it here. */
export const siteUrl = 'https://tibyan.tibyan-app.workers.dev';
/** where the code, the content and the checks are published (the method page links to it) */
export const repoUrl = 'https://github.com/irakan/tibyan';
export const appTagline = 'فهم القرآن آيةً بعد آية، من كتب العلماء';
/** the page description and the manifest's (app.html takes it through hooks.server.ts) */
export const appDescription = 'يجمع ما قاله العلماء في كل آية من كتبهم في شرح واحد بعربية سهلة، صاغه الذكاء الاصطناعي، وتحت كل جملة نصوص الكتب التي أُخذت منها.';
/** The surahs this release explains: 1 to this (al-Fatiha and al-Baqara). The others show that they come later. */
export const releasedSurahs = 2;
/** the paper of the two themes (app.css --paper): the browser's bar, the manifest, the icon tiles */
export const themeColors = { light: '#f5f5f5', dark: '#161616' };
