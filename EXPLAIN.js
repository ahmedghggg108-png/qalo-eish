/* explain.js — شرح الطور على الشاشة الكبيرة (مشاهد متحركة + صوت المتصفح العربي)
   لإضافة طور جديد: أضف مدخل جديد داخل MODES بنفس الشكل { name, scenes: [{ text, dur, draw(c, t) }] }
   - text: نص الشرح (يطلع صوت + ترجمة على الشاشة)
   - dur: أقل مدة للمشهد بالثواني (المشهد ينتظر الصوت يخلص قبل ما ينتقل)
   - draw(c, t): يرسم على الكانفس 1280×600 و t = ثواني من بداية المشهد */
(function () {
  var W = 1280, H = 600;
  var GOLD = '#f2b66b', DARK = '#2a1a10', BROWN = '#8c5230', RED = '#e0574a', BLUE = '#4a7fe0';
  var FONT = 'Cairo, Tahoma, Arial';

  // ---------- أدوات رسم ----------
  function rr(c, x, y, w, h, r) {
    c.beginPath(); c.moveTo(x + r, y);
    c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
  }
  function ease(p) { p = Math.max(0, Math.min(1, p)); return p * p * (3 - 2 * p); }
  function pop(p) { p = Math.max(0, Math.min(1, p)); return 1 + Math.sin(p * Math.PI) * 0.18 * (1 - p) * 2 - (1 - p) * (1 - p) * 0.9; }
  function seg(t, a, b) { return ease((t - a) / (b - a)); }
  function text(c, s, x, y, size, color, maxW) {
    c.font = '700 ' + size + 'px ' + FONT; c.fillStyle = color || '#fff';
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.direction = 'rtl';
    if (maxW) c.fillText(s, x, y, maxW); else c.fillText(s, x, y);
  }
  function box(c, x, y, w, h, fill, stroke, lw) {
    rr(c, x, y, w, h, 16); c.fillStyle = fill; c.fill();
    if (stroke) { c.lineWidth = lw || 4; c.strokeStyle = stroke; c.stroke(); }
  }
  function frame(c, title) {
    c.fillStyle = DARK; c.fillRect(0, 0, W, H);
    c.lineWidth = 10; c.strokeStyle = GOLD; rr(c, 10, 10, W - 20, H - 20, 28); c.stroke();
    text(c, title, W / 2, 46, 32, GOLD);
  }
  function wrap(c, s, size, maxW) {
    c.font = '700 ' + size + 'px ' + FONT;
    var words = s.split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var test = cur ? cur + ' ' + w : w;
      if (c.measureText(test).width > maxW && cur) { lines.push(cur); cur = w; } else cur = test;
    });
    if (cur) lines.push(cur);
    return lines;
  }
  function subtitle(c, s) {
    var lines = wrap(c, s, 30, 1100), h = lines.length * 40 + 24, y0 = H - 34 - h;
    c.fillStyle = 'rgba(0,0,0,.55)'; rr(c, 90, y0, 1100, h, 16); c.fill();
    lines.forEach(function (l, i) { text(c, l, W / 2, y0 + 12 + 20 + i * 40, 30, '#ffffff'); });
  }
  function dots(c, idx, n) {
    for (var i = 0; i < n; i++) {
      c.beginPath(); c.arc(W / 2 + (i - (n - 1) / 2) * 26, 570, 7, 0, Math.PI * 2);
      c.fillStyle = i === idx ? GOLD : 'rgba(242,182,107,.3)'; c.fill();
    }
  }
  function answerRow(c, x, y, w, n, ans, pts, shown, ownerColor) {
    box(c, x, y, w, 52, shown ? (ownerColor || BROWN) : '#4a2c1a', GOLD, 4);
    c.beginPath(); c.arc(x + w - 34, y + 26, 19, 0, Math.PI * 2); c.fillStyle = GOLD; c.fill();
    text(c, String(n), x + w - 34, y + 28, 24, DARK);
    if (shown) { text(c, ans, x + w / 2 + 20, y + 28, 32, '#fff'); text(c, String(pts), x + 70, y + 28, 32, '#fff'); }
    else text(c, '. . . . . . . .', x + w / 2, y + 28, 32, 'rgba(255,255,255,.55)');
  }

  // ---------- المشاهد: قالوا إيش؟ (فاميلي فيود) ----------
  var FAMILY = [
    { dur: 7, text: 'أهلاً فيكم في «قالوا إيش؟». لعبة سؤالها: وش قالوا أغلب الناس؟',
      draw: function (c, t) {
        frame(c, 'كيف نلعب؟');
        var s = pop(t / 1.2) * 1;
        c.save(); c.translate(W / 2, 230); c.scale(s, s);
        text(c, 'قالوا إيش؟', 0, 0, 120, GOLD);
        c.restore();
        var p = seg(t, 1.5, 3);
        c.globalAlpha = p;
        text(c, 'اسأل مية شخص… وشوف مين يعرف إجاباتهم', W / 2, 340, 40, '#fff');
        c.globalAlpha = 1;
      } },
    { dur: 7, text: 'الفريق الأحمر والفريق الأزرق يتنافسون، والمقدم هو اللي يدير اللعبة.',
      draw: function (c, t) {
        frame(c, 'الفرق');
        var a = seg(t, 0.2, 1.4), b = seg(t, 0.8, 2);
        box(c, -300 + a * 420, 180, 280, 180, RED, '#fff', 5);
        text(c, 'الفريق الأحمر', -160 + a * 420, 270, 42, '#fff');
        box(c, 1300 - b * 420, 180, 280, 180, BLUE, '#fff', 5);
        text(c, 'الفريق الأزرق', 1440 - b * 420, 270, 42, '#fff');
        var h = seg(t, 2, 3);
        c.globalAlpha = h;
        box(c, 500, 400 - 30 * (1 - h), 280, 90, '#666', '#fff', 4);
        text(c, '🎤 المقدم', 640, 445 - 30 * (1 - h), 40, '#fff');
        c.globalAlpha = 1;
      } },
    { dur: 8, text: 'كل سؤال له خمس إجابات، وكل إجابة لها نقاط على قد ما قالها الناس.',
      draw: function (c, t) {
        frame(c, 'السؤال');
        var q = 'شيء تاكله في الفطور', n = Math.min(q.length, Math.floor(t * 9));
        text(c, q.slice(0, n), W / 2, 105, 50, '#fff');
        for (var i = 0; i < 5; i++) {
          var p = seg(t, 1 + i * 0.35, 1.6 + i * 0.35);
          c.globalAlpha = p;
          answerRow(c, 260, 150 + i * 62 + (1 - p) * 20, 760, i + 1, '', 0, false);
        }
        c.globalAlpha = 1;
      } },
    { dur: 7, text: 'يبدأ السؤال بالجرس. أول واحد يدق الجرس، هو اللي يجاوب أول.',
      draw: function (c, t) {
        frame(c, 'الجرس');
        var shake = t > 1 && t < 3 ? Math.sin(t * 40) * 0.25 * (1 - (t - 1) / 2) : 0;
        c.save(); c.translate(W / 2, 270); c.rotate(shake);
        c.font = '170px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = GOLD; c.fillText('🔔', 0, 0);
        c.restore();
        var win = t > 3.2;
        box(c, 140, 230, 260, 120, RED, win ? GOLD : '#fff', win ? 10 : 4);
        text(c, 'أحمر', 270, 290, 44, '#fff');
        box(c, 880, 230, 260, 120, BLUE, '#fff', 4);
        text(c, 'أزرق', 1010, 290, 44, '#fff');
        if (win) { text(c, 'الأحمر دق أول!', W / 2, 430, 50, GOLD); }
      } },
    { dur: 9, text: 'لو إجابتك على اللوحة، تنكشف وتاخذ نقاطها. وكل ما كانت أشهر، كانت نقاطها أعلى.',
      draw: function (c, t) {
        frame(c, 'كشف الإجابات');
        text(c, 'شيء تاكله في الفطور', W / 2, 100, 46, '#fff');
        var A = [['فول', 34], ['بيض', 26], ['جبنة', 18], ['عسل', 13], ['حليب', 9]];
        for (var i = 0; i < 5; i++) {
          var shown = t > 1.2 + i * 1.3;
          answerRow(c, 260, 145 + i * 62, 760, i + 1, A[i][0], A[i][1], shown, shown && i === 0 ? RED : null);
        }
      } },
    { dur: 8, text: 'وإذا قلت إجابة ما هي على اللوحة، تحسب خطأ. وبعد ثلاث أخطاء ينتقل الدور للفريق الثاني.',
      draw: function (c, t) {
        frame(c, 'الأخطاء');
        for (var i = 0; i < 3; i++) {
          var p = seg(t, 0.8 + i * 1.3, 1.3 + i * 1.3);
          if (p <= 0) continue;
          c.save(); c.translate(W / 2 + (i - 1) * 260, 270); var s = 0.6 + p * 0.4 + (p < 1 ? 0.15 : 0); c.scale(s, s);
          c.globalAlpha = p; text(c, '✖', 0, 0, 230, '#ff3b30'); c.restore();
        }
        if (t > 5) { c.globalAlpha = seg(t, 5, 5.8); text(c, 'الدور يروح للفريق الثاني', W / 2, 440, 48, GOLD); c.globalAlpha = 1; }
      } },
    { dur: 8, text: 'والفريق الفايز يختار التصنيف، ونقاط الإجابات كلها تنجمع له.',
      draw: function (c, t) {
        frame(c, 'النقاط');
        var cats = ['طعام', 'بيت', 'سفر', 'رياضة', 'تقنية'];
        cats.forEach(function (k, i) {
          var p = seg(t, 0.2 + i * 0.2, 0.8 + i * 0.2), sel = t > 3 && i === 2;
          c.globalAlpha = p; box(c, 120 + i * 220, 130, 190, 80, sel ? GOLD : BROWN, '#fff', 4);
          text(c, k, 215 + i * 220, 172, 36, sel ? DARK : '#fff'); c.globalAlpha = 1;
        });
        var fly = seg(t, 4, 6), total = Math.round(fly * 62);
        box(c, 140, 270, 300, 190, RED, '#fff', 5);
        text(c, 'الأحمر', 290, 312, 38, '#fff'); text(c, String(total), 290, 394, 90, '#fff');
        box(c, 840, 270, 300, 190, BLUE, '#fff', 5);
        text(c, 'الأزرق', 990, 312, 38, '#fff'); text(c, '0', 990, 394, 90, '#fff');
        if (t > 3.5 && t < 6) { c.globalAlpha = 1 - fly; text(c, '+62', 640 - fly * 350, 370, 70, GOLD); c.globalAlpha = 1; }
      } },
    { dur: 8, text: 'والفريق اللي يجمع أكثر نقاط هو الفايز. يلا نبدأ!',
      draw: function (c, t) {
        frame(c, 'الفايز');
        var s = pop(t / 1.4);
        c.save(); c.translate(W / 2, 220); c.scale(s, s); c.font = '190px ' + FONT; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = GOLD; c.fillText('🏆', 0, 0); c.restore();
        text(c, 'يلا نبدأ!', W / 2, 390, 80, '#fff');
        var cols = [RED, BLUE, GOLD, '#fff', '#3f8f4f'];
        for (var i = 0; i < 46; i++) {
          var x = (i * 97) % W, y = ((t * 140 + i * 53) % (H + 40)) - 20;
          c.save(); c.translate(x, y); c.rotate(t * 3 + i); c.fillStyle = cols[i % 5]; c.fillRect(-6, -3, 12, 6); c.restore();
        }
      } }
  ];

  // مدة كل مشهد داخل الفيديو = dur + ذيل صغير (نفس الحساب يستخدمه تصيير الفيديو والمشغّل)
  var VTAIL = 0.6;
  var MODES = { family: { name: 'قالوا إيش؟', scenes: FAMILY, video: { mp4: '/explain-family.mp4?v=1', webm: '/explain-family.webm?v=1' } } };
  function starts(m) { var a = [], t = 0; m.scenes.forEach(function (sc) { a.push(t); t += sc.dur + VTAIL; }); a.push(t); return a; }

  // ---------- المشغّل ----------
  var S = { active: false, mode: null, idx: -1, t0: 0, speechDone: true, voiceOn: false, timer: null, opts: null };

  function pickVoice() {
    if (!window.speechSynthesis) return null;
    var v = speechSynthesis.getVoices() || [];
    return v.filter(function (x) { return /^ar[-_]SA/i.test(x.lang); })[0] || v.filter(function (x) { return /^ar/i.test(x.lang); })[0] || null;
  }

  function speak(s) {
    S.speechDone = true;
    var vol = S.opts && S.opts.getVolume ? S.opts.getVolume() : 1;
    var v = pickVoice();
    S.voiceOn = !!(v && vol > 0);
    if (!S.voiceOn) return;
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance(s);
      u.voice = v; u.lang = v.lang; u.rate = 0.95; u.pitch = 1; u.volume = Math.min(1, vol);
      S.speechDone = false;
      u.onend = u.onerror = function () { S.speechDone = true; };
      speechSynthesis.speak(u);
    } catch (e) { S.speechDone = true; }
  }

  function next() {
    var sc = MODES[S.mode].scenes;
    S.idx++;
    if (S.idx >= sc.length) return finish(true);
    S.t0 = performance.now();
    speak(sc[S.idx].text);
  }

  function tick() {
    if (!S.active) return;
    if (S.video) {
      var ct = S.video.currentTime, k = 0;
      for (var i = 0; i < S.vStarts.length - 1; i++) if (ct >= S.vStarts[i]) k = i;
      if (S.video.readyState >= 2 && k !== S.idx) { S.idx = k; speak(MODES[S.mode].scenes[k].text); }
      if (S.opts && S.opts.redraw) S.opts.redraw();
      return;
    }
    var sc = MODES[S.mode].scenes[S.idx];
    var el = (performance.now() - S.t0) / 1000;
    if (el >= sc.dur && (S.speechDone || !S.voiceOn)) next();
    else if (el >= sc.dur + 9) next();   // أمان لو الصوت علق
    if (S.active && S.opts && S.opts.redraw) S.opts.redraw();
  }

  function finish(done) {
    var cb = S.opts && S.opts.onEnd;
    stop();
    if (cb) cb(!!done);
  }

  function startScenes() {
    S.video = null; S.idx = -1; S.t0 = performance.now();
    next();
  }

  function startVideo(m) {
    var v = document.createElement('video');
    var can = v.canPlayType('video/mp4; codecs="avc1.42E01E, mp4a.40.2"');
    v.src = (can || !v.canPlayType('video/webm')) ? m.video.mp4 : m.video.webm;
    v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous';
    v.volume = Math.min(1, S.opts.getVolume ? S.opts.getVolume() : 0.7);
    var failed = false;
    function fallback() { if (failed || !S.active) return; failed = true; try { v.pause(); } catch (e) {} startScenes(); }
    v.addEventListener('error', fallback);
    v.addEventListener('ended', function () { if (S.active && S.video === v) finish(true); });
    S.video = v; S.vStarts = starts(m); S.idx = -1;
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () { v.muted = true; var p2 = v.play(); if (p2 && p2.catch) p2.catch(fallback); });
  }

  function start(modeId, opts) {
    if (!MODES[modeId]) return false;
    stop();
    S.active = true; S.mode = modeId; S.idx = -1; S.opts = opts || {}; S.video = null;
    if (MODES[modeId].video) startVideo(MODES[modeId]); else startScenes();
    S.timer = setInterval(tick, 33);
    return true;
  }

  function stop() {
    S.active = false;
    if (S.video) { try { S.video.pause(); S.video.removeAttribute('src'); S.video.load(); } catch (e) {} S.video = null; }
    if (S.timer) { clearInterval(S.timer); S.timer = null; }
    try { if (window.speechSynthesis) speechSynthesis.cancel(); } catch (e) {}
  }

  // يُستدعى من drawScreen: يرسم المشهد الحالي
  function draw(c) {
    if (!S.active) return false;
    if (S.video) {
      if (S.video.readyState >= 2) c.drawImage(S.video, 0, 0, W, H);
      else { c.fillStyle = DARK; c.fillRect(0, 0, W, H); text(c, 'جاري تحميل الشرح…', W / 2, H / 2, 40, GOLD); }
      return true;
    }
    var m = MODES[S.mode], sc = m.scenes[S.idx];
    if (!sc) return false;
    var t = (performance.now() - S.t0) / 1000;
    c.save();
    sc.draw(c, t);
    subtitle(c, sc.text);
    dots(c, S.idx, m.scenes.length);
    c.restore();
    return true;
  }

  if (window.speechSynthesis) { try { speechSynthesis.getVoices(); speechSynthesis.onvoiceschanged = function () {}; } catch (e) {} }

  // للتصيير خارج اللعبة (يبني الفيديو): يرسم لقطة مشهد idx عند الثانية t
  function frameAt(c, modeId, idx, t) {
    var m = MODES[modeId], sc = m.scenes[idx];
    sc.draw(c, t);
    subtitle(c, sc.text); dots(c, idx, m.scenes.length);
  }
  window.GameExplain = { frameAt: frameAt, starts: starts, VTAIL: VTAIL, modes: MODES, start: start, stop: stop, draw: draw, isActive: function () { return S.active; } };
})();
