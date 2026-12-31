// Warnings read and cleared (a warning asks a person to look; this is the record that someone did). Each entry names
// its rule, verse, place and the exact text the warning quotes, and says why it is cleared, with the scholars' words
// that show it. The gate drops a warning only while all four match, so a changed sentence, label or heading brings it
// back to be read again; and it reports an entry that no longer matches anything, so this list never goes stale.
// Only a warning can be cleared, never an error. A rule that warns wrongly on a whole kind of case is narrowed in
// rules.ts or cards.ts instead (as place-dispute was); this list is for the single cases a rule cannot tell apart.
import type { RuleId } from './rules.ts';

export type Cleared = { rule: RuleId; key: string; where: string; text: string; why: string };

export const CLEARED: Cleared[] = [
  {
    rule: 'isr-holder',
    key: '2:61',
    where: 'points[2].views[1]',
    text: 'الخبز النقي مع اللحم',
    why: 'a view on what «طعام واحد» means, which al-Tabari gives beside the others: «وهو"السلوى" في قول بعض أهل التأويل، وفي قول وهب بن منبه هو"الخبز النقي مع اللحم"» (tabari:2:61); not a story detail told from the books of the Jews and Christians',
  },
  {
    rule: 'isr-holder',
    key: '2:71',
    where: 'points[6].views[1]',
    text: 'خوف الفضيحة بظهور القاتل',
    why: 'a view on why they nearly did not slaughter it, which al-Tabari reports («وقال آخرون») and holds himself as one of the two reasons of his own view (the view «للأمرين معًا», tabari:2:71); not a story detail',
  },
  {
    rule: 'isr-holder',
    key: '2:248',
    where: 'points[3].views[1]',
    text: 'ساقت الملائكة الدواب التي حملته',
    why: 'a view on what «تحمله الملائكة» means, as al-Tabari gives it: «وقال آخرون: معنى ذلك: تسوق الملائكة الدواب التي تحمله» (tabari:2:248), and answers in the view he prefers; the story details of that report (the cart and the cows) are not told',
  },
  {
    rule: 'unnamed-fold',
    key: '2:238',
    where: 'points[2]',
    text: 'أيّ صلاة هي الصلاة ⟦2:238:5⟧؟',
    why: 'the Sunnah names it: Ibn Kathir, «فقد ثبتت السنة بأنها العصر» (ibn-kathir:2:238, in this point), and al-Tabari and Ibn Kathir prefer «صلاة العصر». «لم يسمّه القرآن» is for what nothing names and knowing it brings no benefit (Ibn Taymiyya, «مقدمة في أصول التفسير» p. 43, the explainer card «لماذا لا نبحث عمّا لم يسمّه القرآن؟»); here the answer is known, so the point stays a disagreement with the preferred view named',
  },
];

/** whether a warning at verse `key` is one read and cleared above */
export const isCleared = (key: string | undefined, i: { rule: string; level: string; where: string; text: string }) =>
  i.level === 'warning' && !!key && CLEARED.some((c) => c.rule === i.rule && c.key === key && c.where === i.where && c.text === i.text);

/** the entries for verse `key` that match none of its issues: stale, to be removed */
export const staleClears = (key: string, issues: { rule: string; where: string; text: string }[]) =>
  CLEARED.filter((c) => c.key === key && !issues.some((i) => c.rule === i.rule && c.where === i.where && c.text === i.text));
