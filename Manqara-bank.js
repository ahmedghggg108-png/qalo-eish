// manqara-bank.js — بنك الأسئلة. لكل فئة (id) 5 قوائم، وكل قائمة 6 أسئلة بالترتيب: 200,200,400,400,600,600
// السؤال: [القيمة, السؤال, الجواب, الصورة (اختياري: نص SVG)]
// القائمة تنلعب كاملة بلعبة وحدة، وما تنعاد لنفس منشئ الغرفة (السيرفر يحفظ اللي لعبه).
const S = b => '<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" stroke="#111" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">' + b + '</svg>';
const I = {
  earth: S('<circle cx="50" cy="50" r="38" fill="#4fb3ea"/><path d="M30 34q10-8 16 0t-4 12-12 4-4-10zM56 56q8-4 12 2t-4 10-10-4z" fill="#5cc26a"/>'),
  mars: S('<circle cx="50" cy="50" r="38" fill="#d9532b"/><circle cx="38" cy="40" r="6" fill="#b83f1c"/><circle cx="60" cy="58" r="8" fill="#b83f1c"/>'),
  jupiter: S('<circle cx="50" cy="50" r="38" fill="#e8b27a"/><path d="M14 38q36 8 72 0M12 52q38 8 76 0M18 66q32 6 64 0" fill="none" stroke="#b9743c"/><ellipse cx="62" cy="58" rx="7" ry="4" fill="#c1440e"/>'),
  saturn: S('<circle cx="50" cy="50" r="26" fill="#e9cf8f"/><ellipse cx="50" cy="52" rx="45" ry="12" fill="none" stroke="#b79a55" stroke-width="6" transform="rotate(-18 50 52)"/>'),
  sun: S('<circle cx="50" cy="50" r="24" fill="#ffd23f"/><path d="M50 8v14M50 78v14M8 50h14M78 50h14M20 20l10 10M70 70l10 10M20 80l10-10M70 30l10-10" fill="none"/>'),
  moon: S('<circle cx="50" cy="50" r="38" fill="#d7d9de"/><circle cx="38" cy="40" r="7" fill="#b3b6bd"/><circle cx="62" cy="55" r="9" fill="#b3b6bd"/><circle cx="46" cy="68" r="5" fill="#b3b6bd"/>'),
  row: S('<circle cx="8" cy="50" r="3" fill="#9aa5ad"/><circle cx="18" cy="50" r="4" fill="#e8c882"/><circle cx="29" cy="50" r="4.5" fill="#4fb3ea"/><circle cx="40" cy="50" r="4" fill="#d9532b"/><circle cx="55" cy="50" r="9" fill="#e8b27a"/><circle cx="71" cy="50" r="8" fill="#e9cf8f"/><circle cx="83" cy="50" r="5" fill="#9fe3ea"/><circle cx="93" cy="50" r="5" fill="#3b64d8"/>'),
  mercury: S('<circle cx="50" cy="50" r="18" fill="#9aa5ad"/><circle cx="45" cy="45" r="3" fill="#7d8791"/><circle cx="56" cy="56" r="4" fill="#7d8791"/>'),
  venus: S('<circle cx="50" cy="50" r="34" fill="#f0d27a"/><path d="M20 42q30 10 60 0M18 58q32 8 64 0" fill="none" stroke="#d1a94a"/>'),
  uranus: S('<ellipse cx="50" cy="50" rx="12" ry="46" fill="none" stroke-width="4"/><circle cx="50" cy="50" r="28" fill="#9fe3ea"/>'),
  neptune: S('<circle cx="50" cy="50" r="34" fill="#3b64d8"/><path d="M22 40q28 8 56 0M24 62q26 6 52 0" fill="none" stroke="#fff"/>'),
  astronaut: S('<path d="M28 74q22-12 44 0v18H28z" fill="#fff"/><circle cx="50" cy="42" r="26" fill="#fff"/><rect x="33" y="30" width="34" height="24" rx="12" fill="#2b2f3a"/>'),
  rocket: S('<path d="M36 52L22 68l14-2zM64 52l14 16-14-2z" fill="#e23b3b"/><path d="M50 6q22 20 14 52H36Q28 26 50 6z" fill="#fff"/><circle cx="50" cy="34" r="7" fill="#4fb3ea"/><path d="M42 58h16l-8 28z" fill="#ff8a1f"/>'),
  sat: S('<rect x="38" y="38" width="24" height="24" fill="#9aa5ad"/><rect x="8" y="42" width="24" height="16" fill="#4fb3ea"/><rect x="68" y="42" width="24" height="16" fill="#4fb3ea"/><path d="M50 38V24" fill="none"/>'),
  comet: S('<path d="M62 38L12 88M68 42L30 90M60 30L8 62" fill="none" stroke="#9fd3ea"/><circle cx="72" cy="30" r="12" fill="#cfe9f5"/>'),
  telescope: S('<path d="M40 60l-12 30M48 56l12 34" fill="none"/><path d="M10 56l56-26 8 16-56 26z" fill="#6b7a8f"/><path d="M66 30l14-6 6 12-14 6z" fill="#9aa5ad"/>'),
  blackhole: S('<circle cx="50" cy="50" r="20" fill="#111"/><ellipse cx="50" cy="50" rx="44" ry="12" fill="none" stroke="#ff8a1f" stroke-width="6"/>'),
  galaxy: S('<circle cx="50" cy="50" r="38" fill="#2b2f6a"/><path d="M50 50q10-24 30-14M50 50q-10 24-30 14M50 50q24 10 14 30M50 50q-24-10-14-30" fill="none" stroke="#fff"/><circle cx="50" cy="50" r="6" fill="#ffd23f"/>')
};
module.exports = {
  general_space: [
    [ [200, 'ما اسم الكوكب الذي نعيش عليه؟', 'الأرض', I.earth],
      [200, 'أي كوكب يُعرف بالكوكب الأحمر؟', 'المريخ', I.mars],
      [400, 'ما أكبر كواكب المجموعة الشمسية؟', 'المشتري', I.jupiter],
      [400, 'أي كوكب تحيط به حلقات واضحة؟', 'زحل', I.saturn],
      [600, 'كم يستغرق ضوء الشمس تقريبًا ليصل إلى الأرض؟', 'حوالي 8 دقائق', I.sun],
      [600, 'ما اسم أول قمر صناعي أُطلق إلى الفضاء؟', 'سبوتنيك 1 (عام 1957)', I.sat] ],
    [ [200, 'ما اسم النجم الذي تدور حوله الأرض؟', 'الشمس', I.sun],
      [200, 'ما اسم القمر الطبيعي الوحيد للأرض؟', 'القمر', I.moon],
      [400, 'كم عدد كواكب المجموعة الشمسية؟', 'ثمانية', I.row],
      [400, 'ما أقرب كوكب إلى الشمس؟', 'عطارد', I.mercury],
      [600, 'أي كوكب يدور حول الشمس وهو مائل على جنبه تقريبًا؟', 'أورانوس', I.uranus],
      [600, 'على أي كوكب يقع أعلى جبل في المجموعة الشمسية (أوليمبوس مونس)؟', 'المريخ', I.mars] ],
    [ [200, 'ماذا نسمي الشخص المدرَّب الذي يسافر إلى الفضاء؟', 'رائد فضاء', I.astronaut],
      [200, 'ما اسم المجرة التي تقع فيها الأرض؟', 'درب التبانة', I.galaxy],
      [400, 'أي كوكب يُعرف بنجمة الصباح؟', 'الزهرة', I.venus],
      [400, 'ما اسم الكلبة التي دارت حول الأرض في الفضاء عام 1957؟', 'لايكا', I.rocket],
      [600, 'كم عدد أقمار كوكب المريخ؟', 'قمران (فوبوس وديموس)', I.mars],
      [600, 'ما اسم أكبر أقمار كوكب زحل؟', 'تيتان', I.saturn] ],
    [ [200, 'ما اسم الجسم المتوهج ذي الذيل الذي يقترب من الشمس؟', 'المذنّب', I.comet],
      [200, 'ما الجهاز الذي نستخدمه لرؤية النجوم البعيدة؟', 'التلسكوب', I.telescope],
      [400, 'ما أبعد كواكب المجموعة الشمسية عن الشمس؟', 'نبتون', I.neptune],
      [400, 'في أي كوكب توجد «البقعة الحمراء العظيمة»؟', 'المشتري', I.jupiter],
      [600, 'ما الجسم الذي لا يفلت منه الضوء بسبب جاذبيته الهائلة؟', 'الثقب الأسود', I.blackhole],
      [600, 'ما اسم المكوك الأمريكي الذي انفجر بعد إقلاعه عام 1986؟', 'تشالنجر', I.rocket] ],
    [ [200, 'ما شكل الأرض تقريبًا؟', 'كروية', I.earth],
      [200, 'كم عدد الأقمار الطبيعية للأرض؟', 'قمر واحد', I.moon],
      [400, 'كم تستغرق الأرض لتدور دورة كاملة حول الشمس؟', 'سنة (365 يومًا تقريبًا)', I.earth],
      [400, 'كم تستغرق الأرض لتدور دورة كاملة حول نفسها؟', '24 ساعة تقريبًا (يوم)', I.earth],
      [600, 'ما اسم التلسكوب الفضائي الشهير الذي أُطلق عام 1990؟', 'تلسكوب هابل', I.telescope],
      [600, 'ما اسم المهمة التي أنزلت أول إنسان على القمر عام 1969؟', 'أبولو 11', I.moon] ]
  ]
};
