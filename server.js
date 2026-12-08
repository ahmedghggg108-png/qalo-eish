const express = require('express');
const http = require('http');
const os = require('os');
const { Server } = require('socket.io');
const QUESTIONS = require('./questions');
const accounts = require('./accounts');

const app = express();
const server = http.createServer(app);
// فحص الاتصال بسرعة عشان اللاعب اللي انقطع ما يبقى معلق
const io = new Server(server, { pingInterval: 5000, pingTimeout: 8000 });

// ملف الحسابات ما ينعرض للناس
app.use((req, res, next) => { if (/accounts\.json/i.test(req.path)) return res.status(404).end(); next(); });
// ملف أسئلة توب 10 فيه الإجابات، فما ينعرض للاعبين
app.use((req, res, next) => {
  let p = req.path;
  try { p = decodeURIComponent(p); } catch (e) {}
  if (/top10-questions/i.test(p)) return res.status(404).end();
  next();
});
app.use(express.json({ limit: '20kb' }));
app.get('/api/account/:id', (req, res) => { const a = accounts.get(req.params.id); a ? res.json({ name: a.name, look: a.look }) : res.status(404).end(); });
app.post('/api/account/:id', (req, res) => { const a = accounts.save(req.params.id, req.body || {}); a ? res.json({ ok: true }) : res.status(400).end(); });
app.use(express.static(__dirname));

// كل الغرف: { كود: { owner, players, buzz, hostBuzz, lock, game } }
// owner = اللي أنشأ الغرفة، وهو صاحب لوحة التحكم (حتى لو صار لاعب)
// المقدم = اللاعب اللي فريقه 'host'، ودايم لازم يكون في واحد
// الفرق: host / red / blue / crowd (الجمهور)
const rooms = {};
require('./chat')(io, rooms);
require('./manqara-server')(io);   // لعبة منقرة (مسار /manqara)
require('./top10-server')(io);     // لعبة توب 10 (مسار /top10)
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
    phase: 'idle',            // idle (ما بدأت) / ready (بدأت وبانتظار السؤال) / faceoff (سؤال عام) / round (سؤال التصنيف)
    round: 0,
    qid: null,
    cat: null,
    revealed: [false, false, false, false, false],
    strikes: 0,
    pot: 0,
    chooser: null,            // الفريق اللي يختار التصنيف (red / blue)
    scores: { red: 0, blue: 0 },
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
    cat: g.cat,
    chooser: g.chooser,
    catList: g.phase === 'pick' ? CATEGORIES.slice() : [],
    question: q ? q.q : '',
    answers: [0, 1, 2, 3, 4].map(i => (q && g.revealed[i]) ? { t: q.answers[i].t, p: q.answers[i].p } : null),
    strikes: g.strikes,
    pot: g.pot,
    scores: { red: g.scores.red, blue: g.scores.blue }
  };
}

// اللي يشوفه المقدم/صاحب الغرفة: كل الإجابات + التصنيفات
function hostGame(room) {
  const g = room.game;
  const q = curQuestion(g);
  const pub = pubGame(room);
  pub.all = q ? q.answers.map(a => ({ t: a.t, p: a.p })) : [];
  pub.revealed = g.revealed.slice();
  pub.cats = CATEGORIES.map(c => ({
    name: c,
    left: QUESTIONS.filter(x => x.cat === c && !g.used.includes(x.id)).length
  }));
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

function pickQuestion(game, cat, room) {
  let pool = QUESTIONS.filter(q => (!cat || q.cat === cat) && !game.used.includes(q.id));
  if (!pool.length) {
    // خلصت أسئلة هالتصنيف: نبدأ منها من جديد
    game.used = game.used.filter(id => {
      const q = QUESTIONS.find(x => x.id === id);
      return cat && q && q.cat !== cat;
    });
    pool = QUESTIONS.filter(q => (!cat || q.cat === cat) && !game.used.includes(q.id));
  }
  if (!pool.length) return null;
  // نفضّل سؤال ما شافه أي حساب موجود بالغرفة (لاعبين ومقدم)
  const ids = room ? room.players.map(p => p.acct).filter(Boolean) : [];
  if (ids.length) { const q = accounts.pickQuestion(ids, pool, []); if (q) return q; }
  return pool[Math.floor(Math.random() * pool.length)];
}

function loadQuestion(game, q) {
  game.qid = q.id;
  game.used.push(q.id);
  game.revealed = [false, false, false, false, false];
  game.strikes = 0;
  game.pot = 0;
}

function recalcPot(game) {
  const q = curQuestion(game);
  game.pot = q ? q.answers.reduce((s, a, i) => s + (game.revealed[i] ? a.p : 0), 0) : 0;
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
const SKIN_DEFAULT = { color: '#ffffff', hat: 'none', glasses: 'none', mask: 'none', beard: 'none', shirt: 'none', jacket: 'none', tie: 'none', neck: 'none', extra: 'none' };

function cleanSkin(s) {
  const out = Object.assign({}, SKIN_DEFAULT);
  if (s && typeof s === 'object') {
    Object.keys(SKIN_DEFAULT).forEach(k => {
      if (typeof s[k] === 'string' && /^(#[0-9a-fA-F]{6}|[a-z]{1,10})$/.test(s[k])) out[k] = s[k];
    });
  }
  return out;
}

function addPlayer(code, socket, name, team, skin, acct) {
  const room = rooms[code];
  room.players.push({
    id: socket.id,
    name: name,
    team: team,
    skin: skin,
    acct: accounts.okId(acct) ? acct : null,
    seat: -1,
    slot: team === 'host' ? 0 : freeSlot(room, team)
  });
  if (accounts.okId(acct)) accounts.save(acct, { name: name, look: skin });
  socket.join(code);
  socket.data.code = code;
  broadcast(code);
  socket.emit('buzz-state', room.buzz);
  socket.emit('game-state', pubGame(room));
  if (room.explain) {
    const me = room.players.find(x => x.id === socket.id);
    const map = seatEveryone(room, [me]);
    broadcast(code);
    socket.emit('explain', { on: true, mode: room.explain.mode, seats: map });
  }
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
  if (rooms[code] && rooms[code].explain) clearTimeout(rooms[code].explain.timer);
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

// ===== شرح الطور: إطفاء اللمبات + جلوس الكل بالمقاعد الخلفية عشوائي + شاشة الشرح =====
const EXPLAIN_MODES = ['family'];
const SEATS_PER_ROW = 12;                  // لازم يطابق stage.html (6 مقاعد × 2 جهة)
const BACK_FIRST = 4 * SEATS_PER_ROW;      // الصفوف 5 و6 و7 هي الخلفية (من 48 إلى 83)
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
// يرجّع مقاعد حرة: الخلفية أول (عشوائي)، وإذا ما كفت نكمل من الصفوف اللي قدام
function freeBackSeats(room, taken) {
  const free = (i) => !taken.has(i);
  const back = []; for (let i = BACK_FIRST; i < SEAT_COUNT; i++) if (free(i)) back.push(i);
  const front = []; for (let i = BACK_FIRST - 1; i >= 0; i--) if (free(i)) front.push(i);
  return shuffle(back).concat(front);
}
function seatEveryone(room, players) {
  const taken = new Set(room.players.filter(p => !players.includes(p) && p.seat >= 0).map(p => p.seat));
  const seats = freeBackSeats(room, taken);
  const map = {};
  shuffle(players.slice()).forEach((p, i) => { if (seats[i] !== undefined) { p.seat = seats[i]; map[p.id] = p.seat; } });
  return map;
}
function startExplain(code, mode) {
  const room = rooms[code];
  if (!room || room.explain) return;
  const seats = seatEveryone(room, room.players);
  room.explain = { mode: mode, timer: setTimeout(() => stopExplain(code), 4 * 60 * 1000) };
  broadcast(code);
  io.to(code).emit('explain', { on: true, mode: mode, seats: seats });
}
function stopExplain(code) {
  const room = rooms[code];
  if (!room || !room.explain) return;
  clearTimeout(room.explain.timer);
  room.explain = null;
  room.players.forEach(p => { p.seat = -1; });
  broadcast(code);
  io.to(code).emit('explain', { on: false });
}

io.on('connection', socket => {
  socket.on('explain', (d) => {
    const code = socket.data.code, room = rooms[code];
    if (!isController(room, socket.id)) return;
    if (room.explain) return stopExplain(code);
    const mode = d && EXPLAIN_MODES.includes(d.mode) ? d.mode : EXPLAIN_MODES[0];
    startExplain(code, mode);
  });
  socket.on('explain-done', () => {
    const code = socket.data.code, room = rooms[code];
    if (isController(room, socket.id)) stopExplain(code);
  });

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
    addPlayer(code, socket, String(nm || 'المقدم').slice(0, 20), 'host', cleanSkin(d && d.skin), d && d.acct);
    reply({ ok: true, code: code, v: 6 });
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
    addPlayer(code, socket, String((data && data.name) || 'لاعب').slice(0, 20), team, cleanSkin(data && data.skin), data && data.acct);
    reply({ ok: true, code: code, v: 6 });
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
    if (room.explain) return ack({ ok: false, error: '🎬 الشرح شغال' });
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
  function withGame(fn) {
    return function (d) {
      const code = socket.data.code;
      const room = rooms[code];
      if (!isController(room, socket.id) || !room.game.started) return;
      fn(room, d || {});
      emitGame(code);
    };
  }

  // سؤال عام عشوائي (الجميع يتنافس عليه بالجرس) + يفتح الجرس تلقائياً
  // بدء اللعبة: الشاشة تعرض "تم بدء اللعبة"، وبعدها المقدم يضغط زر السؤال العام
  socket.on('g-start', function () {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isController(room, socket.id)) return;
    room.game = newGame();
    room.game.started = true;
    room.game.phase = 'ready';
    room.buzz = { open: false, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
    emitGame(code);
  });

  // إنهاء اللعبة: يرجع كل شي للبداية
  socket.on('g-end', function () {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isController(room, socket.id)) return;
    room.game = newGame();
    room.buzz = { open: false, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
    emitGame(code);
  });

  socket.on('g-faceoff', function () {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isController(room, socket.id)) return;
    const g = room.game;
    if (!g.started) return;
    const q = pickQuestion(g, null, room);
    if (!q) return;
    g.round += 1;
    g.phase = 'faceoff';
    g.cat = null;
    g.chooser = null;
    loadQuestion(g, q);
    room.buzz = { open: true, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
    emitGame(code);
  });

  // الفايز اختار تصنيف: سؤال من هالتصنيف
  socket.on('g-cat', withGame((room, d) => {
    if (!CATEGORIES.includes(d.cat)) return;
    const g = room.game;
    const q = pickQuestion(g, d.cat, room);
    if (!q) return;
    g.phase = 'round';
    g.cat = d.cat;
    g.chooser = null;
    if (!g.round) g.round = 1;
    loadQuestion(g, q);
  }));

  // المقدم يحدد أي فريق يختار التصنيف { team }: يحسب له رصيد السؤال العام وتطلع التصنيفات على الشاشة
  socket.on('g-pick', function (d) {
    const code = socket.data.code;
    const room = rooms[code];
    if (!isController(room, socket.id) || !room.game.started || !d) return;
    const g = room.game;
    if (d.team !== 'red' && d.team !== 'blue') return;
    if (g.phase !== 'faceoff' && g.phase !== 'pick') return;
    g.scores[d.team] += g.pot;
    g.pot = 0;
    g.phase = 'pick';
    g.chooser = d.team;
    g.qid = null;
    g.revealed = [false, false, false, false, false];
    g.strikes = 0;
    room.buzz = { open: false, winner: null };
    io.to(code).emit('buzz-state', room.buzz);
    emitGame(code);
  });

  // يكشف / يخفي إجابة { i }
  socket.on('g-reveal', withGame((room, d) => {
    const g = room.game;
    const i = Number(d.i);
    if (!curQuestion(g) || !Number.isInteger(i) || i < 0 || i > 4) return;
    g.revealed[i] = !g.revealed[i];
    recalcPot(g);
  }));

  socket.on('g-reveal-all', withGame(room => {
    const g = room.game;
    if (!curQuestion(g)) return;
    g.revealed = [true, true, true, true, true];
    recalcPot(g);
  }));

  // خطأ ❌ (يزيد 1 لين 3، وبعدها يرجع 0)
  socket.on('g-strike', withGame(room => {
    const g = room.game;
    g.strikes = g.strikes >= 3 ? 0 : g.strikes + 1;
  }));

  // يعطي رصيد الجولة لفريق { team }
  socket.on('g-award', withGame((room, d) => {
    if (d.team !== 'red' && d.team !== 'blue') return;
    const g = room.game;
    g.scores[d.team] += g.pot;
    g.pot = 0;
  }));

  // تعديل يدوي للنقاط { team, delta }
  socket.on('g-score', withGame((room, d) => {
    if (d.team !== 'red' && d.team !== 'blue') return;
    const g = room.game;
    g.scores[d.team] = Math.max(0, g.scores[d.team] + Math.round(num(d.delta)));
  }));

  // يمسح السؤال من الشاشة
  socket.on('g-clear', withGame(room => {
    const g = room.game;
    g.phase = 'ready';
    g.chooser = null;
    g.qid = null;
    g.cat = null;
    g.revealed = [false, false, false, false, false];
    g.strikes = 0;
    g.pot = 0;
  }));

  // يصفّر اللعبة كلها (النقاط والأسئلة المستخدمة)
  socket.on('g-reset', withGame(room => {
    room.game = newGame();
    room.game.started = true;
    room.game.phase = 'ready';
  }));

  socket.on('disconnect', () => leaveRoom(socket));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('نسخة السيرفر: v6  •  عدد الأسئلة: ' + QUESTIONS.length + '  •  التصنيفات: ' + CATEGORIES.join('، '));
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
