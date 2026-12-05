/* char3d.js — شخصية 3D (تحتاج three.js قبله)
   - يعرّف SkinKit و buildAvatar دايماً (الصفحة الرئيسية + المسرح)
   - العارض الدوّار يشتغل بس لو الصفحة فيها svg.character */
(function () {
  if (!window.THREE) { console.warn('three.js غير محمّل'); return; }
  var T = THREE;
  var svg = document.querySelector('svg.character');   // موجود بالرئيسية بس

  // ===== أدوات تسهّل بناء السكنات (تستخدمها ready-skins.js) =====
  var K = window.SkinKit = {
    mat: function (c, o) {
      o = o || {};
      return new T.MeshStandardMaterial({ color: c, roughness: o.rough == null ? 0.55 : o.rough, metalness: o.metal || 0, side: o.side || T.FrontSide, transparent: !!o.opacity, opacity: o.opacity || 1 });
    },
    add: function (g, geo, c, x, y, z, o) {
      var m = new T.Mesh(geo, K.mat(c, o));
      m.position.set(x || 0, y || 0, z || 0); g.add(m); return m;
    },
    ball: function (g, r, c, x, y, z, o) { return K.add(g, new T.SphereGeometry(r, 24, 18), c, x, y, z, o); },
    cyl: function (g, rt, rb, h, c, x, y, z, o) { return K.add(g, new T.CylinderGeometry(rt, rb, h, 24, 1), c, x, y, z, o); },
    box: function (g, w, h, d, c, x, y, z, o) { return K.add(g, new T.BoxGeometry(w, h, d), c, x, y, z, o); },
    shade: function (c, k) { return '#' + new T.Color(c).multiplyScalar(k).getHexString(); }
  };

  // ===== الإكسسوارات (تركب على أي راس: القبعة، النظارة، الكمامة، اللحية) =====
  function addAcc(head, look, r, sy) {
    var A = new T.Group(); head.add(A);              // لبس عادي
    var F = new T.Group(); F.scale.y = sy; head.add(F); // لبس يلصق بالوجه
    var top = r * sy;

    if (look.hat === 'cap') {
      var base = 0.32 * top, dome = new T.Mesh(new T.SphereGeometry(r * 1.07, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), K.mat('#c0392b'));
      dome.position.y = base; dome.scale.y = (top * 1.04 - base) / (r * 1.07); A.add(dome);
      var brim = new T.Mesh(new T.CylinderGeometry(r * 1.3, r * 1.3, r * 0.07, 28, 1, false, -Math.PI / 2, Math.PI), K.mat('#a52f23', { side: T.DoubleSide }));
      brim.position.set(0, base, r * 0.05); A.add(brim);
      K.ball(A, r * 0.07, '#8f2a20', 0, top * 1.04, 0);
    }
    if (look.hat === 'top') {
      var by = 0.55 * top;
      K.cyl(A, r * 1.45, r * 1.45, r * 0.06, '#1d1d22', 0, by, 0);
      K.cyl(A, r * 0.95, r * 0.95, r * 1.3, '#26262b', 0, by + r * 0.65, 0);
      K.cyl(A, r * 0.97, r * 0.97, r * 0.24, '#8c2f2f', 0, by + r * 0.18, 0);
    }
    if (look.hat === 'crown') {
      var cb = 0.62 * top;
      var ring = K.cyl(A, r * 0.82, r * 0.86, r * 0.3, '#f2c230', 0, cb, 0, { metal: 0.7, rough: 0.3 });
      for (var ci = 0; ci < 6; ci++) {
        var ca = ci / 6 * Math.PI * 2;
        var sp = new T.Mesh(new T.ConeGeometry(r * 0.16, r * 0.42, 12), K.mat('#f2c230', { metal: 0.7, rough: 0.3 }));
        sp.position.set(Math.cos(ca) * r * 0.78, cb + r * 0.34, Math.sin(ca) * r * 0.78); A.add(sp);
        K.ball(A, r * 0.06, ci % 2 ? '#e0574a' : '#4a7fe0', Math.cos(ca) * r * 0.78, cb + r * 0.58, Math.sin(ca) * r * 0.78, { rough: 0.2 });
      }
    }
    if (look.hat === 'wizard') {
      var wb = 0.5 * top;
      K.cyl(A, r * 1.5, r * 1.5, r * 0.05, '#3b2f7a', 0, wb, 0, { rough: 0.8 });
      var wc = new T.Mesh(new T.ConeGeometry(r * 0.95, r * 2.4, 28), K.mat('#4b3a9a', { rough: 0.8 }));
      wc.position.y = wb + r * 1.2; wc.rotation.z = 0.12; A.add(wc);
      K.cyl(A, r * 0.97, r * 0.99, r * 0.18, '#f2c230', 0, wb + r * 0.12, 0, { rough: 0.5 });
    }
    if (look.hat === 'party') {
      var pc = new T.Mesh(new T.ConeGeometry(r * 0.6, r * 1.7, 24), K.mat('#ff5fa2', { rough: 0.6 }));
      pc.position.set(0, top * 0.95 + r * 0.7, 0); A.add(pc);
      K.ball(A, r * 0.14, '#ffe94a', 0, top * 0.95 + r * 1.58, 0, { rough: 0.5 });
      [0.3, 0.7].forEach(function (k) {
        var st = new T.Mesh(new T.TorusGeometry(r * 0.6 * (1 - k * 0.8) + r * 0.04, r * 0.035, 8, 24), K.mat('#4a7fe0'));
        st.position.y = top * 0.95 + r * 0.1 + k * r * 1.4; st.rotation.x = Math.PI / 2; A.add(st);
      });
    }
    if (look.hat === 'beanie') {
      var bb = 0.12 * top, bh = top * 1.14 - bb;
      var bd = new T.Mesh(new T.SphereGeometry(r * 1.09, 28, 18, 0, Math.PI * 2, 0, Math.PI / 2), K.mat('#4a7fe0', { rough: 0.9 }));
      bd.position.y = bb; bd.scale.y = bh / (r * 1.09); A.add(bd);
      var cuff = new T.Mesh(new T.TorusGeometry(r * 1.06, r * 0.11, 12, 32), K.mat('#3a66c0', { rough: 0.9 }));
      cuff.position.y = bb; cuff.rotation.x = Math.PI / 2; A.add(cuff);
      K.ball(A, r * 0.2, '#2c4f99', 0, top * 1.16, 0, { rough: 0.9 });
    }
    // قطعة تلتصق بسطح الراس: cx إزاحة يمين/يسار، w نصف العرض، th0..th1 من الأعلى للأسفل
    function patch(rad, cx, w, th0, th1, color, o) {
      var m = new T.Mesh(
        new T.SphereGeometry(rad, 32, 10, Math.PI / 2 + cx - w, 2 * w, Math.PI * th0, Math.PI * (th1 - th0)),
        K.mat(color, Object.assign({ side: T.DoubleSide }, o || {})));
      F.add(m); return m;
    }

    if (look.glasses === 'square') {
      [-1, 1].forEach(function (s) {
        var fr = new T.Mesh(new T.BoxGeometry(r * 0.5, r * 0.36, r * 0.04), K.mat('#2a4a8a', { rough: 0.3 }));
        fr.position.set(s * r * 0.4, 0.05 * top, r * 0.93); fr.rotation.y = s * 0.4; A.add(fr);
        var gl = new T.Mesh(new T.BoxGeometry(r * 0.42, r * 0.28, r * 0.05), K.mat('#c8e6ff', { rough: 0.1, opacity: 0.35 }));
        gl.position.copy(fr.position); gl.position.z += r * 0.01; gl.rotation.y = fr.rotation.y; A.add(gl);
      });
      patch(r * 1.04, 0, 0.19, 0.478, 0.492, '#2a4a8a');
    }
    if (look.glasses === 'sun' || look.glasses === 'round') {
      var sun = look.glasses === 'sun', fr = sun ? '#111111' : '#2a2a2a';
      [-1, 1].forEach(function (s) {
        var lens = new T.Mesh(new T.CircleGeometry(r * 0.27, 28),
          K.mat(sun ? '#15171b' : '#c8e6ff', { rough: 0.15, opacity: sun ? 0 : 0.3, side: T.DoubleSide }));
        lens.position.set(s * r * 0.42, 0.05 * top, r * 0.91); lens.rotation.y = s * 0.45; A.add(lens);
        var ring = new T.Mesh(new T.TorusGeometry(r * 0.27, r * 0.03, 10, 32), K.mat(fr, { rough: 0.3 }));
        ring.position.copy(lens.position); ring.rotation.y = lens.rotation.y; A.add(ring);
        patch(r * 1.03, s * 1.125, 0.375, 0.478, 0.492, fr);      // ذراع النظارة لين الأذن
      });
      patch(r * 1.04, 0, 0.19, 0.478, 0.492, fr);                  // الجسر
    }
    if (look.mask === 'on') {
      patch(r * 1.045, 0, 1.0, 0.53, 0.85, '#cfe8f5');
      [-1, 1].forEach(function (s) { patch(r * 1.04, s * 1.375, 0.375, 0.555, 0.575, '#eef6fa'); });
    }
    if (look.beard === 'beard') {
      patch(r * 1.055, 0, 1.15, 0.6, 0.9, '#3a2414', { rough: 0.95 });
    }
    if (look.beard === 'long') {
      // لحية طويلة: غطاء على الفك + شكل يتدلى تحت الذقن
      patch(r * 1.055, 0, 1.2, 0.58, 0.92, '#3a2414', { rough: 0.95 });
      var lb = new T.Mesh(new T.ConeGeometry(r * 0.78, r * 2.3, 28, 1, true), K.mat('#3a2414', { rough: 0.95, side: T.DoubleSide }));
      lb.rotation.x = Math.PI; lb.scale.z = 0.5;
      lb.position.set(0, -top * 0.62 - r * 1.0, r * 0.52); A.add(lb);
      var lt = K.ball(A, r * 0.3, '#3a2414', 0, -top * 0.62 - r * 2.1, r * 0.5, { rough: 0.95 }); lt.scale.set(1, 1.2, 0.55);
      var lm = K.ball(A, r, '#3a2414', 0, -0.27 * top, r * 0.9, { rough: 0.95 }); lm.scale.set(0.5, 0.09, 0.14);
    }
    if (look.beard === 'goatee') {
      var gt = K.ball(A, r * 0.2, '#3a2414', 0, -top * 0.78, r * 0.82, { rough: 0.95 }); gt.scale.set(0.9, 1.5, 0.7);
    }
    if (look.beard === 'mustache') {
      [-1, 1].forEach(function (s) {
        var m = K.ball(A, r, '#3a2414', s * r * 0.2, -0.27 * top, r * 0.9, { rough: 0.95 });
        m.scale.set(0.3, 0.09, 0.14); m.rotation.y = s * 0.35; m.rotation.z = -s * 0.2;
      });
    }
  }

  // ===== إضافات تلبس على الراس (سماعة، هالة، قرون، زهرة) =====
  function addExtra(head, look, r, sy) {
    var E = new T.Group(); head.add(E);
    var top = r * sy;
    if (look.extra === 'headphones') {
      var band = new T.Mesh(new T.TorusGeometry(r * 1.08, r * 0.05, 10, 32, Math.PI), K.mat('#222222', { rough: 0.4 }));
      band.position.y = 0; E.add(band);
      [-1, 1].forEach(function (s) {
        var cup = K.cyl(E, r * 0.34, r * 0.34, r * 0.22, '#e0574a', s * r * 1.08, 0, 0, { rough: 0.4 });
        cup.rotation.z = Math.PI / 2;
      });
    }
    if (look.extra === 'halo') {
      var h = new T.Mesh(new T.TorusGeometry(r * 0.7, r * 0.045, 12, 36), K.mat('#ffe56b', { metal: 0.5, rough: 0.2 }));
      h.position.y = top + r * 0.55; h.rotation.x = Math.PI / 2; E.add(h);
      E.userData.halo = h;
    }
    if (look.extra === 'horns') {
      [-1, 1].forEach(function (s) {
        var hn = new T.Mesh(new T.ConeGeometry(r * 0.16, r * 0.6, 14), K.mat('#c0392b', { rough: 0.4 }));
        hn.position.set(s * r * 0.55, top * 0.88, 0); hn.rotation.z = -s * 0.45; E.add(hn);
      });
    }
    if (look.extra === 'flower') {
      var fx = r * 0.62, fy = top * 0.82, fz = r * 0.35;
      for (var i = 0; i < 5; i++) {
        var a = i / 5 * Math.PI * 2;
        var p = K.ball(E, r * 0.12, '#ff7eb6', fx + Math.cos(a) * r * 0.15, fy + Math.sin(a) * r * 0.15, fz, { rough: 0.6 });
        p.scale.z = 0.6;
      }
      K.ball(E, r * 0.09, '#ffd84a', fx, fy, fz + r * 0.03, { rough: 0.6 });
    }
    if (look.extra === 'bow') {
      var bx = r * 0.35, by = top * 0.98, bz = r * 0.1, bcol = '#ff4f8b';
      [-1, 1].forEach(function (s) {
        var wing = new T.Mesh(new T.ConeGeometry(r * 0.2, r * 0.38, 4), K.mat(bcol, { rough: 0.5 }));
        wing.rotation.z = s * Math.PI / 2; wing.position.set(bx + s * r * 0.19, by + r * 0.08, bz); E.add(wing);
      });
      K.ball(E, r * 0.09, '#d93573', bx, by + r * 0.08, bz, { rough: 0.5 });
    }
    if (look.extra === 'antenna') {
      K.cyl(E, r * 0.02, r * 0.02, r * 0.5, '#555555', 0, top + r * 0.2, 0);
      K.ball(E, r * 0.08, '#ff5f5f', 0, top + r * 0.5, 0, { rough: 0.2 });
    }
    return E;
  }

  // ===== بناء الشخصية (نستخدمه هنا وممكن نستخدمه بـ stage.html) =====
  window.buildAvatar = function (look) {
    // الشبح هو الشخصية الوحيدة في اللعبة
    var ghost = null;
    (window.READY_SKINS || []).forEach(function (s) { if (s.id === 'ghost') ghost = s; });
    var g;
    if (!ghost) { console.error('ready-skins.js ما انحمل: الشبح غير موجود'); return new T.Group(); }
    g = ghost.build(look);
    var h = g.userData.head;
    if (h) { addAcc(h.obj, look, h.r, h.sy || 1); addExtra(h.obj, look, h.r, h.sy || 1); }
    return g;
  };

  // ===== من هنا وطالع: العارض الدوّار (الصفحة الرئيسية فقط) =====
  if (!svg) return;   // المسرح: buildAvatar جاهز

  var box = document.createElement('div');
  box.className = 'character'; box.id = 'char3d';
  box.style.touchAction = 'none'; box.style.cursor = 'grab';
  var renderer;
  try {
    renderer = new T.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) { console.warn('WebGL غير مدعوم'); return; }   // نرجع للرسم القديم
  svg.style.display = 'none';
  svg.parentNode.insertBefore(box, svg.nextSibling);
  renderer.outputEncoding = T.sRGBEncoding;
  renderer.domElement.style.cssText = 'width:100%;height:100%;display:block';
  box.appendChild(renderer.domElement);

  var scene = new T.Scene();
  var camera = new T.PerspectiveCamera(30, 0.57, 0.1, 50);
  camera.position.set(0, 1.05, 5.4); camera.lookAt(0, 1.0, 0);
  scene.add(new T.HemisphereLight(0xffffff, 0xd9b88f, 0.95));
  var key = new T.DirectionalLight(0xffffff, 0.85); key.position.set(2, 3, 4); scene.add(key);
  var rim = new T.DirectionalLight(0xffe2c0, 0.45); rim.position.set(-3, 2, -3); scene.add(rim);

  var cv = document.createElement('canvas'); cv.width = cv.height = 128;
  var cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(60,30,10,.45)'); gr.addColorStop(1, 'rgba(60,30,10,0)');
  cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
  var blob = new T.Mesh(new T.PlaneGeometry(1.5, 1.5), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false }));
  blob.rotation.x = -Math.PI / 2; blob.position.y = 0.002; scene.add(blob);

  var pivot = new T.Group(); scene.add(pivot);
  var avatar = null, yaw = 0, vel = 0, dragging = false, lastX = 0, idle = 3;

  function disposeTree(o) {
    o.traverse(function (m) { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); });
  }
  function rebuild() {
    if (avatar) { pivot.remove(avatar); disposeTree(avatar); }
    avatar = window.buildAvatar(look);
    pivot.add(avatar);
  }

  // سحب = تدوير 360
  box.addEventListener('pointerdown', function (e) {
    dragging = true; lastX = e.clientX; vel = 0; idle = 0;
    try { box.setPointerCapture(e.pointerId); } catch (x) {}
    box.style.cursor = 'grabbing';
  });
  box.addEventListener('pointermove', function (e) {
    if (!dragging) return;
    var dx = e.clientX - lastX; lastX = e.clientX;
    yaw += dx * 0.012; vel = dx * 0.012; idle = 0;
  });
  function release() { dragging = false; box.style.cursor = 'grab'; }
  box.addEventListener('pointerup', release);
  box.addEventListener('pointercancel', release);

  var lw = 0, lh = 0, lp = 0;
  function fit() {
    var w = box.clientWidth, h = box.clientHeight;
    var pr = Math.min(2.5, (window.devicePixelRatio || 1) * (window.curScale || 1));
    if (w === lw && h === lh && pr === lp) return;
    lw = w; lh = h; lp = pr;
    renderer.setPixelRatio(pr); renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }

  var clock = new T.Clock();
  function tick() {
    requestAnimationFrame(tick);
    var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (!box.clientWidth || document.hidden) return;
    fit();
    if (!dragging) {
      idle += dt; yaw += vel; vel *= 0.93;
      if (idle > 2.5) yaw += dt * 0.5;   // دوران بطيء تلقائي
    }
    pivot.rotation.y = yaw;
    if (avatar && avatar.userData.tick) avatar.userData.tick(t);
    if (avatar) avatar.traverse(function (o) { if (o.userData && o.userData.halo) o.userData.halo.rotation.z = t; });
    renderer.render(scene, camera);
  }

  // ===== ربط الصفحة =====
  window.renderChar = rebuild;

  DEFAULT_LOOK.extra = DEFAULT_LOOK.extra || 'none';

  try {
    var sv = JSON.parse(localStorage.getItem('look') || 'null');
    look.extra = (sv && typeof sv.extra === 'string') ? sv.extra : 'none';
  } catch (e) {}
  if (typeof look.extra !== 'string') look.extra = 'none';

  // زر عشوائي: يضيف إضافة عشوائية للشبح
  var rb = document.getElementById('rand-btn');
  if (rb) rb.addEventListener('click', function () {
    var ex = ['none', 'none', 'headphones', 'halo', 'horns', 'flower', 'bow', 'antenna'];
    look.extra = ex[Math.floor(Math.random() * ex.length)];
  }, true);

  tick();
  applyLook();
})();
