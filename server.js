'use strict';

const http = require('node:http');
const crypto = require('node:crypto');
const path = require('node:path');
const express = require('express');
const cors = require('cors');
const { Server } = require('socket.io');

const PORT = Number(process.env.PORT) || 3000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';
const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: CLIENT_ORIGIN === '*' ? true : CLIENT_ORIGIN.split(',').map(s => s.trim()) }));
app.use(express.json({ limit: '16kb' }));
app.get('/health', (_req, res) => res.json({ ok: true, service: 'el-brawl-royale', uptime: Math.round(process.uptime()) }));
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: CLIENT_ORIGIN === '*' ? '*' : CLIENT_ORIGIN.split(',').map(s => s.trim()), methods: ['GET', 'POST'] },
  pingInterval: 25000,
  pingTimeout: 20000,
  maxHttpBufferSize: 1e5
});

const MODES = Object.freeze({
  classic: { capacity: 50, teams: false },
  ranked: { capacity: 50, teams: false },
  cs_ranked: { capacity: 10, teams: true },
  x1: { capacity: 2, teams: false },
  training: { capacity: 10, teams: false }
});
const rooms = new Map();
const waiting = new Map();
const socketRoom = new Map();
const lastAction = new Map();

function safeName(value) {
  const name = String(value || 'Jogador').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 18);
  return name || 'Jogador';
}
function publicRoom(room) {
  return { id: room.id, mode: room.mode, status: room.status, capacity: room.capacity,
    players: [...room.players.values()].map(p => ({ id: p.id, name: p.name, team: p.team, ready: p.ready })) };
}
function leaveRoom(socket) {
  const id = socketRoom.get(socket.id);
  if (!id) return;
  const room = rooms.get(id);
  socketRoom.delete(socket.id);
  socket.leave(id);
  if (!room) return;
  room.players.delete(socket.id);
  if (room.mode === 'x1' && room.status === 'ready' && room.players.size === 1) {
    room.status = 'finished';
    socket.to(id).emit('player:disconnected', { id: socket.id, reason: 'disconnect' });
  }
  io.to(id).emit('room:state', publicRoom(room));
  if (!room.players.size) rooms.delete(id);
}
function createRoom(mode) {
  const config = MODES[mode];
  const room = { id: crypto.randomUUID().slice(0, 8), mode, capacity: config.capacity,
    status: 'waiting', players: new Map(), createdAt: Date.now() };
  rooms.set(room.id, room);
  return room;
}
function addPlayer(socket, room, name) {
  if (room.players.size >= room.capacity) return false;
  const team = room.mode === 'cs_ranked' ? (room.players.size < 5 ? 'A' : 'B') : null;
  room.players.set(socket.id, { id: socket.id, name: safeName(name), team, ready: false, x: 0, y: 0, hp: 100 });
  socket.join(room.id);
  socketRoom.set(socket.id, room.id);
  return true;
}
function emitError(socket, code, message) { socket.emit('server:error', { code, message }); }

io.on('connection', socket => {
  socket.emit('server:hello', { version: '0.1.0', modes: MODES });
  socket.on('queue:join', ({ mode, name } = {}) => {
    if (!MODES[mode]) return emitError(socket, 'INVALID_MODE', 'Modo inválido.');
    // Pedido repetido do mesmo modo não deve retirar o jogador da sala atual.
    const currentId = socketRoom.get(socket.id);
    const currentRoom = currentId && rooms.get(currentId);
    if (currentRoom && currentRoom.mode === mode) {
      socket.emit('room:joined', publicRoom(currentRoom));
      return;
    }
    const now = Date.now();
    if (now - (lastAction.get(socket.id) || 0) < 700) return emitError(socket, 'RATE_LIMIT', 'Aguarde um instante.');
    lastAction.set(socket.id, now);
    leaveRoom(socket);
    const config = MODES[mode];
    let room = [...rooms.values()].find(r => r.mode === mode && r.status === 'waiting' && r.players.size < r.capacity);
    if (!room) room = createRoom(mode);
    if (!addPlayer(socket, room, name)) return emitError(socket, 'ROOM_FULL', 'Partida cheia.');
    waiting.set(socket.id, mode);
    if (room.players.size === room.capacity) room.status = 'ready';
    const snapshot = publicRoom(room);
    socket.emit('room:joined', snapshot);
    io.to(room.id).emit('room:state', snapshot);
    if (room.status === 'ready') io.to(room.id).emit('match:ready', snapshot);
  });
  socket.on('net:ping', (sentAt, ack) => {
    if (typeof ack === 'function') ack({ sentAt: Number(sentAt) || 0, serverAt: Date.now() });
  });
  socket.on('game:relay', message => {
    const id = socketRoom.get(socket.id), room = rooms.get(id);
    if (!room || room.mode !== 'x1' || room.status !== 'ready') return;
    if (!message || typeof message !== 'object' || Array.isArray(message)) return;
    let size;
    try { size = Buffer.byteLength(JSON.stringify(message), 'utf8'); } catch (_) { return; }
    if (size > 24000) return;
    // Estados de posição são descartáveis: não acumular pacotes antigos
    // quando a conexão oscilar. Projéteis continuam confiáveis.
    if (message.t === 's') socket.to(id).volatile.emit('game:relay', message);
    else socket.to(id).emit('game:relay', message);
  });
  socket.on('room:leave', () => { waiting.delete(socket.id); leaveRoom(socket); });
  socket.on('player:ready', value => {
    const id = socketRoom.get(socket.id), room = rooms.get(id), player = room && room.players.get(socket.id);
    if (!player || room.status !== 'waiting') return;
    player.ready = Boolean(value);
    io.to(id).emit('room:state', publicRoom(room));
  });
  socket.on('player:state', state => {
    const id = socketRoom.get(socket.id), room = rooms.get(id), player = room && room.players.get(socket.id);
    if (!player || !state || typeof state !== 'object') return;
    const x = Number(state.x), y = Number(state.y);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return;
    player.x = Math.max(0, Math.min(5000, x));
    player.y = Math.max(0, Math.min(5000, y));
    socket.to(id).volatile.emit('player:state', { id: socket.id, x: player.x, y: player.y, angle: Number.isFinite(+state.angle) ? +state.angle : 0 });
  });
  socket.on('disconnect', () => { waiting.delete(socket.id); leaveRoom(socket); lastAction.delete(socket.id); });
});

server.listen(PORT, '0.0.0.0', () => console.log(`EL BRAWL ROYALE server listening on ${PORT}`));
