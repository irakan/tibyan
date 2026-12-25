import { describe, expect, it } from 'vitest';
import { excludedWithVerb } from '../../pipeline/check/rules.ts';

describe('excluded author introduced by a verb with words between', () => {
  it('catches «وقد توقف في ذلك القرطبي» (Ibn Kathir 2:29)', () => {
    expect(excludedWithVerb('أنه زعم أن السماء خلقت قبل الأرض، وقد توقف في ذلك القرطبي في تفسيره')).toBe('توقف في ذلك القرطبي');
  });
  it('still catches the plain form «حكاه القرطبي»', () => {
    expect(excludedWithVerb('وهذا القول حكاه القرطبي')).toBe('حكاه القرطبي');
  });
  it('does not treat a bare «في ذلك» with no verb as a hit', () => {
    expect(excludedWithVerb('والكلام في ذلك القرطبي')).toBeNull();
  });
});

describe("excluded authors' books, as al-Samarra'i names them", () => {
  it('catches «جاء في (الكشاف)», «جاء في تفسير الرازي» and «قال صاحب الكشاف»', () => {
    expect(excludedWithVerb('جاء في (الكشاف): «وإنما قال كذا»')).toBe('جاء في الكشاف');
    expect(excludedWithVerb('وجاء في (تفسير الرازي): "إن المدح قد يحصل للحي"')).toBe('وجاء في تفسير الرازي');
    expect(excludedWithVerb('قال صاحب الكشاف: كذا')).toBe('قال صاحب الكشاف');
  });
  it('does not take «جاء في» with a Sunni book, or a book named without a verb', () => {
    expect(excludedWithVerb('جاء في (التفسير القيم): «ألا ترى»')).toBeNull();
    expect(excludedWithVerb('وهذا في الكشاف')).toBeNull();
  });
});
