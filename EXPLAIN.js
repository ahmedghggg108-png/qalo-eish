/* explain.js — شرح الطور على الشاشة الكبيرة (فيديو + صوت المتصفح العربي)
   الفيديو: qalo-esh.mp4 (1280×600 ومعه المؤثرات الصوتية) لازم يكون بنفس مجلد هذا الملف
   لإضافة طور جديد: أضف مدخل داخل MODES بالشكل { name, video, narration: [[الثانية, النص]] } */
(function () {
  var W = 1280, H = 600;
  var NARRATE = true;   // خلها false إذا ما تبي صوت المتصفح يقرأ الشرح

  var MODES = { family: { name: 'قالوا إيش؟', video: '/qalo-esh.mp4?v=1', narration: [
    [0.8, 'أهلاً فيكم في قالوا إيش'],
    [5.4, 'فريقين يتنافسون: الأحمر والأزرق،  والمقدّم بالنص'],
    [13.6, 'المقدّم يطرح سؤال: وش قالوا أغلب الناس؟'],
    [17.6, 'أشهر 5 إجابات مخفية بالشاشة،  خمّنوها!'],
    [21.3, 'أسرع واحد يدق الجرس يجاوب أول'],
    [24.5, 'إذا إجابته غلط، المقدم يفتح الجرس مرة ثانية'],
    [29.0, 'الإجابة الصح تنكشف وتنحسب لفريقك'],
    [33.8, 'والدور يصير لفريقه عشان يكمّل'],
    [38.2, 'الفريق يخمّن باقي الإجابات'],
    [42.8, 'كل إجابة أشهر،  نقاطها أعلى'],
    [47.4, 'الإجابة اللي مو موجودة بالشاشة تعتبر خطأ'],
    [54.8, 'ثلاث أخطاء،  ويجي دور السرقة!'],
    [59.7, 'الفريق الثاني عنده محاولة وحدة'],
    [63.2, 'إذا جاب إجابة صح يسرق كل نقاط السؤال!'],
    [69.8, 'وإذا السرقة فشلت، ما ياخذ النقاط'],
    [74.8, 'أسئلة جديدة،  وأكثر فريق يجمع نقاط يفوز'],
    [82.8, 'يلا نلعب']
  ] } };

  var S = { active: false, mode: null, opts: null, timer: null, video: null, line: 0, speaking: false, speakT0: 0, waiting: false, failedAt: 0, t0: 0 };

  function volume() { var v = S.opts && S.opts.getVolume ? S.opts.getVolume() : 1; return Math.max(0, Math.min(1, v)); }

  function pickVoice() {
    if (!window.speechSynthesis) return null;
    var v = speechSynthesis.getVoices() || [];
    return v.filter(function (x) { return /^ar[-_]SA/i.test(x.lang); })[0] || v.filter(function (x) { return /^ar/i.test(x.lang); })[0] || null;
  }

  function speak(text) {
    var voice = pickVoice();
    if (!NARRATE || !voice || volume() <= 0) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(text);
      u.voice = voice; u.lang = voice.lang; u.rate = 1.05; u.volume = volume();
      u.onend = u.onerror = function () { if (S.utter === u) S.speaking = false; };
      S.utter = u; S.speaking = true; S.speakT0 = performance.now();
      speechSynthesis.speak(u);
    } catch (e) { S.speaking = false; }
  }

  // المتصفح أحياناً يمنع الصوت قبل ما يضغط اللاعب: نشغّل صامت ونرجّع الصوت مع أول ضغطة
  function unmute() { if (S.video) { S.video.muted = false; if (S.active && !S.waiting && !S.video.ended) play(); } removeUnmute(); }
  function addUnmute() { addEventListener('pointerdown', unmute); addEventListener('keydown', unmute); }
  function removeUnmute() { removeEventListener('pointerdown', unmute); removeEventListener('keydown', unmute); }

  function play() {
    var v = S.video, p = v.play();
    if (p && p.catch) p.catch(function (err) {
      if (S.video !== v || !err || err.name !== 'NotAllowedError') return;
      v.muted = true; addUnmute();
      var q = v.play(); if (q && q.catch) q.catch(function () {});
    });
  }

  function fail() { if (!S.failedAt) S.failedAt = performance.now(); }

  function tick() {
    if (!S.active) return;
    var v = S.video, list = MODES[S.mode].narration;
    if (S.failedAt) {
      if (performance.now() - S.failedAt > 15000) return finish(true);
    } else {
      // لو الصوت علق ما نوقف الفيديو للأبد
      if (S.speaking && performance.now() - S.speakT0 > 12000) S.speaking = false;
      v.volume = volume() * (S.speaking ? 0.35 : 1);
      var due = S.line < list.length && v.currentTime >= list[S.line][0];
      if (due && S.speaking) {            // الفيديو ينتظر الجملة اللي قبل تخلص
        if (!S.waiting) { S.waiting = true; v.pause(); }
      } else {
        if (due) speak(list[S.line++][1]);
        if (S.waiting) { S.waiting = false; play(); }
      }
      if (v.ended && !S.speaking) return finish(true);
      if (!v.currentTime && performance.now() - S.t0 > 20000) fail();
    }
    if (S.opts && S.opts.redraw) S.opts.redraw();
  }

  function finish(done) {
    var cb = S.opts && S.opts.onEnd;
    stop();
    if (cb) cb(!!done);
  }

  function start(modeId, opts) {
    var m = MODES[modeId];
    if (!m) return false;
    stop();
    var v = document.createElement('video');
    v.preload = 'auto'; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('webkit-playsinline', '');
    v.onerror = function () { if (S.video === v) fail(); };
    v.src = m.video;
    S.active = true; S.mode = modeId; S.opts = opts || {}; S.video = v;
    S.line = 0; S.speaking = false; S.waiting = false; S.failedAt = 0; S.t0 = performance.now();
    v.volume = volume();
    play();
    S.timer = setInterval(tick, 33);
    return true;
  }

  function stop() {
    S.active = false; S.speaking = false; S.utter = null;
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    removeUnmute();
    if (S.video) { var v = S.video; S.video = null; try { v.pause(); v.removeAttribute('src'); v.load(); } catch (e) {} }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  }

  function message(c, text) {
    c.fillStyle = '#2a1a10'; c.fillRect(0, 0, W, H);
    c.font = '700 44px Cairo, Tahoma, Arial'; c.fillStyle = '#f2b66b';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
    c.fillText(text, W / 2, H / 2, 1200);
  }

  // يُستدعى من drawScreen: يرسم لقطة الفيديو الحالية على الشاشة
  function draw(c) {
    if (!S.active) return false;
    c.save();
    if (S.failedAt) message(c, 'ما قدرت أشغّل الفيديو • تأكد إن qalo-esh.mp4 موجود');
    else if (S.video.readyState < 2) message(c, '🎬 جاري تحميل الشرح...');
    else {
      c.drawImage(S.video, 0, 0, W, H);
      if (S.video.muted) {
        c.fillStyle = 'rgba(0,0,0,.7)'; c.fillRect(20, 20, 330, 50);
        c.font = '700 26px Cairo, Tahoma, Arial'; c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
        c.fillText('🔇 اضغط أي مكان للصوت', 185, 46);
      }
    }
    c.restore();
    return true;
  }

  if (window.speechSynthesis) { try { speechSynthesis.getVoices(); } catch (e) {} }

  window.GameExplain = { modes: MODES, start: start, stop: stop, draw: draw, isActive: function () { return S.active; } };
})();
