// manqara-questions.js — فئات لعبة منقرة
// الشكل: كاتيجوري رئيسي [ id, الاسم, [ [مفتاح, اسم الفئة الفرعية, اسم الرسمة], ... ] ]
// كل فئة فرعية لها 6 أسئلة: اثنين 200، اثنين 400، اثنين 600. نضيفها بعدين في questions بالشكل:
//   { v: 200, q: 'نص السؤال', a: 'الجواب' }
const G = [
  ['general', 'أسئلة عامة', [
    ['history', 'تاريخ', 'column'], ['geo', 'جغرافيا', 'globe'], ['science', 'علوم', 'flask'],
    ['islamic', 'ثقافة إسلامية', 'crescent'], ['arabic', 'لغة عربية', 'book'], ['proverbs', 'أمثال وحكم', 'scroll'],
    ['tech', 'تقنية', 'laptop'], ['food', 'أكل ومطاعم', 'burger'], ['cars', 'سيارات', 'car'], ['riddles', 'ألغاز وذكاء', 'bulb']
  ]],
  ['football', 'كرة قدم', [
    ['players', 'لاعبين', 'person'], ['clubs', 'أندية', 'shield'], ['national', 'منتخبات', 'flag'],
    ['worldcup', 'كأس العالم', 'trophy'], ['saudi', 'الدوري السعودي', 'ball'], ['europe', 'الدوريات الأوروبية', 'star'],
    ['coaches', 'مدربين', 'whistle'], ['stadiums', 'ملاعب', 'stadium'], ['records', 'أرقام قياسية', 'target'], ['transfers', 'انتقالات', 'arrows']
  ]],
  ['movies', 'أفلام ومسلسلات', [
    ['foreign', 'أفلام أجنبية', 'clap'], ['arab', 'أفلام عربية', 'camera'], ['gulf', 'مسلسلات خليجية', 'tv'],
    ['series', 'مسلسلات أجنبية', 'tv'], ['anime', 'أنمي', 'face'], ['cartoon', 'كرتون', 'face'],
    ['actors', 'ممثلين', 'person'], ['comedy', 'كوميديا', 'mask'], ['horror', 'رعب', 'ghost'], ['songs', 'أغاني وفنانين', 'mic']
  ]],
  ['games', 'ألعاب فيديو', [
    ['shooter', 'ألعاب تصويب', 'target'], ['racing', 'سباقات', 'wheel'], ['fifa', 'ألعاب رياضية', 'ball'],
    ['open', 'عالم مفتوح', 'globe'], ['nintendo', 'نينتندو', 'pad'], ['retro', 'ألعاب قديمة', 'pad'],
    ['mobile', 'ألعاب جوال', 'phone'], ['chars', 'شخصيات ألعاب', 'person'], ['esports', 'رياضات إلكترونية', 'trophy'], ['consoles', 'أجهزة ألعاب', 'pad']
  ]],
  ['saudi', 'السعودية والخليج', [
    ['cities', 'مدن ومناطق', 'pin'], ['past', 'تاريخ المملكة', 'scroll'], ['gulf', 'دول الخليج', 'flag'],
    ['food', 'أكلات شعبية', 'cup'], ['dialect', 'لهجات وكلمات', 'book'], ['places', 'أماكن سياحية', 'palm'],
    ['customs', 'عادات وتقاليد', 'tent'], ['famous', 'مشاهير', 'star'], ['brands', 'شركات ومحلات', 'bag'], ['events', 'مناسبات ومهرجانات', 'trophy']
  ]]
];
module.exports = G.flatMap(([g, gname, subs]) =>
  subs.map(([k, name, icon]) => ({ id: g + '_' + k, group: gname, name, icon, questions: [] })));
