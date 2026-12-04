/* ready-skins.js — السكنات الجاهزة (يُحمَّل قبل char3d.js)
   كل سكن: { id, name, build(look) } ويرجّع Group
   لازم يحط g.userData.head = { obj, r, sy } عشان القبعات والنظارات واللحية تركب عليه
   (تم حذف سكن الدب نهائياً) */
(function () {
  var list = window.READY_SKINS = window.READY_SKINS || [];

  function reg(s) {
    for (var i = list.length - 1; i >= 0; i--) if (list[i].id === s.id) list.splice(i, 1);
    list.push(s);
  }

  // ================= رجل الثلج =================
  reg({
    id: 'snowman', name: 'رجل الثلج',
    build: function (look) {
      var K = window.SkinKit, T = window.THREE;
      var snow = look.color || '#ffffff';
      var g = new T.Group();
      var body = new T.Group(); g.add(body);

      // الكور الثلاث
      K.ball(body, 0.36, snow, 0, 0.34, 0, { rough: 0.9 });
      K.ball(body, 0.27, snow, 0, 0.88, 0, { rough: 0.9 });

      // أزرار فحم
      [0.98, 0.84, 0.70].forEach(function (y, i) {
        var z = Math.sqrt(Math.max(0.27 * 0.27 - (y - 0.88) * (y - 0.88), 0)) - 0.005;
        K.ball(body, 0.032, '#222222', 0, y, z);
      });

      // الراس
      var head = new T.Group(); head.position.y = 1.36; body.add(head);
      K.ball(head, 0.2, snow, 0, 0, 0, { rough: 0.9 });
      // عيون
      [-1, 1].forEach(function (s) {
        K.ball(head, 0.027, '#1a1a1a', s * 0.075, 0.06, 0.188);
      });
      // جزرة (الأنف)
      var nose = new T.Mesh(new T.ConeGeometry(0.035, 0.24, 16), K.mat('#ee8a2b', { rough: 0.6 }));
      nose.rotation.x = Math.PI / 2; nose.position.set(0, 0.0, 0.3); head.add(nose);
      // فم من فحم
      for (var i = -2; i <= 2; i++) {
        var a = i * 0.2;
        K.ball(head, 0.017, '#1a1a1a', Math.sin(a) * 0.12, -0.09 + Math.abs(i) * 0.012, Math.cos(a) * 0.12 + 0.07);
      }

      // الوشاح (لون التيشيرت إذا مختار، وإلا أحمر)
      var sc = (look.shirt && look.shirt !== 'none') ? look.shirt : '#d63b3b';
      var scarf = new T.Mesh(new T.TorusGeometry(0.2, 0.05, 12, 28), K.mat(sc, { rough: 0.9 }));
      scarf.position.y = 1.17; scarf.rotation.x = Math.PI / 2; body.add(scarf);
      var tail = K.box(body, 0.07, 0.24, 0.04, sc, 0.1, 1.04, 0.21, { rough: 0.9 }); tail.rotation.z = 0.1;

      // الأيدي (أغصان)
      var WOOD = '#7a4b27';
      [-1, 1].forEach(function (s) {
        var arm = new T.Group(); arm.position.set(s * 0.24, 0.92, 0); arm.rotation.z = s * 1.0; body.add(arm);
        var st = K.cyl(arm, 0.014, 0.022, 0.5, WOOD, 0, -0.25, 0, { rough: 0.95 }); // نخليه يمتد للخارج
        var tw1 = K.cyl(arm, 0.009, 0.014, 0.16, WOOD, s * 0.05, -0.38, 0, { rough: 0.95 }); tw1.rotation.z = s * 0.7;
        var tw2 = K.cyl(arm, 0.008, 0.012, 0.13, WOOD, -s * 0.03, -0.44, 0, { rough: 0.95 }); tw2.rotation.z = -s * 0.6;
        g.userData['arm' + s] = arm;
      });

      g.scale.setScalar(1.18);
      g.userData.head = { obj: head, r: 0.2, sy: 1 };
      g.userData.tick = function (t) {
        body.position.y = Math.sin(t * 1.6) * 0.008;
        head.rotation.y = Math.sin(t * 0.8) * 0.12;
        head.rotation.z = Math.sin(t * 0.6) * 0.03;
      };
      return g;
    }
  });

  // ================= الروبوت =================
  reg({
    id: 'robot', name: 'روبوت',
    build: function (look) {
      var K = window.SkinKit, T = window.THREE;
      var c = look.color && look.color !== '#ffffff' ? look.color : '#b9c2cc';
      var dark = '#3b4350', glow = '#37e6ff';
      var g = new T.Group();

      K.box(g, 0.46, 0.55, 0.28, c, 0, 1.05, 0, { metal: 0.6, rough: 0.35 });
      K.box(g, 0.24, 0.16, 0.02, dark, 0, 1.08, 0.15, { metal: 0.3 });
      K.ball(g, 0.035, glow, -0.06, 1.08, 0.165, { rough: 0.2 });
      K.ball(g, 0.035, '#ff5f5f', 0.06, 1.08, 0.165, { rough: 0.2 });
      K.cyl(g, 0.06, 0.06, 0.1, dark, 0, 1.38, 0, { metal: 0.5 });

      var head = new T.Group(); head.position.y = 1.62; g.add(head);
      K.box(head, 0.36, 0.32, 0.3, c, 0, 0, 0, { metal: 0.6, rough: 0.35 });
      K.box(head, 0.28, 0.1, 0.02, dark, 0, 0.02, 0.152);
      [-1, 1].forEach(function (s) { K.ball(head, 0.026, glow, s * 0.07, 0.02, 0.17, { rough: 0.2 }); });
      [-1, 1].forEach(function (s) { K.cyl(head, 0.03, 0.03, 0.08, dark, s * 0.2, 0, 0, { metal: 0.5 }).rotation.z = Math.PI / 2; });
      K.cyl(head, 0.008, 0.008, 0.12, dark, 0, 0.2, 0);
      K.ball(head, 0.03, '#ff5f5f', 0, 0.27, 0, { rough: 0.2 });

      var arms = [];
      [-1, 1].forEach(function (s) {
        var sh = new T.Group(); sh.position.set(s * 0.3, 1.26, 0); g.add(sh);
        K.ball(sh, 0.07, dark, 0, 0, 0, { metal: 0.5 });
        K.box(sh, 0.08, 0.5, 0.08, c, 0, -0.27, 0, { metal: 0.6, rough: 0.35 });
        K.box(sh, 0.11, 0.1, 0.11, dark, 0, -0.56, 0, { metal: 0.5 });
        arms.push({ sh: sh, s: s });
        var hip = new T.Group(); hip.position.set(s * 0.12, 0.78, 0); g.add(hip);
        K.box(hip, 0.12, 0.7, 0.14, c, 0, -0.35, 0, { metal: 0.6, rough: 0.35 });
        K.box(hip, 0.16, 0.08, 0.26, dark, 0, -0.74, 0.04, { metal: 0.4 });
      });
      K.box(g, 0.4, 0.12, 0.24, dark, 0, 0.78, 0, { metal: 0.4 });

      g.userData.head = { obj: head, r: 0.19, sy: 1 };
      g.userData.tick = function (t) {
        head.rotation.y = Math.sin(t * 0.9) * 0.2;
        arms.forEach(function (a) { a.sh.rotation.x = Math.sin(t * 1.6 + (a.s > 0 ? 0 : Math.PI)) * 0.12; });
      };
      return g;
    }
  });

  // ================= الفضائي =================
  reg({
    id: 'alien', name: 'فضائي',
    build: function (look) {
      var K = window.SkinKit, T = window.THREE;
      var c = look.color && look.color !== '#ffffff' ? look.color : '#7ed957';
      var g = new T.Group();

      var torso = K.ball(g, 0.2, c, 0, 1.05, 0); torso.scale.set(0.9, 1.5, 0.7);
      var head = new T.Group(); head.position.y = 1.68; g.add(head);
      var hs = K.ball(head, 0.24, c, 0, 0, 0); hs.scale.set(1.05, 1.1, 1);
      // عيون سودا كبيرة
      [-1, 1].forEach(function (s) {
        var e = K.ball(head, 0.085, '#0b0b0b', s * 0.11, -0.01, 0.2, { rough: 0.15 });
        e.scale.set(0.8, 1.5, 0.45); e.rotation.z = -s * 0.5;
        K.ball(head, 0.015, '#ffffff', s * 0.095, 0.04, 0.228, { rough: 0.1 });
      });
      // هوائيات
      [-1, 1].forEach(function (s) {
        var a = K.cyl(head, 0.008, 0.008, 0.22, c, s * 0.12, 0.28, 0); a.rotation.z = -s * 0.35;
        K.ball(head, 0.03, '#ffe94a', s * 0.16, 0.39, 0, { rough: 0.2 });
      });
      var arms = [];
      [-1, 1].forEach(function (s) {
        var sh = new T.Group(); sh.position.set(s * 0.19, 1.3, 0); sh.rotation.z = s * 0.2; g.add(sh);
        var l = K.cyl(sh, 0.03, 0.022, 0.6, c, 0, -0.3, 0); l.scale.z = 0.8;
        arms.push({ sh: sh, s: s });
        var hip = new T.Group(); hip.position.set(s * 0.09, 0.85, 0); g.add(hip);
        K.cyl(hip, 0.05, 0.03, 0.85, c, 0, -0.42, 0);
        var ft = K.ball(hip, 0.05, c, 0, -0.84, 0.03); ft.scale.set(1.1, 0.6, 1.9);
      });
      g.userData.head = { obj: head, r: 0.24, sy: 1.1 };
      g.userData.tick = function (t) {
        head.rotation.z = Math.sin(t * 1.2) * 0.07;
        head.rotation.y = Math.sin(t * 0.7) * 0.15;
        arms.forEach(function (a) { a.sh.rotation.x = Math.sin(t * 1.5 + (a.s > 0 ? 0 : 1.7)) * 0.08; });
      };
      return g;
    }
  });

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
      [-1, 1].forEach(function (s) {
        var e = K.ball(head, 0.05, '#111111', s * 0.1, 0.03, 0.255, { rough: 0.2 });
        e.scale.set(0.8, 1.5, 0.5);
      });
      var m = K.ball(head, 0.04, '#111111', 0, -0.1, 0.27, { rough: 0.3 }); m.scale.set(1, 1.3, 0.5);
      // أيدي
      [-1, 1].forEach(function (s) {
        var h = K.ball(body, 0.07, c, s * 0.34, 0.95, 0.08, { rough: 0.5, opacity: 0.94 }); h.scale.set(1, 1.5, 1);
      });

      g.userData.head = { obj: head, r: 0.26, sy: 1 };
      g.userData.tick = function (t) {
        body.position.y = 0.08 + Math.sin(t * 1.6) * 0.06;   // يطير
        head.rotation.y = Math.sin(t * 0.8) * 0.1;
      };
      return g;
    }
  });
})();
