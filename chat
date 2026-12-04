// chat.js — شات بسيط للغرفة (يُربط من server.js بسطر واحد)
module.exports = function (io, rooms) {
  io.on('connection', socket => {
    socket.on('chat', d => {
      const room = rooms[socket.data.code];
      const p = room && room.players.find(x => x.id === socket.id);
      if (!p) return;
      const text = String((d && d.text) || '').replace(/\s+/g, ' ').trim().slice(0, 120);
      if (!text) return;
      const now = Date.now();                                  // منع السبام: رسالة كل 0.7 ثانية
      if (now - (socket.data.lastChat || 0) < 700) return;
      socket.data.lastChat = now;
      io.to(socket.data.code).emit('chat', { id: socket.id, name: p.name, team: p.team, text: text });
    });
  });
};
