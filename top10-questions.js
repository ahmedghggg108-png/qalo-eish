// لعبة توب 10 (فردي + جماعي) على مسار /top10
const QUESTIONS = require('./top10-questions');

const TEAM_SIZE = 2;     // عدد اللاعبين بكل فريق
const MAX_STRIKES = 3;
const TEAMS = ['red', 'blue'];
const SEATS = ['host'];
TEAMS.forEach(t => { for (let i = 0; i < TEAM_SIZE; i++) SEATS.push(t + i); });

const teamOf = seat => seat === 'host' || seat === 'solo' ? seat : seat.slice(0, -1);

// توحيد الكتابة: همزات، تاء مربوطة، "ال" التعريف، والمسافات
function norm(s) {
  return String(s).toLowerCase()
    .replace(/[ً-ٰٟـ]/g, '')
    .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
    .replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d))
    .split(/\s+/).map(w => w.replace(/^ال(?=..)/, '')).join('');
}

module.exports = function (io) {
  const nsp = io.of('/top10');
  const rooms = {};

  function makeCode() {
    const letters = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
    let code;
    do { code = Array.from({ length: 4 }, () => letters[Math.floor(Math.random() * letters.length)]).join(''); }
    while (rooms[code]);
    return code;
  }

  function newRoom(code, owner, solo) {
    const order = QUESTIONS.map((q, i) => i).sort(() => Math.random() - 0.5);
    return { code, owner, solo, players: [], order, n: 0, started: false,
      revealed: [], strikes: {}, scores: {}, turn: null, over: false };
  }

  const sides = room => room.solo ? ['solo'] : TEAMS;
  const question = room => QUESTIONS[room.order[room.n % room.order.length]];

  function loadRound(room) {
    room.revealed = Array(10).fill(null);   // null أو اسم الفريق اللي جابها
    room.over = false;
    sides(room).forEach(t => { room.strikes[t] = 0; });
    room.turn = sides(room)[room.n % sides(room).length];
  }

  function startGame(room) {
    room.started = true;
    room.n = 0;
    room.order.sort(() => Math.random() - 0.5);
    sides(room).forEach(t => { room.scores[t] = 0; });
    loadRound(room);
  }

  function nextTurn(room) {
    const other = sides(room).find(t => t !== room.turn);
    if (other && room.strikes[other] < MAX_STRIKES) room.turn = other;
  }

  function checkOver(room) {
    if (room.revealed.every(Boolean) || sides(room).every(t => room.strikes[t] >= MAX_STRIKES)) room.over = true;
    else if (room.strikes[room.turn] >= MAX_STRIKES) nextTurn(room);
  }

  function award(room, i, team) {
    room.revealed[i] = team;
    room.scores[team] += i + 1;
  }

  function strike(room) {
    room.strikes[room.turn]++;
    nextTurn(room);
    checkOver(room);
  }

  // كل لاعب ياخذ نسخته: الإجابات المخفية توصل للمقدم فقط
  function send(room) {
    room.players.forEach(me => {
      const state = {
        code: room.code, solo: room.solo, started: room.started, teamSize: TEAM_SIZE,
        me: { id: me.id, seat: me.seat, owner: me.id === room.owner },
        players: room.players.map(p => ({ id: p.id, name: p.name, seat: p.seat, owner: p.id === room.owner }))
      };
      if (room.started) {
        const q = question(room);
        Object.assign(state, {
          question: q.q, round: room.n + 1, turn: room.turn, over: room.over,
          strikes: room.strikes, scores: room.scores,
          answers: q.a.map((a, i) => {
            const by = room.revealed[i];
            const show = by || room.over || me.seat === 'host';
            return { t: show ? a.split('|')[0] : null, by };
          })
        });
      }
      nsp.to(me.id).emit('state', state);
    });
  }

  function leave(socket) {
    const room = rooms[socket.data.code];
    if (!room) return;
    socket.data.code = null;
    socket.leave(room.code);
    // صاحب الغرفة طلع: الغرفة تنحذف
    if (room.owner === socket.id) {
      room.players.filter(p => p.id !== socket.id).forEach(p => {
        const s = nsp.sockets.get(p.id);
        if (s) { s.data.code = null; s.leave(room.code); s.emit('closed'); }
      });
      delete rooms[room.code];
      return;
    }
    const gone = room.players.find(p => p.id === socket.id);
    room.players = room.players.filter(p => p !== gone);
    // المقدم طلع وسط اللعبة: صاحب الغرفة ياخذ مكانه
    if (room.started && gone && gone.seat === 'host') room.players.find(p => p.id === room.owner).seat = 'host';
    send(room);
  }

  function add(room, socket, name, seat) {
    room.players.push({ id: socket.id, name: String(name || 'لاعب').slice(0, 20), seat });
    socket.join(room.code);
    socket.data.code = room.code;
  }

  nsp.on('connection', socket => {
    // يشغّل الحدث بس إذا اللاعب داخل غرفة
    function on(event, fn) {
      socket.on(event, d => {
        const room = rooms[socket.data.code];
        const me = room && room.players.find(p => p.id === socket.id);
        if (!me || fn(room, me, d) === false) return;
        send(room);
      });
    }
    const playing = room => room.started && !room.over;

    socket.on('solo', name => {
      leave(socket);
      const room = rooms['solo:' + socket.id] = newRoom('solo:' + socket.id, socket.id, true);
      add(room, socket, name, 'solo');
      startGame(room);
      send(room);
    });

    socket.on('create', name => {
      leave(socket);
      const code = makeCode();
      const room = rooms[code] = newRoom(code, socket.id, false);
      add(room, socket, name, 'host');
      send(room);
    });

    socket.on('join', d => {
      leave(socket);
      const code = String((d && d.code) || '').trim().toUpperCase();
      const room = /^[A-Z]{4}$/.test(code) ? rooms[code] : null;
      if (!room) return socket.emit('msg', 'الغرفة غير موجودة');
      const free = SEATS.filter(s => !room.players.some(p => p.seat === s));
      const count = t => room.players.filter(p => teamOf(p.seat) === t).length;
      // يوزع على الفريق الأقل عدد، ومكان المقدم آخر شي
      const seat = free.filter(s => s !== 'host').sort((a, b) => count(teamOf(a)) - count(teamOf(b)))[0] || free[0];
      if (!seat) return socket.emit('msg', 'الغرفة ممتلئة');
      add(room, socket, d.name, seat);
      send(room);
    });

    // اللاعب يجلس بمكان فاضي (قبل البدء)
    on('sit', (room, me, seat) => {
      if (room.started || !SEATS.includes(seat) || room.players.some(p => p.seat === seat)) return false;
      me.seat = seat;
    });

    // صاحب الغرفة ينقل أي لاعب، ولو المكان مشغول يتبادلون
    on('move', (room, me, d) => {
      if (room.started || me.id !== room.owner || !d || !SEATS.includes(d.seat)) return false;
      const target = room.players.find(p => p.id === d.id);
      if (!target) return false;
      const other = room.players.find(p => p.seat === d.seat);
      if (other) other.seat = target.seat;
      target.seat = d.seat;
    });

    on('start', (room, me) => {
      if (room.started || (me.id !== room.owner && me.seat !== 'host')) return false;
      const has = t => room.players.some(p => teamOf(p.seat) === t);
      if (!has('host') || !TEAMS.every(has)) {
        socket.emit('msg', 'لازم مقدم، ولاعب واحد على الأقل بكل فريق');
        return false;
      }
      startGame(room);
    });

    on('guess', (room, me, text) => {
      if (!playing(room) || teamOf(me.seat) !== room.turn) return false;
      const g = norm(String(text || '').slice(0, 40));
      if (!g) return false;
      const i = question(room).a.findIndex(a => a.split('|').some(x => norm(x) === g));
      if (i >= 0 && room.revealed[i]) { socket.emit('msg', 'هذي انقالت من قبل'); return false; }
      if (i >= 0) {
        award(room, i, room.turn);
        nextTurn(room);
        checkOver(room);
      } else strike(room);
      nsp.to(room.code).emit('msg', i >= 0 ? '✅ ' + me.name + ': صح! +' + (i + 1) : '❌ ' + me.name + ': ' + String(text).slice(0, 40));
    });

    // ===== أزرار المقدم =====
    on('give', (room, me, d) => {
      if (me.seat !== 'host' || !playing(room) || !d || !TEAMS.includes(d.team)) return false;
      if (!Number.isInteger(d.i) || d.i < 0 || d.i > 9 || room.revealed[d.i]) return false;
      award(room, d.i, d.team);
      if (d.team === room.turn) nextTurn(room);
      checkOver(room);
    });
    on('strike', (room, me) => {
      if (me.seat !== 'host' || !playing(room)) return false;
      strike(room);
    });
    on('unstrike', (room, me, team) => {
      if (me.seat !== 'host' || !playing(room) || !room.strikes[team]) return false;
      room.strikes[team]--;
    });
    on('pass', (room, me) => {
      if (me.seat !== 'host' || !playing(room)) return false;
      nextTurn(room);
    });
    on('end-round', (room, me) => {
      if ((me.seat !== 'host' && !room.solo) || !playing(room)) return false;
      room.over = true;
    });
    on('next', (room, me) => {
      if ((me.seat !== 'host' && !room.solo) || !room.started || !room.over) return false;
      room.n++;
      loadRound(room);
    });
    on('lobby', (room, me) => {
      if (room.solo || me.seat !== 'host') return false;
      room.started = false;
    });

    socket.on('leave', () => leave(socket));
    socket.on('disconnect', () => leave(socket));
  });
};
