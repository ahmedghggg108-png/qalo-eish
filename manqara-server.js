// manqara-server.js — سيرفر لعبة منقرة (يشتغل جوّا server.js على مسار socket.io منفصل: /manqara)
// الاستدعاء من server.js:  require('./manqara-server')(io);
const fs = require('fs');
const path = require('path');
const CATS = require('./manqara-questions');

const TEAM_SIZE = 4;       // أقصى عدد لاعبين بكل فريق
const PICKS_PER_TEAM = 3;  // كل فريق يختار 3 فئات
const TEAMS = ['blue', 'red'];   // blue = الفريق 1، red = الفريق 2

const VALUES = [200, 200, 400, 400, 600, 600];
const DUR = { think: 60000, steal: 10000 };   // دقيقة للفريق صاحب النوبة، ثم 10 ثواني للفريق الثاني
const HIST_FILE = path.join(__dirname, 'manqara-history.json');   // القوائم اللي لعبها كل منشئ (ما تتكرر له)
let hist = {};
try { hist = JSON.parse(fs.readFileSync(HIST_FILE, 'utf8')) || {}; } catch (e) { hist = {}; }
function saveHist() { try { fs.writeFileSync(HIST_FILE, JSON.stringify(hist)); } catch (e) {} }

module.exports = function (io) {
  const nsp = io.of('/manqara');
  const rooms = {};
  const catIds = new Set(CATS.map(c => c.id));
  const catById = {}; CATS.forEach(c => { catById[c.id] = c; });
  const catList = CATS.map(c => ({ id: c.id, name: c.name, group: c.group, icon: c.icon }));

  // اختيار قائمة لم يلعبها هذا المنشئ من قبل (وإذا لعب الكل نبدأ الدورة من جديد)
  function pickList(uid, catId) {
    const lists = (catById[catId] && catById[catId].lists) || [];
    if (!lists.length) return null;
    let used = uid ? ((hist[uid] = hist[uid] || {})[catId] = hist[uid][catId] || []) : [];
    let avail = lists.map((l, i) => i).filter(i => used.indexOf(i) < 0);
    if (!avail.length) { used.length = 0; avail = lists.map((l, i) => i); }
    const idx = avail[Math.floor(Math.random() * avail.length)];
    used.push(idx);
    if (uid) saveHist();
    return lists[idx];
  }
  const colCat = (room, c) => c < PICKS_PER_TEAM ? room.picks.blue[c] : room.picks.red[c - PICKS_PER_TEAM];
  function item(room, c, r) {
    const list = room.game.lists[colCat(room, c)];
    return (list && list[r]) || { v: VALUES[r], q: 'لم تُضف أسئلة لهذه الفئة بعد', a: '—' };
  }
  function arm(room, q) {   // يشغّل مؤقت المرحلة الحالية
    clearTimeout(room.qtimer);
    if (!DUR[q.stage]) { q.endsAt = null; return; }
    q.endsAt = Date.now() + DUR[q.stage];
    room.qtimer = setTimeout(() => {
      if (rooms[room.code] !== room || room.game.q !== q) return;
      q.stage = q.stage === 'think' ? 'steal' : 'timeup';
      arm(room, q); push(room);
    }, DUR[q.stage]);
  }
  function gameView(room, sid) {
    const g = room.game, q = g.q; let qv = null;
    if (q) {
      const it = item(room, q.c, q.r);
      qv = { c: q.c, r: q.r, stage: q.stage, endsAt: q.endsAt, team: q.team, value: VALUES[q.r], cat: colCat(room, q.c),
        text: it.q, img: it.img || null, answer: (q.stage === 'answer' || sid === room.hostId) ? it.a : null };
    }
    return { scores: g.scores, used: g.used.slice(), turn: g.turn, q: qv, now: Date.now(), finished: g.used.length >= VALUES.length * PICKS_PER_TEAM * 2 };
  }

  function makeCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code;
    do { code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join(''); }
    while (rooms[code]);
    return code;
  }
  const cleanName = (n, fb) => String(n || '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 20) || fb;

  // ما يتفرج على اللاعبين ويتغير حسب كل واحد (you)
  function view(room, sid) {
    const mk = t => room.players.filter(p => p.team === t).map(p => ({ id: p.id, name: p.name, you: p.id === sid, captain: !!p.captain }));
    const me = room.players.find(p => p.id === sid);
    return {
      code: room.code,
      phase: room.phase,
      host: { name: room.hostName, you: room.hostId === sid, playing: room.players.some(p => p.id === room.hostId) },
      you: { host: room.hostId === sid, team: me ? me.team : null },
      teams: { blue: mk('blue'), red: mk('red') },
      picks: { blue: room.picks.blue.slice(), red: room.picks.red.slice() },
      cats: catList,
      limits: { teamSize: TEAM_SIZE, picks: PICKS_PER_TEAM },
      canStart: room.picks.blue.length === PICKS_PER_TEAM && room.picks.red.length === PICKS_PER_TEAM,
      game: room.game ? gameView(room, sid) : null
    };
  }
  function push(room) {
    Array.from(new Set([room.hostId].concat(room.players.map(p => p.id)))).forEach(id => {
      const s = nsp.sockets.get(id);
      if (s) s.emit('state', view(room, id));
    });
  }
  function teamCount(room, t) { return room.players.filter(p => p.team === t).length; }
  // أقل فريق عدد، أو null إذا الفريقين ممتلئين
  function autoTeam(room) {
    const b = teamCount(room, 'blue'), r = teamCount(room, 'red');
    if (b >= TEAM_SIZE && r >= TEAM_SIZE) return null;
    return b <= r ? (b < TEAM_SIZE ? 'blue' : 'red') : (r < TEAM_SIZE ? 'red' : 'blue');
  }

  nsp.on('connection', socket => {
    const ctx = () => rooms[socket.data.code];
    const fail = (cb, error) => { if (typeof cb === 'function') cb({ ok: false, error }); };
    const ok = cb => { if (typeof cb === 'function') cb({ ok: true }); };

    socket.on('create-room', (data, cb) => {
      if (socket.data.code) return fail(cb, 'أنت داخل غرفة بالفعل');
      const code = makeCode();
      rooms[code] = {
        code, phase: 'lobby', uid: /^[a-zA-Z0-9_-]{8,64}$/.test(String(data && data.uid)) ? data.uid : '', game: null, hostId: socket.id, hostName: cleanName(data && data.name, 'المقدم'),
        players: [], picks: { blue: [], red: [] }
      };
      socket.data.code = code;
      socket.join(code);
      if (typeof cb === 'function') cb({ ok: true, code });
      push(rooms[code]);
    });

    socket.on('join-room', (data, cb) => {
      if (socket.data.code) return fail(cb, 'أنت داخل غرفة بالفعل');
      const code = String((data && data.code) || '').trim().toUpperCase();
      const room = rooms[code];
      if (!room) return fail(cb, 'الغرفة غير موجودة');
      if (room.phase !== 'lobby') return fail(cb, 'اللعبة بدأت');
      const team = autoTeam(room);
      if (!team) return fail(cb, 'الغرفة ممتلئة (4 ضد 4)');
      room.players.push({ id: socket.id, name: cleanName(data && data.name, 'لاعب'), team });
      socket.data.code = code;
      socket.join(code);
      if (typeof cb === 'function') cb({ ok: true, code });
      push(room);
    });

    // اللاعب يغيّر فريقه (يضغط على مكان فاضي)
    socket.on('pick-team', (data, cb) => {
      const room = ctx(); if (!room) return fail(cb, 'ما أنت بغرفة');
      if (room.phase !== 'lobby') return fail(cb, 'اللعبة بدأت');
      const me = room.players.find(p => p.id === socket.id);
      if (!me) return fail(cb, 'المقدم ما يلعب بفريق');
      const t = data && data.team;
      if (TEAMS.indexOf(t) < 0) return fail(cb, 'فريق غير صحيح');
      if (me.team === t) return ok(cb);
      if (teamCount(room, t) >= TEAM_SIZE) return fail(cb, 'الفريق ممتلئ');
      me.team = t;
      ok(cb); push(room);
    });

    // اختيار / إلغاء فئة لفريق
    socket.on('toggle-cat', (data, cb) => {
      const room = ctx(); if (!room) return fail(cb, 'ما أنت بغرفة');
      if (room.phase !== 'lobby') return fail(cb, 'اللعبة بدأت');
      const id = data && data.catId;
      if (!catIds.has(id)) return fail(cb, 'فئة غير موجودة');
      if (socket.id !== room.hostId) return fail(cb, 'الكابتن بس يختار الفئات');
      const team = data && data.team;
      if (TEAMS.indexOf(team) < 0) return fail(cb, 'اختر فريقك أول');
      const mine = room.picks[team], other = room.picks[team === 'blue' ? 'red' : 'blue'];
      const i = mine.indexOf(id);
      if (i >= 0) mine.splice(i, 1);
      else {
        if (other.indexOf(id) >= 0) return fail(cb, 'الفئة محجوزة للفريق الثاني');
        if (mine.length >= PICKS_PER_TEAM) return fail(cb, 'فريقكم اختار ' + PICKS_PER_TEAM + ' فئات، شيل وحدة أول');
        mine.push(id);
      }
      ok(cb); push(room);
    });

    // المقدم يصير كابتن (يلعب بفريق ويظل هو المتحكم) أو يرجع مقدم بس
    socket.on('host-play', (data, cb) => {
      const room = ctx(); if (!room) return fail(cb, 'ما أنت بغرفة');
      if (socket.id !== room.hostId) return fail(cb, 'المقدم بس');
      if (room.phase !== 'lobby') return fail(cb, 'اللعبة بدأت');
      const i = room.players.findIndex(p => p.id === socket.id);
      if (data && data.play) {
        if (i < 0) {
          const team = autoTeam(room);
          if (!team) return fail(cb, 'الفريقين ممتلئين');
          room.players.push({ id: socket.id, name: room.hostName, team, captain: true });
        }
      } else if (i >= 0) room.players.splice(i, 1);
      ok(cb); push(room);
    });

    socket.on('start-game', (data, cb) => {
      const room = ctx(); if (!room) return fail(cb, 'ما أنت بغرفة');
      if (socket.id !== room.hostId) return fail(cb, 'المقدم بس يبدأ اللعبة');
      if (room.phase !== 'lobby') return fail(cb, 'اللعبة بدأت');
      if (room.picks.blue.length !== PICKS_PER_TEAM || room.picks.red.length !== PICKS_PER_TEAM)
        return fail(cb, 'لازم كل فريق يختار ' + PICKS_PER_TEAM + ' فئات');
      const lists = {};
      room.picks.blue.concat(room.picks.red).forEach(id => { lists[id] = pickList(room.uid, id); });
      room.game = { lists, scores: { blue: 0, red: 0 }, used: [], turn: 'blue', q: null };
      room.phase = 'countdown';   // عد تنازلي 3 2 1 عند الجميع، بعدها تبدأ اللعبة
      ok(cb); push(room);
      room.timer = setTimeout(() => {
        if (rooms[room.code] !== room) return;
        room.phase = 'playing'; push(room);
      }, 3600);
    });

    // ===== أثناء اللعبة: المقدم/الكابتن بس اللي يتحكم =====
    const live = () => { const room = ctx(); return room && room.phase === 'playing' && socket.id === room.hostId ? room : null; };
    socket.on('open-q', (data, cb) => {
      const room = live(); if (!room) return fail(cb, 'غير متاح');
      const c = (data && data.c) | 0, r = (data && data.r) | 0, g = room.game;
      if (c < 0 || c > 5 || r < 0 || r > 5 || g.q || g.used.indexOf(c + '-' + r) >= 0) return fail(cb, 'غير متاح');
      g.q = { c, r, stage: 'think', team: g.turn, endsAt: null };
      arm(room, g.q); ok(cb); push(room);
    });
    socket.on('show-answer', (data, cb) => {
      const room = live(); if (!room || !room.game.q) return fail(cb, 'غير متاح');
      room.game.q.stage = 'answer'; arm(room, room.game.q); ok(cb); push(room);
    });
    socket.on('award', (data, cb) => {
      const room = live(), who = data && data.who;
      if (!room || !room.game.q || room.game.q.stage !== 'answer' || ['none', 'blue', 'red'].indexOf(who) < 0) return fail(cb, 'غير متاح');
      const g = room.game;
      if (who !== 'none') g.scores[who] += VALUES[g.q.r];
      g.used.push(g.q.c + '-' + g.q.r);
      g.q = null; g.turn = g.turn === 'blue' ? 'red' : 'blue';
      clearTimeout(room.qtimer); ok(cb); push(room);
    });

    socket.on('disconnect', () => {
      const room = ctx(); if (!room) return;
      if (socket.id === room.hostId) {          // المقدم طلع = تنقفل الغرفة
        clearTimeout(room.timer); clearTimeout(room.qtimer);
        nsp.to(room.code).emit('closed');
        delete rooms[room.code];
        return;
      }
      room.players = room.players.filter(p => p.id !== socket.id);
      push(room);
    });
  });
};
