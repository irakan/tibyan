// Person cards (content/people.json; design A, build brief «Person cards»): a name in a sentence and a holder in a
// «قال به» line open a short card saying who the person was, with the honorific, and where that line comes from.
// The cases are picked from the built data, never typed by hand.
import { expect, test } from '@playwright/test';
import { companionInSummary, holderWithCard, type Person } from './helpers.ts';

/** the title the app gives a card: the full name, with the honorific once (people.ts `honored`) */
const titleOf = (p: Person) => (p.honorific && !p.full.includes(p.honorific) ? `${p.full} ${p.honorific}` : p.full);
const KIND: Record<string, string> = { companion: 'صحابي', successor: 'تابعي: تعلّم من الصحابة', scholar: 'عالم', author: 'صاحب كتاب', quran: 'في القرآن' };

test('a name in a sentence opens its card: the name with its honorific, who they were, and where that line comes from', async ({ page }) => {
  const { s, a, alias, person } = companionInSummary();
  await page.goto(`/${s}/${a}`);
  const name = page.locator('.panel .summary .pn', { hasText: alias }).first();
  await expect(name).toBeVisible();
  await name.click();

  const dialog = page.getByRole('dialog', { name: titleOf(person) });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByRole('heading', { level: 2 })).toHaveText(titleOf(person));
  await expect(dialog.locator('.cx-kind')).toHaveText(KIND[person.kind]!);
  await expect(dialog.locator('.cx-line')).toHaveText(person.card);
  // the source of the line, in words: no internal ids («tabari:2:30») and no bare links
  const note = dialog.locator('.cx-note');
  await expect(note).toContainText('تعريف قصير بعبارة الذكاء الاصطناعي، من:');
  await expect(note).not.toContainText(/[a-z-]+:\d+:\d+/);
  await expect(note).not.toContainText('http');
  // the tap opens the card alone, not the sentence's quotes under it
  await expect(page.getByRole('dialog')).toHaveCount(1);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('the same card is reached from the keyboard, through «نصوص هذه الإجابة» and the names its sentence holds', async ({ page }) => {
  const { s, a, person } = companionInSummary();
  await page.goto(`/${s}/${a}`);
  const answer = page.locator('.panel .src-line .ans').first();
  await answer.focus();
  await page.keyboard.press('Enter');
  // one sheet, named by the card on top
  const sheet = page.getByRole('dialog');
  await expect(sheet).toHaveAccessibleName('نصوص هذه الإجابة');
  const button = sheet.locator('.ans-names').getByRole('button', { name: person.name, exact: true }).first();
  await button.focus();
  await page.keyboard.press('Enter');
  await expect(sheet).toHaveAccessibleName(titleOf(person));
  await expect(sheet.getByRole('heading', { level: 2 })).toHaveText(titleOf(person));
  await expect(sheet.locator('.cx-line')).toHaveText(person.card);
  // «رجوع» goes back to the answer's texts, where the reader was
  await sheet.getByRole('button', { name: 'رجوع' }).click();
  await expect(sheet.getByRole('heading', { level: 2 })).toHaveText('نصوص هذه الإجابة');
});

test('a holder in a «قال به» line is a button that opens the card, and focus comes back to it', async ({ page }) => {
  const { s, a, h, person } = holderWithCard();
  await page.goto(`/${s}/${a}`);
  // a long verse shows its questions folded: open them all
  const all = page.locator('.panel .fold-all');
  if ((await all.count()) && (await all.getAttribute('aria-expanded')) === 'false') await all.click();
  const chip = page.locator('.panel .who').getByRole('button', { name: person.name, exact: true }).first();
  await chip.scrollIntoViewIfNeeded();
  await expect(chip).toHaveAttribute('aria-haspopup', 'dialog');
  // the honorific follows the name in the line, outside the button
  if (person.honorific) await expect(chip.locator('xpath=ancestor::*[contains(@class, "who")][1]')).toContainText(`${person.name} ${person.honorific}`);
  await chip.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: titleOf(person) });
  await expect(dialog).toBeVisible();
  // the card says what the line called the person, when it differs from the card's full name
  if (h !== person.full) await expect(dialog.locator('.cx-tap')).toHaveText(h);
  await expect(dialog.locator('.cx-line')).toHaveText(person.card);
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(chip).toBeFocused();
});
