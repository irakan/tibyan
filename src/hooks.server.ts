// Every page is written with the icon set's sprite in it (src/app.html says where: %tibyan.icons%), so the icons
// draw with the first paint and no page's code carries them (src/lib/icons.ts); and with the app's description
// from config.ts (%tibyan.description%), so its words live in one place (D20). Runs when pages are prerendered and
// when the fallback page is written; there is no server at run time (adapter-static).
import type { Handle } from '@sveltejs/kit/hooks';
import { appDescription } from '#lib/config.ts';
import { sprite } from '#lib/icons.ts';

export const handle: Handle = ({ event, resolve }) =>
  resolve(event, { transformPageChunk: ({ html }) => html.replace('%tibyan.icons%', sprite).replace('%tibyan.description%', appDescription) });
