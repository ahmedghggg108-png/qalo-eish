// manqara-questions.js — فئات لعبة منقرة
// الشكل: كاتيجوري رئيسي [ id, الاسم, [ [مفتاح, اسم الفئة الفرعية, اسم الرسمة], ... ] ]
// أسئلة كل فئة (5 قوائم × 6 أسئلة) موجودة في manqara-bank.js بمفتاح الفئة: group_key مثل general_space
const BANK = require('./manqara-bank');
const G = [
  ['general', 'أسئلة عامة', [
    ['history', 'تاريخ', 'column'], ['science', 'علوم', 'flask'], ['space', 'الفضاء والكواكب', 'planet'],
    ['body', 'جسم الإنسان', 'heart'], ['inventions', 'اختراعات واكتشافات', 'gear'], ['records', 'الأكبر والأطول والأسرع', 'medal'],
    ['economy', 'اقتصاد ومال', 'coin'], ['arabic', 'لغة عربية', 'book'], ['proverbs', 'أكمل المثل', 'scroll'],
    ['tech', 'تقنية', 'laptop'], ['riddles', 'ألغاز وذكاء', 'bulb'],
    ['logo_super', 'شعارات سوبرماركت', 'cart'], ['logo_clubs', 'شعارات أندية', 'shield'], ['logo_food', 'شعارات مطاعم وكافيهات', 'cup'],
    ['logo_cars', 'شعارات سيارات', 'wheel'], ['logo_tech', 'شعارات تطبيقات وشركات', 'phone'], ['logo_brands', 'شعارات ماركات', 'bag']
  ]],
  ['din', 'الدين', [
    ['quran', 'آيات من القرآن', 'quran'], ['hadith', 'أحاديث', 'pen'], ['general', 'عامة', 'crescent']
  ]],
  ['football', 'كرة قدم', [
    ['players', 'لاعبين', 'person'], ['clubs', 'أندية', 'shield'], ['national', 'منتخبات', 'flag'], ['worldcup', 'كأس العالم', 'trophy'],
    ['saudi', 'الدوري السعودي', 'ball'], ['epl', 'الدوري الإنجليزي', 'bigben'], ['laliga', 'الدوري الإسباني', 'sun'],
    ['madrid', 'ريال مدريد', 'jerseyWhite'], ['barca', 'برشلونة', 'jerseyBarca'],
    ['messi', 'مسيرة ميسي', 'jersey10'], ['ronaldo', 'مسيرة كريستيانو', 'jersey7'],
    ['coaches', 'مدربين', 'whistle'], ['stadiums', 'ملاعب', 'stadium'], ['records', 'أرقام قياسية', 'target'], ['transfers', 'انتقالات', 'arrows']
  ]],
  ['movies', 'أفلام', [
    ['foreign', 'أفلام أجنبية', 'clap'], ['arab', 'أفلام عربية', 'camera'], ['anime', 'أنمي', 'face'], ['cartoon', 'كرتون الطفولة', 'face'],
    ['actors', 'ممثلين', 'person'], ['emoji', 'خمّن الفيلم بالإيموجي', 'emoji'], ['quotes', 'عبارات مشهورة', 'quotes'], ['oscars', 'الأوسكار', 'oscar']
  ]],
  ['series', 'مسلسلات', [
    ['general', 'عامة', 'tv'], ['brba', 'بريكنغ باد', 'brba'], ['got', 'لعبة العروش', 'throne'], ['friends', 'فريندز', 'couch'],
    ['stranger', 'ستراينجر ثينجز', 'lights'], ['heist', 'بيت الورق', 'dali'], ['squid', 'لعبة الحبار', 'squid'],
    ['peaky', 'بيكي بلايندرز', 'cap'], ['taash', 'طاش ما طاش', 'ghutra']
  ]],
  ['games', 'ألعاب فيديو', [
    ['fortnite', 'فورتنايت', 'umbrella'], ['rocket', 'روكت ليج', 'rocketcar'], ['pubg', 'ببجي', 'pan'],
    ['minecraft', 'ماينكرافت', 'cube'], ['gta', 'جي تي أي', 'gta'], ['cod', 'كول أوف ديوتي', 'tags'],
    ['fc', 'إي إيه إف سي (فيفا)', 'futcard'], ['story', 'ألعاب تختيم', 'hundred'], ['nintendo', 'ماريو ونينتندو', 'mushroom'], ['mobile', 'ألعاب الجوال', 'phone']
  ]],
  ['geo', 'جغرافيا', [
    ['flags', 'أعلام الدول', 'flag'], ['landmarks', 'معالم وأماكن', 'pyramid'], ['map', 'دول على الخريطة', 'map'],
    ['capitals', 'عواصم', 'pin'], ['currency', 'عملات ولغات', 'coin']
  ]],
  ['saudi', 'السعودية والخليج', [
    ['cities', 'مدن ومناطق', 'pin'], ['past', 'تاريخ المملكة', 'scroll'], ['gulf', 'دول الخليج', 'flag'],
    ['food', 'أكلات شعبية', 'cup'], ['dialect', 'لهجات وكلمات', 'book'], ['places', 'أماكن سياحية', 'palm'],
    ['customs', 'عادات وتقاليد', 'tent'], ['famous', 'مشاهير', 'star'], ['brands', 'شركات ومحلات', 'bag'], ['events', 'مناسبات ومهرجانات', 'trophy']
  ]],
  ['sports', 'رياضة', [
    ['nba', 'كرة السلة (إن بي إيه)', 'basketball'], ['f1', 'فورمولا 1', 'wheel'], ['ufc', 'يو إف سي والملاكمة', 'glove'], ['olympics', 'الأولمبياد', 'trophy']
  ]]
];
module.exports = G.flatMap(([g, gname, subs]) =>
  subs.map(([k, name, icon]) => ({ id: g + '_' + k, group: gname, name, icon, lists: (BANK[g + '_' + k] || []).map(l => l.map(([v, q, a, img]) => ({ v, q, a, img }))) })));
