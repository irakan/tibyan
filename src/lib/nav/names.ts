// What each screen is called on the bar of a screen opened from it (lib/nav/back.ts): «‹ الفهرس», «‹ البقرة ٢٥٩».
// Asked for only once the reader leaves the first screen (the root layout), so no first load pays for it.
import { appNamePlain } from '../config.ts';
import type { Opener } from './back.ts';
import { isVerse, surahInfo } from '../quran/surahs.ts';
import { verseRef } from '../text/arabic.ts';

const NAMES: Record<string, string> = {
  '/': 'الرئيسية',
  '/search': 'البحث',
  '/settings': 'الإعدادات',
  '/method': 'كيف كُتب الشرح',
  '/welcome': `كيف يعمل ${appNamePlain}`,
  '/welcome/2': 'من أين يأتي الشرح',
};

/** what the screen at this address is called on the bar of a screen opened from it */
export function screenName(url: URL): string {
  const path = url.pathname.replace(/(.)\/$/, '$1');
  const named = NAMES[path];
  if (named) return named;
  if (path === '/fihris') {
    // inside a surah's questions the index's own bar says «سورة البقرة»; everywhere else in it, «الفهرس»
    const s = Number(url.searchParams.get('s'));
    return Number.isInteger(s) && s >= 1 && s <= 114 && !url.searchParams.get('a') && !url.searchParams.get('by') ? `سورة ${surahInfo(s).name}` : 'الفهرس';
  }
  const m = /^\/(\d+)(?:\/(\d+|intro))?$/.exec(path);
  const s = Number(m?.[1]);
  if (!m || !(s >= 1 && s <= 114)) return 'رجوع';
  if (!m[2]) return surahInfo(s).name;
  if (m[2] === 'intro') return `عن سورة ${surahInfo(s).name}`;
  const a = Number(m[2]);
  return isVerse(s, a) ? verseRef(s, a) : surahInfo(s).name;
}

/** the opener to remember for an entry opened from `from` */
export const openerOf = (from: URL): Opener => ({ href: from.pathname + from.search, label: screenName(from) });
