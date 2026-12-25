// The topics a ruling lesson is filed under in «فهرس» → «أحكام» (Point.topic in schema.ts; knowledge-layer spec §3.7).
// The topic is a navigation label, the app's own classification (D64's device precedent): what the ruling says is in
// the lesson's sentences, from the scholars. A fixed list: an id is never renamed or reused.
export const RULING_TOPICS = [
  'aqida',
  'qalb',
  'tahara',
  'salah',
  'zakah',
  'siyam',
  'hajj',
  'qital',
  'food',
  'trade',
  'nikah',
  'talaq',
  'wasiyya',
  'qisas',
  'yamin',
  'shahada',
  'adab',
  'usul',
  'other',
] as const;
export type RulingTopic = (typeof RULING_TOPICS)[number];

/** The plain names a reader sees. «الحلف واليمين», never «الأيمان», which a reader takes for الإيمان (faith). */
export const topicLabels: Record<RulingTopic, string> = {
  aqida: 'العقيدة والتوحيد',
  qalb: 'الإخلاص والتوبة والشكر والذكر',
  tahara: 'الطهارة',
  salah: 'الصلاة',
  zakah: 'الزكاة والصدقة والإنفاق',
  siyam: 'الصيام',
  hajj: 'الحج والعمرة',
  qital: 'القتال في سبيل الله',
  food: 'الطعام والشراب',
  trade: 'البيع والربا والدَّين',
  nikah: 'الزواج',
  talaq: 'الطلاق والعِدّة والرضاع',
  wasiyya: 'الوصية والميراث',
  qisas: 'القصاص والحدود',
  yamin: 'الحلف واليمين',
  shahada: 'القضاء والشهادة وتوثيق الدَّين',
  adab: 'الآداب والأخلاق',
  usul: 'مصادر الأحكام وقواعدها',
  other: 'أحكام أخرى',
};
