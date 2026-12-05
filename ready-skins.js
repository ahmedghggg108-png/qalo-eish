/* ready-skins.js — السكنات الجاهزة (يُحمَّل قبل char3d.js)
   كل سكن: { id, name, build(look) } ويرجّع Group
   لازم يحط g.userData.head = { obj, r, sy } عشان القبعات والنظارات واللحية تركب عليه
   السكن الوحيد الباقي: الشبح
   - look.color : لون الشبح
   - look.shirt : لون القميص (none = بدون)
   - look.jacket: لون البدلة/الجاكيت (none = بدون)
   - look.neck  : 'chain' = قلادة ذهبية
   - look.noFace: true = بدون عيون وفم (يستعمله المسرح)
   - look.tie   : لون الكرافتة (إذا 'none' أو ما فيه = بدون كرافتة) */
(function () {
  var list = window.READY_SKINS = window.READY_SKINS || [];

  function reg(s) {
    for (var i = list.length - 1; i >= 0; i--) if (list[i].id === s.id) list.splice(i, 1);
    list.push(s);
  }

  // احذف أي سكنات قديمة انسجلت قبل (احتياط)
  for (var j = list.length - 1; j >= 0; j--) if (list[j].id !== 'ghost') list.splice(j, 1);

  // ================= الشبح =================
  reg({
    id: 'ghost', name: 'شبح',
    build: function (look) {
      var K = window.SkinKit, T = window.THREE;
      var c = look.color || '#ffffff';
      var g = new T.Group();
      var body = new T.Group(); g.add(body);

      var pts = [[0.001, 0.3], [0.3, 0.3], [0.34, 0.55], [0.33, 0.95], [0.29, 1.3], [0.2, 1.52], [0.08, 1.6], [0.001, 1.62]]
        .map(function (p) { return new T.Vector2(p[0], p[1]); });
      var shell = new T.Mesh(new T.LatheGeometry(pts, 32), K.mat(c, { rough: 0.5, side: T.DoubleSide, opacity: 0.94 }));
      body.add(shell);
      // حافة سفلية متموجة
      for (var i = 0; i < 7; i++) {
        var a = i / 7 * Math.PI * 2;
        var b = K.ball(body, 0.11, c, Math.cos(a) * 0.24, 0.3, Math.sin(a) * 0.24, { rough: 0.5, opacity: 0.94 });
        b.scale.set(1, 1.5, 1);
      }
      var head = new T.Group(); head.position.y = 1.3; body.add(head);
      if (!look.noFace) {   // المسرح يمرر noFace = بدون عيون وفم
        [-1, 1].forEach(function (s) {
          var e = K.ball(head, 0.05, '#111111', s * 0.1, 0.03, 0.255, { rough: 0.2 });
          e.scale.set(0.8, 1.5, 0.5);
        });
        var m = K.ball(head, 0.04, '#111111', 0, -0.1, 0.27, { rough: 0.3 }); m.scale.set(1, 1.3, 0.5);
      }
      // أيدي
      [-1, 1].forEach(function (s) {
        var h = K.ball(body, 0.07, c, s * 0.34, 0.95, 0.08, { rough: 0.5, opacity: 0.94 }); h.scale.set(1, 1.5, 1);
      });

      // ===== اللبس الرسمي =====
      var hasJacket = look.jacket && look.jacket !== 'none';
      var hasShirt = look.shirt && look.shirt !== 'none';
      var shirtC = hasShirt ? look.shirt : '#f4f4f4';

      // قميص (اختياري، أو أبيض تحت البدلة)
      if (hasShirt || hasJacket) {
        var sp = [[0.312, 0.31], [0.352, 0.55], [0.342, 0.95], [0.322, 1.12]]
          .map(function (p) { return new T.Vector2(p[0], p[1]); });
        body.add(new T.Mesh(new T.LatheGeometry(sp, 32), K.mat(shirtC, { rough: 0.8, side: T.DoubleSide })));
        var collar = new T.Mesh(new T.TorusGeometry(0.322, 0.016, 8, 32), K.mat(shirtC, { rough: 0.8 }));
        collar.position.y = 1.12; collar.rotation.x = Math.PI / 2; body.add(collar);
        // رفرف الياقة
        [-1, 1].forEach(function (s) {
          var w = K.box(body, 0.07, 0.08, 0.012, shirtC, s * 0.055, 1.105, 0.322, { rough: 0.8 });
          w.rotation.z = -s * 0.55;
        });
      }

      // بدلة: جاكيت + طية الصدر + أزرار + منديل الجيب
      if (hasJacket) {
        var jc = look.jacket, jd = K.shade ? K.shade(jc, 0.78) : jc;
        var jp = [[0.337, 0.31], [0.377, 0.55], [0.367, 0.95], [0.345, 1.06]]
          .map(function (p) { return new T.Vector2(p[0], p[1]); });
        body.add(new T.Mesh(new T.LatheGeometry(jp, 32), K.mat(jc, { rough: 0.85, side: T.DoubleSide })));
        var hem = new T.Mesh(new T.TorusGeometry(0.337, 0.012, 8, 32), K.mat(jc, { rough: 0.85 }));
        hem.position.y = 0.31; hem.rotation.x = Math.PI / 2; body.add(hem);
        // قميص ظاهر في فتحة الجاكيت
        K.box(body, 0.13, 0.3, 0.012, shirtC, 0, 0.91, 0.372, { rough: 0.8 });
        // طيّات الصدر
        [-1, 1].forEach(function (s) {
          var lp = K.box(body, 0.075, 0.34, 0.016, jd, s * 0.082, 0.9, 0.372, { rough: 0.8 });
          lp.rotation.z = s * 0.22;
        });
        // أزرار
        [0.62, 0.5].forEach(function (y) { K.ball(body, 0.018, '#111111', 0, y, 0.382, { rough: 0.3 }); });
        // منديل الجيب
        var pk = K.box(body, 0.07, 0.04, 0.012, '#ffffff', 0.2, 0.82, 0.318, { rough: 0.8 });
        pk.rotation.y = 0.55; pk.rotation.z = 0.15;
      }

      // كرافتة (تطلع قدام اللبس)
      var zo = hasJacket ? 0.06 : (hasShirt ? 0.03 : 0);
      if (look.tie && look.tie !== 'none') {
        var tc = look.tie;
        K.box(body, 0.09, 0.07, 0.05, tc, 0, 1.12, 0.305 + zo, { rough: 0.6 });
        var blade = K.box(body, 0.11, 0.3, 0.025, tc, 0, 0.94, 0.338 + zo, { rough: 0.6 });
        blade.rotation.x = 0.06;
        var tip = K.box(body, 0.08, 0.06, 0.025, tc, 0, 0.77, 0.345 + zo, { rough: 0.6 });
        tip.rotation.x = 0.06;
      }

      // قلادة ذهبية (اختيارية)
      if (look.neck === 'chain') {
        var gold = '#f2c230', cr = hasJacket ? 0.352 : (hasShirt ? 0.335 : 0.322);
        var ring = new T.Mesh(new T.TorusGeometry(cr, 0.011, 8, 40), K.mat(gold, { rough: 0.25, metal: 0.9 }));
        ring.position.y = 1.07; ring.rotation.x = Math.PI / 2; body.add(ring);
        var pz = (hasJacket ? 0.385 : (hasShirt ? 0.36 : 0.345)) + 0.03;
        K.box(body, 0.008, 0.12, 0.008, gold, 0, 1.01, pz - 0.01, { rough: 0.25, metal: 0.9 });
        var pend = K.cyl(body, 0.04, 0.04, 0.012, gold, 0, 0.93, pz, { rough: 0.25, metal: 0.9 });
        pend.rotation.x = Math.PI / 2;
      }

      g.userData.head = { obj: head, r: 0.26, sy: 1 };
      g.userData.tick = function (t) {
        body.position.y = 0.08 + Math.sin(t * 1.6) * 0.06;   // يطير
        head.rotation.y = Math.sin(t * 0.8) * 0.1;
      };
      return g;
    }
  });
})();
