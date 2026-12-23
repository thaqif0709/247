// The relay for two-player games of 2:47. It keeps no game state: it gives the host a room
// code, pairs whoever joins with that code, and passes every message from one to the other.
import { createServer } from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 8787;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // (no I or O: they read as digits)
const rooms = new Map();                      // code -> { host, guest, t }

const http = createServer((req, res) => {
  res.writeHead(200, { 'content-type': 'text/plain', 'access-control-allow-origin': '*' });
  res.end(`2:47 relay: ${rooms.size} room(s)\n`);
});
const wss = new WebSocketServer({ server: http, maxPayload: 64 * 1024 });

const send = (ws, msg) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(msg)); };
const newCode = () => { for (;;) { let c = ''; for (let i = 0; i < 4; i++) c += LETTERS[Math.floor(Math.random() * LETTERS.length)]; if (!rooms.has(c)) return c; } };
const pair = (room) => { if (room.host && room.guest) { send(room.host, { t: 'peer', on: true }); send(room.guest, { t: 'peer', on: true }); } };

wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('message', (data, binary) => {
    if (binary) return;
    const text = data.toString();
    if (!ws.room) {
      // The first message says who this is.
      let m; try { m = JSON.parse(text); } catch { return ws.close(); }
      const want = String(m.code || '').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 4);
      if (m.t === 'host') {
        // A host may ask for its old code back (after moving on to the next night).
        let room = want.length === 4 ? rooms.get(want) : null;
        if (room && room.host && room.host.readyState === 1) room = null;
        const code = room ? want : want.length === 4 && !rooms.has(want) ? want : newCode();
        if (!room) { room = { host: null, guest: null }; rooms.set(code, room); }
        room.host = ws; ws.room = room; ws.code = code; ws.role = 'host';
        send(ws, { t: 'room', code });
        pair(room);
      } else if (m.t === 'join') {
        let room = rooms.get(want);
        if (!room && m.wait && want.length === 4) { room = { host: null, guest: null }; rooms.set(want, room); }   // (the host is on its way back)
        if (!room) { send(ws, { t: 'error', text: 'No game with that code.' }); return ws.close(); }
        if (room.guest && room.guest.readyState === 1) { send(ws, { t: 'error', text: 'That game already has two players.' }); return ws.close(); }
        room.guest = ws; ws.room = room; ws.code = want; ws.role = 'guest';
        send(ws, { t: 'room', code: want });
        pair(room);
      } else ws.close();
      return;
    }
    // Everything after that goes straight to the other player.
    const other = ws.role === 'host' ? ws.room.guest : ws.room.host;
    if (other && other.readyState === 1) other.send(text);
  });
  ws.on('close', () => {
    const room = ws.room;
    if (!room) return;
    if (room[ws.role] === ws) room[ws.role] = null;
    send(ws.role === 'host' ? room.guest : room.host, { t: 'peer', on: false });
    room.t = Date.now();
  });
});

// Drop dead connections, and rooms nobody has been in for ten minutes.
setInterval(() => {
  for (const ws of wss.clients) { if (!ws.alive) { ws.terminate(); continue; } ws.alive = false; ws.ping(); }
  for (const [code, room] of rooms) {
    const live = (s) => s && s.readyState === 1;
    if (!live(room.host) && !live(room.guest) && Date.now() - (room.t ?? Date.now()) > 600000) rooms.delete(code);
    else if (!live(room.host) && !live(room.guest) && !room.t) room.t = Date.now();
  }
}, 20000);

http.listen(PORT, () => console.log(`2:47 relay listening on ${PORT}`));
