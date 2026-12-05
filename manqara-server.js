// manqara-server.js — سيرفر لعبة منقرة (يشتغل جوّا server.js على مسار socket.io منفصل: /manqara)
// الاستدعاء من server.js:  require('./manqara-server')(io);
const CATS = require('./manqara-questions');

const TEAM_SIZE = 4;       // أقصى عدد لاعبين بكل فريق
const PICKS_PER_TEAM = 3;  // كل فريق يختار 3 فئات
const TEAMS = ['blue', 'red'];   // blue = الفريق 1، red = الفريق 2

module.exports = function (io) {
  const nsp = io.of('/manqara');
  const rooms = {};
  const catIds = new Set(CATS.map(c => c.id));
  const catList = CATS.map(c => ({ id: c.id, name: c.name, group: c.group, icon: c.icon }));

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
      canStart: room.picks.blue.length === PICKS_PER_TEAM && room.picks.red.length === PICKS_PER_TEAM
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
        code, phase: 'lobby', hostId: socket.id, hostName: cleanName(data && data.name, 'المقدم'),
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
      room.phase = 'countdown';   // عد تنازلي 3 2 1 عند الجميع، بعدها تبدأ اللعبة
      ok(cb); push(room);
      room.timer = setTimeout(() => {
        if (rooms[room.code] !== room) return;
        room.phase = 'playing'; push(room);
      }, 3600);
    });

    socket.on('disconnect', () => {
      const room = ctx(); if (!room) return;
      if (socket.id === room.hostId) {          // المقدم طلع = تنقفل الغرفة
        clearTimeout(room.timer);
        nsp.to(room.code).emit('closed');
        delete rooms[room.code];
        return;
      }
      room.players = room.players.filter(p => p.id !== socket.id);
      push(room);
    });
  });
};
