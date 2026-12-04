const express = require('express');
const http = require('http');
const os = require('os');
const { Server } = require('socket.io');
const QUESTIONS = require('./questions');

const app = express();
const server = http.createServer(app);
// فحص الاتصال بسرعة عشان اللاعب اللي انقطع ما يبقى معلق
const io = new Server(server, { pingInterval: 5000, pingTimeout: 8000 });

app.use(express.static(__dirname));

// كل الغرف: { كود: { owner, players, buzz, hostBuzz, lock, game } }
// owner = اللي أنشأ الغرفة، وهو صاحب لوحة التحكم (حتى لو صار لاعب)
// المقدم = اللاعب اللي فريقه 'host'، ودايم لازم يكون في واحد
// الفرق: host / red / blue / crowd (الجمهور)
const rooms = {};
const TEAM_MAX = 5;        // أقصى عدد بكل فريق
const MAX_PLAYERS = 50;    // أقصى عدد بالغرفة
const SEAT_COUNT = 84;     // لازم يطابق عدد المقاعد بالمسرح (SEATS في stage.html)

const CATEGORIES = Array.from(new Set(QUESTIONS.map(q => q.cat)));

function makeCode() {
  const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  let code;
  do {
    code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join('');
  } while (rooms[code]);
  return code;
}

function teamCount(room, team, exceptId) {
  return room.players.filter(p => p.team === team && p.id !== exceptId).length;
}

// الفرق تتعبى أول، والباقي يروح للجمهور
function pickTeam(room) {
  const red = teamCount(room, 'red');
  const blue = teamCount(room, 'blue');
  if (red >= TEAM_MAX && blue >= TEAM_MAX) return 'crowd';
  return red <= blue ? 'red' : 'blue';
}

function freeSlot(room, team, exceptId) {
  const limit = team === 'crowd' ? MAX_PLAYERS : TEAM_MAX;
  const used = room.players.filter(p => p.team === team && p.id !== exceptId).map(p => p.slot);
  for (let i = 0; i < limit; i++) if (!used.includes(i)) return i;
  return 0;
}

function hostOf(room) {
  return room.players.find(p => p.team === 'host');
}

// يشيل أي لاعب ما عاد متصل (لاعب وهمي)
function removeGhosts(room) {
  room.players = room.players.filter(p => io.sockets.sockets.has(p.id));
}

// لازم دايم يكون في مقدم: إذا المقدم راح، صاحب الغرفة ياخذ مكانه (إلا لو هو اللي طلع من المقدم)
function ensureHost(room, avoidId) {
  if (hostOf(room)) return;
  const cands = room.players.filter(p => p.id !== avoidId);
  const next = cands.find(p => p.id === room.owner) || cands[0] || room.players[0];
  if (next) { next.team = 'host'; next.slot = 0; next.seat = -1; }
}

// يحدّث فريق اللي دق الجرس، ولو راح من الغرفة يمسح الدقة. يرجع true إذا تغير شي
function syncWinner(room) {
  const w = room.buzz.winner;
  if (!w) return false;
  const p = room.players.find(x => x.id === w.id);
  if (!p) { room.buzz = { open: false, winner: null }; return true; }
  if (p.team !== w.team) {
    room.buzz = { open: false, winner: { id: p.id, name: p.name, team: p.team } };
    return true;
  }
  return false;
}

// صاحب الغرفة أو المقدم يتحكم بالجرس وبالأسئلة
function isController(room, id) {
  if (!room) return false;
  if (room.owner === id) return true;
  const p = room.players.find(x => x.id === id);
  return !!p && p.team === 'host';
}

function isOwner(room, id) {
  return !!room && room.owner === id;
}

// ===== الأسئلة واللعبة =====
function newGame() {
  return {
    started: false,           // هل المقدم ضغط بدء اللعبة؟
    phase: 'idle',            // idle (ما بدأت) / ready (بانتظار السؤال) / faceoff (سؤال على الشاشة)
    round: 0,
    qid: null,
    revealed: [false, false, false, false, false],
    owners: [null, null, null, null, null],   // مين أخذ كل إجابة: red / blue / null
    strikes: 0,
    scores: { red: 0, blue: 0 },
    history: [],              // لزر التراجع
    timerEnd: 0,
    winner: false,            // هل شاشة الفائز ظاهرة؟
    used: []
  };
}

function curQuestion(game) {
  return game.qid == null ? null : QUESTIONS.find(q => q.id === game.qid) || null;
}

// اللي يشوفه الكل على الشاشة: الإجابات المكشوفة فقط
function pubGame(room) {
  const g = room.game;
  const q = curQuestion(g);
  return {
    started: g.started,
    phase: g.phase,
    round: g.round,
    question: q ? q.q : '',
    answers: [0, 1, 2, 3, 4].map(i => (q && g.revealed[i]) ? { t: q.answers[i].t, p: q.answers[i].p } : null),
    owners: g.owners.slice(),
    strikes: g.strikes,
    pot: 0,
    turn: null,
    over: !!q && g.revealed.every(Boolean),
    timerLeft: Math.max(0, g.timerEnd - Date.now()),
    winner: g.winner,
    scores: { red: g.scores.red, blue: g.scores.blue }
  };
}

// اللي يشوفه المقدم/صاحب الغرفة: كل الإجابات
function hostGame(room) {
  const g = room.game;
  const q = curQuestion(g);
  const pub = pubGame(room);
  pub.all = q ? q.answers.map(a => ({ t: a.t, p: a.p })) : [];
  pub.revealed = g.revealed.slice();
  pub.canUndo = g.history.length > 0;
  pub.total = QUESTIONS.length;
  pub.usedCount = g.used.length;
  return pub;
}

function emitGame(code) {
  const room = rooms[code];
  if (!room) return;
  io.to(code).emit('game-state', pubGame(room));
  emitHostGame(code);
}

function emitHostGame(code) {
  const room = rooms[code];
  if (!room) return;
  const full = hostGame(room);
  const ids = new Set([room.owner]);
  const h = hostOf(room);
  if (h) ids.add(h.id);
  ids.forEach(id => io.to(id).emit('game-host', full));
}

function pickQuestion(game) {
  let pool = QUESTIONS.filter(q => !game.used.includes(q.id));
  if (!pool.length) {
    // خلصت كل الأسئلة: نبدأ من جديد (بدون تكرار السؤال الحالي)
    game.used = [];
    pool = QUESTIONS.filter(q => q.id !== game.qid);
  }
  return pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
}

function resetBoard(game) {
  game.revealed = [false, false, false, false, false];
  game.owners = [null, null, null, null, null];
  game.strikes = 0;
  game.history = [];
  game.timerEnd = 0;
  game.winner = false;
}

// نحفظ الحالة قبل أي تغيير عشان زر التراجع
function saveHistory(game) {
  game.history.push({
    revealed: game.revealed.slice(),
    owners: game.owners.slice(),
    strikes: game.strikes,
    scores: { red: game.scores.red, blue: game.scores.blue }
  });
  if (game.history.length > 50) game.history.shift();
}

function addScore(game, team, delta) {
  game.scores[team] = Math.max(0, game.scores[team] + delta);
}

// يسحب نقاط الإجابة من الفريق اللي أخذها
function takeBack(game, q, i) {
  const t = game.owners[i];
  if (!t) return;
  addScore(game, t, -q.answers[i].p);
  game.owners[i] = null;
}

function broadcast(code) {
  const room = rooms[code];
  if (!room) return;
  removeGhosts(room);
  ensureHost(room);
  const buzzChanged = syncWinner(room);
  io.to(code).emit('room-update', {
    code: code,
    hostBuzz: room.hostBuzz,
    lock: { red: !!room.lock.red, blue: !!room.lock.blue, crowd: !!room.lock.crowd },
    max: MAX_PLAYERS,
    players: room.players.map(p => ({
      id: p.id, name: p.name, team: p.team, slot: p.slot, seat: p.seat, skin: p.skin, owner: p.id === room.owner
    }))
  });
  if (buzzChanged) io.to(code).emit('buzz-state', room.buzz);
  emitHostGame(code);   // لو تغير المقدم ياخذ لوحة الأسئلة
}

// ===== السكن (الشكل) =====
const SKIN_DEFAULT = { color: '#ffffff', hat: 'none', glasses: 'none', mask: 'none', beard: 'none', shirt: 'none', pants: 'none', shoes: 'none' };

function cleanSkin(s) {
  const out = Object.assign({}, SKIN_DEFAULT);
  if (s && typeof s === 'object') {
    Object.keys(SKIN_DEFAULT).forEach(k => {
      if (typeof s[k] === 'string' && /^(#[0-9a-fA-F]{6}|[a-z]{1,10})$/.test(s[k])) out[k] = s[k];
    });
  }
  return out;
}

function addPlayer(code, socket, name, team, skin) {
  const room = rooms[code];
  room.players.push({
    id: socket.id,
    name: name,
    team: team,
    skin: skin,
    seat: -1,
    slot: team === 'host' ? 0 : freeSlot(room, team)
  });
  socket.join(code);
  socket.data.code = code;
  broadcast(code);
  socket.emit('buzz-state', room.buzz);
  socket.emit('game-state', pubGame(room));
  console.log('[' + code + '] ' + name + ' دخل (' + team + ') - العدد: ' + room.players.length);
}

// يحذف الغرفة نهائياً ويطلع كل اللي فيها
function closeRoom(code) {
  io.to(code).emit('room-closed');
  const ids = io.sockets.adapter.rooms.get(code);
  if (ids) {
    Array.from(ids).forEach(id => {
      const s = io.sockets.sockets.get(id);
      if (s) { s.data.code = null; s.leave(code); }
    });
  }
  delete rooms[code];
  console.log('[' + code + '] انحذفت الغرفة');
}

function leaveRoom(socket) {
  const code = socket.data.code;
  const room = rooms[code];
  if (!room) return;
  socket.data.code = null;
  socket.leave(code);
  // إذا صاحب الغرفة طلع، الجيم كله ينحذف
  if (room.owner === socket.id) return closeRoom(code);
  room.players = room.players.filter(p => p.id !== socket.id);
  broadcast(code);
}

function num(v) {
  v = Number(v);
  return Number.isFinite(v) ? v : 0;
}

io.on('connection', socket => {
  socket.on('create-room', (d, reply) => {
    if (typeof reply !== 'function') return;
    leaveRoom(socket);
    const code = makeCode();
    // المقدم يقدر يدق الجرس افتراضياً (صاحب الغرفة يقدر يقفله من لوحة التحكم)
    rooms[code] = {
      owner: socket.id,
      players: [],
      buzz: { open: false, winner: null },
      hostBuzz: true,
      lock: { red: false, blue: false, crowd: false },
      game: newGame()
    };
    const nm = typeof d === 'string' ? d : (d && d.name);
    addPlayer(code, socket, String(nm || 'المقدم').slice(0, 20), 'host', cleanSkin(d && d.skin));
    reply({ ok: true, code: code, v: 11 });
  });

  socket.on('join-room', (data, reply) => {
    if (typeof reply !== 'function') return;
    const code = String((data && data.code) || '').trim().toUpperCase();
    if (socket.data.code) return reply({ ok: false, error: 'أنت داخل غرفة بالفعل' });
    const room = rooms[code];
    if (!room) return reply({ ok: false, error: 'الغرفة غير موجودة' });
    removeGhosts(room);
    if (room.players.length >= MAX_PLAYERS) return reply({ ok: false, error: 'الغرفة ممتلئة' });
    const team = pickTeam(room);
    addPlayer(code, socket, String((data && data.name) || 'لاعب').slice(0, 20), team, cleanSkin(data && data.skin));
    reply({ ok: true, code: code, v: 11 });
  });

  socket.on('move', d => {
    const code = socket.data.code;
    if (!code || !rooms[code] || !d) return;
    socket.to(code).emit('moved', {
      id: socket.id,
      x: num(d.x), y: num(d.y), z: num(d.z), yaw: num(d.yaw)
    });
  });

  // ===== الجلوس على مقاعد الجمهور =====
  // { seat: رقم المقعد } أو { seat: -1 } للقيام
  socket.on('sit', (d, reply) => {
    const ack = typeof reply === 'function' ? reply : () => {};
    const code = socket.data.code;
    const room = rooms[code];
    const p = room && room.players.find(x => x.id === socket.id);
    if (!p) return ack({ ok: false, error: 'مو داخل غرفة' });
    // اللي صاحب الغرفة مثبّته ما يقدر يجلس ولا يقوم
    if (room.lock[p.team]) return ack({ ok: false, error: '📌 صاحب الغرفة مثبّتك في مكانك' });
    const seat = Number(d && d.seat);
    if (!Number.isInteger(seat)) return ack({ ok: false, error: 'طلب غير صحيح' });
    if (seat < 0) {
      p.seat = -1;
    } else {
      if (seat >= SEAT_COUNT) return ack({ ok: false, error: 'طلب غير صحيح' });
      if (room.players.some(x => x.id !== p.id && x.seat === seat)) return ack({ ok: false, error: '🪑 المقعد انحجز' });
      p.seat = seat;
    }
    broadcast(code);
    ack({ ok: true });
  });

  // لوحة التحكم: صاحب الغرفة ينقل أي لاعب لمكان معين { id, team, slot }
  // - المكان فاضي: اللاعب ينتقل له
  // - المكان فيه لاعب: يتبادلون الأماكن
  // - المقدم لو انتقل لفريق لازم يتبادل مع لاعب (هو اللي يصير مقدم بعده)
  socket.on('admin-set', (d, reply) => {
    const ack = typeof reply === 'function' ? reply : () => {};
    const code = socket.data.code;
    const room = rooms[code];
    if (!isOwner(room, socket.id)) return ack({ ok: false, error: 'هذي الصلاحية لصاحب الغرفة فقط' });
    const target = room.players.find(x => x.id === (d && d.id));
    const team = d && d.team;
    if (!target || !['host', 'red', 'blue'].includes(team)) return ack({ ok: false, error: 'طلب غير صحيح' });

    if (team === 'host') {
      if (target.team === 'host') return ack({ ok: true });
      const cur = hostOf(room);
      if (cur) { cur.team = target.team; cur.slot = target.slot; cur.seat = -1; }
      target.team = 'host';
      target.slot = 0;
      target.seat = -1;
    } else {
      const slot = Number(d.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot >= TEAM_MAX) return ack({ ok: false, error: 'طلب غير صحيح' });
      const occ = room.players.find(p => p.team === team && p.slot === slot && p.id !== target.id);
      if (target.team === 'host' && !occ) {
        return ack({ ok: false, error: 'لازم تختار مين يصير مقدم بعدك: انقر على لاعب بدل المكان الفاضي' });
      }
      if (occ) { occ.team = target.team; occ.slot = target.team === 'host' ? 0 : target.slot; occ.seat = -1; }
      target.team = team;
      target.slot = slot;
      target.seat = -1;
    }
    broadcast(code);
    ack({ ok: true });
  });

  // نقل لاعب للجمهور أو لفريق (أول مكان فاضي): { id, to: 'crowd' | 'red' | 'blue' }
  socket.on('admin-crowd', (d, reply) => {
    const ack = typeof reply === 'function' ? reply : () => {};
    const code = socket.data.code;
    const room = rooms[code];
    if (!isOwner(room, socket.id)) return ack({ ok: false, error: 'هذي الصلاحية لصاحب الغرفة فقط' });
    const target = room.players.find(x => x.id === (d && d.id));
    const to = d && d.to;
    if (!target || !['crowd', 'red', 'blue'].includes(to)) return ack({ ok: false, error: 'طلب غير صحيح' });
    if (target.team === to) return ack({ ok: true });
    const wasHost = target.team === 'host';
    if (wasHost && room.players.length < 2) return ack({ ok: false, error: 'ما في أحد ثاني يصير مقدم بدلك' });
    if (to !== 'crowd' && teamCount(room, to, target.id) >= TEAM_MAX) return ack({ ok: false, error: 'الفريق ممتلئ' });
    target.slot = freeSlot(room, to, target.id);
    target.team = to;
    target.seat = -1;
    if (wasHost) ensureHost(room, target.id);
    broadcast(code);
    ack({ ok: true });
  });

  // تثبيت فريق في أماكنهم: { team: 'red' | 'blue' | 'crowd', on: true/false }
  socket.on('set-team-lock', d => {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isOwner(room, socket.id) || !d) return;
    if (!['red', 'blue', 'crowd'].includes(d.team)) return;
    room.lock[d.team] = !!d.on;
    broadcast(code);
  });

  // زر واحد يثبّت (أو يفك) الكل: الأحمر + الأزرق + الجمهور
  socket.on('set-lock-all', on => {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isOwner(room, socket.id)) return;
    room.lock = { red: !!on, blue: !!on, crowd: !!on };
    broadcast(code);
  });

  // خيار: هل المقدم يقدر يدق الجرس؟ (صاحب الغرفة فقط)
  socket.on('set-host-buzz', on => {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isOwner(room, socket.id)) return;
    room.hostBuzz = !!on;
    broadcast(code);
  });

  // ===== الجرس =====
  function setBuzz(open) {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isController(room, socket.id)) return;
    room.buzz = { open: open, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
  }
  socket.on('buzz-open', () => setBuzz(true));
  socket.on('buzz-close', () => setBuzz(false));

  socket.on('buzz', () => {
    const code = socket.data.code;
    const room = rooms[code];
    const p = room && room.players.find(x => x.id === socket.id);
    if (!p || !room.buzz.open || room.buzz.winner) return;
    if (p.team === 'crowd') return;
    if (p.team === 'host' && !room.hostBuzz) return;
    room.buzz = { open: false, winner: { id: p.id, name: p.name, team: p.team } };
    io.to(code).emit('buzz-state', room.buzz);
  });

  // ===== الأسئلة (المقدم / صاحب الغرفة) =====
  function control(fn, needStarted) {
    return function (d) {
      const code = socket.data.code;
      const room = rooms[code];
      if (!isController(room, socket.id)) return;
      if (needStarted && !room.game.started) return;
      if (fn(room, d || {}, code) === false) return;
      emitGame(code);
    };
  }
  const withGame = fn => control(fn, true);

  function sendBuzz(room, code, open) {
    room.buzz = { open: open, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
  }

  function startFresh(room, code) {
    room.game = newGame();
    room.game.started = true;
    room.game.phase = 'ready';
    sendBuzz(room, code, false);
  }

  // بدء اللعبة: الشاشة تعرض "تم بدء اللعبة"، وبعدها المقدم يضغط زر السؤال
  socket.on('g-start', control((room, d, code) => startFresh(room, code), false));

  // تصفير اللعبة (النقاط والأسئلة المستخدمة)
  socket.on('g-reset', withGame((room, d, code) => startFresh(room, code)));

  // إنهاء اللعبة: يرجع كل شي للبداية
  socket.on('g-end', control((room, d, code) => {
    room.game = newGame();
    sendBuzz(room, code, false);
  }, false));

  // سؤال جديد عشوائي + يفتح الجرس تلقائياً
  socket.on('g-faceoff', withGame((room, d, code) => {
    const g = room.game;
    const q = pickQuestion(g);
    if (!q) return false;
    resetBoard(g);
    g.round += 1;
    g.phase = 'faceoff';
    g.qid = q.id;
    g.used.push(q.id);
    sendBuzz(room, code, true);
  }));

  // المربع الأحمر / الأزرق جنب الإجابة { i, team }:
  // - يكشف الإجابة ويضيف نقاطها للفريق صاحب لون المربع
  // - لو ضغطت نفس المربع مرة ثانية تنسحب النقاط وترجع الإجابة مخفية
  // - لو ضغطت المربع الثاني تنتقل النقاط للفريق الثاني
  socket.on('g-give', withGame((room, d, code) => {
    const g = room.game;
    const q = curQuestion(g);
    const i = Number(d.i);
    if (!q || !Number.isInteger(i) || i < 0 || i > 4) return false;
    if (d.team !== 'red' && d.team !== 'blue') return false;
    saveHistory(g);
    const same = g.owners[i] === d.team;
    takeBack(g, q, i);
    if (same) {
      g.revealed[i] = false;
    } else {
      g.revealed[i] = true;
      g.owners[i] = d.team;
      addScore(g, d.team, q.answers[i].p);
      sendBuzz(room, code, false);
    }
  }));

  // الضغط على الإجابة نفسها: يكشف / يخفي بدون نقاط (وإذا كانت محسوبة لفريق تنسحب)
  socket.on('g-reveal', withGame((room, d) => {
    const g = room.game;
    const q = curQuestion(g);
    const i = Number(d.i);
    if (!q || !Number.isInteger(i) || i < 0 || i > 4) return false;
    saveHistory(g);
    takeBack(g, q, i);
    g.revealed[i] = !g.revealed[i];
  }));

  socket.on('g-reveal-all', withGame(room => {
    const g = room.game;
    if (!curQuestion(g)) return false;
    saveHistory(g);
    g.revealed = [true, true, true, true, true];
  }));

  // خطأ ❌ (يزيد 1 لين 3، وبعدها يرجع 0)
  socket.on('g-strike', withGame((room, d, code) => {
    const g = room.game;
    if (!curQuestion(g)) return false;
    saveHistory(g);
    g.strikes = g.strikes >= 3 ? 0 : g.strikes + 1;
    if (g.strikes) io.to(code).emit('flash', { kind: 'wrong', count: g.strikes });
  }));

  // ↩️ تراجع عن آخر حركة
  socket.on('g-undo', withGame(room => {
    const last = room.game.history.pop();
    if (!last) return false;
    Object.assign(room.game, last);
  }));

  // ⏱️ مؤقت 20 ثانية
  socket.on('g-timer', withGame(room => {
    room.game.timerEnd = Date.now() + 20000;
  }));

  // 🏆 إعلان / إخفاء الفائز
  socket.on('g-winner', withGame(room => {
    room.game.winner = !room.game.winner;
  }));

  // تعديل يدوي للنقاط { team, delta }
  socket.on('g-score', withGame((room, d) => {
    if (d.team !== 'red' && d.team !== 'blue') return false;
    saveHistory(room.game);
    addScore(room.game, d.team, Math.round(num(d.delta)));
  }));

  // يمسح السؤال من الشاشة
  socket.on('g-clear', withGame((room, d, code) => {
    const g = room.game;
    resetBoard(g);
    g.phase = 'ready';
    g.qid = null;
    sendBuzz(room, code, false);
  }));

  socket.on('disconnect', () => leaveRoom(socket));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('نسخة السيرفر: v11  •  عدد الأسئلة: ' + QUESTIONS.length + '  •  التصنيفات: ' + CATEGORIES.join('، '));
  console.log('Server running on http://localhost:' + PORT);
  const nets = os.networkInterfaces();
  Object.keys(nets).forEach(name => {
    (nets[name] || []).forEach(n => {
      if (n.family === 'IPv4' && !n.internal) {
        console.log('على نفس الشبكة (واي فاي): http://' + n.address + ':' + PORT);
      }
    });
  });
});
