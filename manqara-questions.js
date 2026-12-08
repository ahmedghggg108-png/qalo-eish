// manqara-questions.js — فئات لعبة منقرة
// كل فئة لها 6 أسئلة: اثنين 200، اثنين 400، اثنين 600.
// دحين اللوبي يحتاج الأسماء بس. الأسئلة نضيفها بعدين في الحقل questions بالشكل:
//   { v: 200, q: 'نص السؤال', a: 'الجواب' }
// أضف فئة جديدة = انسخ سطر وغيّر id (إنجليزي بدون مسافات) و name.
module.exports = [
  { id: 'general',  name: 'أسئلة عامة',   questions: [] },
  { id: 'football', name: 'كرة قدم',      questions: [] },
  { id: 'history',  name: 'تاريخ',        questions: [] },
  { id: 'geo',      name: 'جغرافيا',      questions: [] },
  { id: 'science',  name: 'علوم',         questions: [] },
  { id: 'movies',   name: 'أفلام ومسلسلات', questions: [] },
  { id: 'games',    name: 'ألعاب فيديو',  questions: [] },
  { id: 'cars',     name: 'سيارات',       questions: [] },
  { id: 'food',     name: 'أكل ومطاعم',   questions: [] },
  { id: 'islamic',  name: 'ثقافة إسلامية', questions: [] },
  { id: 'arabic',   name: 'لغة عربية وأمثال', questions: [] },
  { id: 'tech',     name: 'تقنية',        questions: [] }
];