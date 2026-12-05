// Relais multijoueur : gère les salles (code de 4 lettres) et fait suivre les messages.
// Il ne simule rien : c'est le navigateur de l'hôte qui fait tourner le monde.
import http from 'node:http';
import { WebSocketServer } from 'ws';

const PORT = process.env.PORT || 8080;
const MAX_PLAYERS = 8;
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';   // sans I ni O (confondus avec 1 et 0)

const rooms = new Map();   // code → { code, v, host, clients: Map<id, ws> }
let nextId = 1;

const server = http.createServer((req, res) => {
  res.writeHead(req.url.endsWith('/health') ? 200 : 404, { 'content-type': 'text/plain' });
  res.end(req.url.endsWith('/health') ? `ok ${rooms.size} salles\n` : 'not found\n');
});
const wss = new WebSocketServer({ server, maxPayload: 64 * 1024 });

function newCode() {
  let code;
  do code = Array.from({ length: 4 }, () => LETTERS[Math.floor(Math.random() * LETTERS.length)]).join('');
  while (rooms.has(code));
  return code;
}

const send = (ws, msg) => ws.readyState === ws.OPEN && ws.send(typeof msg === 'string' ? msg : JSON.stringify(msg));
const broadcast = (room, msg, except) => {
  const data = JSON.stringify(msg);
  for (const ws of room.clients.values()) if (ws !== except) send(ws, data);
};

function enter(ws, room, code, name) {
  ws.id = String(nextId++);
  ws.name = String(name || 'Truand').slice(0, 16);
  ws.room = room;
  const peers = [...room.clients.values()].map((c) => ({ id: c.id, name: c.name }));
  room.clients.set(ws.id, ws);
  room.host ??= ws.id;
  send(ws, { t: 'welcome', id: ws.id, code, hostId: room.host, peers });
  broadcast(room, { t: 'peer+', id: ws.id, name: ws.name }, ws);
}

function leave(ws) {
  const room = ws.room;
  if (!room) return;
  room.clients.delete(ws.id);
  ws.room = null;
  if (!room.clients.size) return rooms.delete(room.code);
  broadcast(room, { t: 'peer-', id: ws.id });
  if (room.host === ws.id) {   // l'hôte part : le plus ancien joueur reprend la simulation du monde
    room.host = room.clients.keys().next().value;
    broadcast(room, { t: 'host', id: room.host });
  }
}

wss.on('connection', (ws) => {
  ws.alive = true;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('close', () => leave(ws));
  ws.on('message', (data) => {
    let msg;
    try { msg = JSON.parse(data); } catch { return; }
    if (!msg || typeof msg !== 'object' || Array.isArray(msg) || typeof msg.t !== 'string') return;

    if (!ws.room) {
      if (msg.t === 'create') {
        const code = newCode();
        const room = { code, v: msg.v, host: null, clients: new Map() };
        rooms.set(code, room);
        enter(ws, room, code, msg.name);
      } else if (msg.t === 'join') {
        const code = String(msg.code || '').toUpperCase();
        let room = rooms.get(code);
        // Reconnexion du dernier joueur : la salle a disparu, on la recrée avec le même code.
        if (!room && msg.rejoin && /^[A-Z]{4}$/.test(code)) {
          room = { code, v: msg.v, host: null, clients: new Map() };
          rooms.set(code, room);
        }
        if (!room) send(ws, { t: 'error', msg: 'Code inconnu' });
        else if (room.v !== msg.v) send(ws, { t: 'error', msg: 'Version différente : recharge la page (Ctrl+F5)' });
        else if (room.clients.size >= MAX_PLAYERS) send(ws, { t: 'error', msg: 'Partie pleine' });
        else enter(ws, room, code, msg.name);
      }
      return;
    }

    const room = ws.room;
    // L'hôte part au casino : il choisit un joueur resté en ville pour reprendre la simulation du monde.
    if (msg.t === 'handoff') {
      if (room.host !== ws.id || msg.id === ws.id || !room.clients.has(msg.id)) return;
      room.host = msg.id;
      return broadcast(room, { t: 'host', id: room.host });
    }

    // Tout le reste est relayé : à « to » (un id ou 'host'), sinon à tous les autres.
    msg.from = ws.id;
    const to = msg.to === 'host' ? room.host : msg.to;
    if (to) {
      const target = room.clients.get(to);
      if (target && target !== ws) send(target, msg);
    } else broadcast(room, msg, ws);
  });
});

// Déconnecte les clients qui ne répondent plus.
setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 30000);

server.listen(PORT, () => console.log(`Relais GTA sur le port ${PORT}`));
