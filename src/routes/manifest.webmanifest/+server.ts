// The web app manifest, built from config.ts so the app's name lives in one place (D20).
import { appDescription, appName, appNamePlain, themeColors } from '#lib/config.ts';

export const prerender = true;

export function GET(): Response {
  const manifest = {
    id: '/',
    name: appName,
    short_name: appNamePlain,
    description: appDescription,
    lang: 'ar',
    dir: 'rtl',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    orientation: 'any',
    background_color: themeColors.light,
    theme_color: themeColors.light,
    categories: ['books', 'education'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      { src: '/icons/icon.svg', sizes: 'any', type: 'image/svg+xml' },
    ],
    shortcuts: [
      { name: 'البحث', url: '/search' },
      { name: 'سورة الفاتحة', url: '/1' },
    ],
  };
  return new Response(JSON.stringify(manifest), { headers: { 'content-type': 'application/manifest+json' } });
}
