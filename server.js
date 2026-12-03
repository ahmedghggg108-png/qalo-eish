const express = require('express');
const http = require('http');
const os = require('os');
const path = require('path');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
// فحص الاتصال بسرعة عشان اللاعب اللي انقطع ما يبقى معلق
const io = new Server(server, { pingInterval: 5000, pingTimeout: 8000 });

app.use(express.static(path.join(__dirname, 'public')));

// كل الغرف: { كود: { owner, players: [ {id, name, team, slot, skin} ], buzz, hostBuzz } }
// owner = اللي أنشأ الغرفة، وهو صاحب لوحة التحكم (حتى لو صار لاعب)
// المقدم = اللاعب اللي فريقه 'host'، ودايم لازم يكون في واحد
const rooms = {};
const TEAM_MAX = 5;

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

function pickTeam(room) {
  const red = teamCount(room, 'red');
  const blue = teamCount(room, 'blue');
  if (red >= TEAM_MAX && blue >= TEAM_MAX) return null;
  return red <= blue ? 'red' : 'blue';
}

function freeSlot(room, team, exceptId) {
  const used = room.players.filter(p => p.team === team && p.id !== exceptId).map(p => p.slot);
  for (let i = 0; i < TEAM_MAX; i++) if (!used.includes(i)) return i;
  return 0;
}

function hostOf(room) {
  return room.players.find(p => p.team === 'host');
}

// يشيل أي لاعب ما عاد متصل (لاعب وهمي)
function removeGhosts(room) {
  room.players = room.players.filter(p => io.sockets.sockets.has(p.id));
}

// لازم دايم يكون في مقدم: إذا المقدم راح، صاحب الغرفة ياخذ مكانه
function ensureHost(room) {
  if (hostOf(room)) return;
  const next = room.players.find(p => p.id === room.owner) || room.players[0];
  if (next) { next.team = 'host'; next.slot = 0; }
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

// صاحب الغرفة أو المقدم يتحكم بالجرس
function isController(room, id) {
  if (!room) return false;
  if (room.owner === id) return true;
  const p = room.players.find(x => x.id === id);
  return !!p && p.team === 'host';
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
    players: room.players.map(p => ({
      id: p.id, name: p.name, team: p.team, slot: p.slot, skin: p.skin, owner: p.id === room.owner
    }))
  });
  if (buzzChanged) io.to(code).emit('buzz-state', room.buzz);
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
    slot: team === 'host' ? 0 : freeSlot(room, team)
  });
  socket.join(code);
  socket.data.code = code;
  broadcast(code);
  socket.emit('buzz-state', room.buzz);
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
    rooms[code] = { owner: socket.id, players: [], buzz: { open: false, winner: null }, hostBuzz: true };
    const nm = typeof d === 'string' ? d : (d && d.name);
    addPlayer(code, socket, String(nm || 'المقدم').slice(0, 20), 'host', cleanSkin(d && d.skin));
    reply({ ok: true, code: code, v: 5 });
  });

  socket.on('join-room', (data, reply) => {
    if (typeof reply !== 'function') return;
    const code = String((data && data.code) || '').trim().toUpperCase();
    if (socket.data.code) return reply({ ok: false, error: 'أنت داخل غرفة بالفعل' });
    const room = rooms[code];
    if (!room) return reply({ ok: false, error: 'الغرفة غير موجودة' });
    removeGhosts(room);
    const team = pickTeam(room);
    if (!team) return reply({ ok: false, error: 'الغرفة ممتلئة' });
    addPlayer(code, socket, String((data && data.name) || 'لاعب').slice(0, 20), team, cleanSkin(data && data.skin));
    reply({ ok: true, code: code, v: 5 });
  });

  socket.on('move', d => {
    const code = socket.data.code;
    if (!code || !rooms[code] || !d) return;
    socket.to(code).emit('moved', {
      id: socket.id,
      x: num(d.x), y: num(d.y), z: num(d.z), yaw: num(d.yaw)
    });
  });

  // لوحة التحكم: صاحب الغرفة ينقل أي لاعب لمكان معين { id, team, slot }
  // - المكان فاضي: اللاعب ينتقل له
  // - المكان فيه لاعب: يتبادلون الأماكن
  // - المقدم لو انتقل لفريق لازم يتبادل مع لاعب (هو اللي يصير مقدم بعده)
  socket.on('admin-set', (d, reply) => {
    const ack = typeof reply === 'function' ? reply : () => {};
    const code = socket.data.code;
    const room = rooms[code];
    if (!room || room.owner !== socket.id) return ack({ ok: false, error: 'هذي الصلاحية لصاحب الغرفة فقط' });
    const target = room.players.find(x => x.id === (d && d.id));
    const team = d && d.team;
    if (!target || !['host', 'red', 'blue'].includes(team)) return ack({ ok: false, error: 'طلب غير صحيح' });

    if (team === 'host') {
      if (target.team === 'host') return ack({ ok: true });
      const cur = hostOf(room);
      if (cur) { cur.team = target.team; cur.slot = target.slot; }
      target.team = 'host';
      target.slot = 0;
    } else {
      const slot = Number(d.slot);
      if (!Number.isInteger(slot) || slot < 0 || slot >= TEAM_MAX) return ack({ ok: false, error: 'طلب غير صحيح' });
      const occ = room.players.find(p => p.team === team && p.slot === slot && p.id !== target.id);
      if (target.team === 'host' && !occ) {
        return ack({ ok: false, error: 'لازم تختار مين يصير مقدم بعدك: انقر على لاعب بدل المكان الفاضي' });
      }
      if (occ) { occ.team = target.team; occ.slot = target.team === 'host' ? 0 : target.slot; }
      target.team = team;
      target.slot = slot;
    }
    broadcast(code);
    ack({ ok: true });
  });

  // خيار: هل المقدم يقدر يدق الجرس؟ (صاحب الغرفة فقط)
  socket.on('set-host-buzz', on => {
    const code = socket.data.code;
    const room = rooms[code];
    if (!room || room.owner !== socket.id) return;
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
    if (p.team === 'host' && !room.hostBuzz) return;
    room.buzz = { open: false, winner: { id: p.id, name: p.name, team: p.team } };
    io.to(code).emit('buzz-state', room.buzz);
  });

  socket.on('disconnect', () => leaveRoom(socket));
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log('نسخة السيرفر: v5');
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