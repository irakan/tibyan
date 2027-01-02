import { describe, expect, it } from 'vitest';
import { screenName } from '../../src/lib/nav/names.ts';

// The name the bar's way back shows for the screen a page was opened from (lib/nav/back.ts).
const name = (href: string) => screenName(new URL(href, 'https://example.test'));

describe('the name of the screen the bar goes back to', () => {
  it('names the app screens', () => {
    expect(name('/')).toBe('الرئيسية');
    expect(name('/search?q=الصبر')).toBe('البحث');
    expect(name('/settings')).toBe('الإعدادات');
    expect(name('/method#books')).toBe('كيف كُتب الشرح');
    expect(name('/welcome')).toBe('كيف يعمل تبيان');
    expect(name('/welcome/2')).toBe('من أين يأتي الشرح');
  });

  it('names the index, and a surah inside its questions', () => {
    expect(name('/fihris')).toBe('الفهرس');
    expect(name('/fihris?by=cards&l=story&g=13')).toBe('الفهرس');
    expect(name('/fihris?s=2')).toBe('سورة البقرة');
    expect(name('/fihris?s=2&a=30')).toBe('الفهرس');
    expect(name('/fihris?s=999')).toBe('الفهرس');
  });

  it('names the reader, a verse and a surah’s introduction', () => {
    expect(name('/2')).toBe('البقرة');
    expect(name('/2?a=255')).toBe('البقرة');
    expect(name('/2/255?l=story&g=1#p0')).toBe('البقرة ٢٥٥');
    expect(name('/1/intro')).toBe('عن سورة الفاتحة');
    expect(name('/2/999')).toBe('البقرة');
  });

  it('falls back to a plain «رجوع» for anything else', () => {
    expect(name('/nowhere')).toBe('رجوع');
    expect(name('/115')).toBe('رجوع');
  });
});
