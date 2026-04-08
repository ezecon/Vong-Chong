const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { v4: uuidv4 } = require('uuid');
const helmet = require('helmet');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path');

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*', methods: ['GET', 'POST'] },
  pingTimeout: 60000,
  pingInterval: 25000,
});

// ── Middleware ────────────────────────────────────────────────────────────────
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

const limiter = rateLimit({ windowMs: 60 * 1000, max: 100 });
app.use(limiter);

// ── State ─────────────────────────────────────────────────────────────────────
const waitingQueue = [];          // sockets waiting for a partner
const rooms = new Map();          // roomId → { users: [socketId, socketId] }
const userRoom = new Map();       // socketId → roomId
const reports = [];               // stored reports
let totalConnections = 0;
let totalMessages = 0;

// ── Helpers ───────────────────────────────────────────────────────────────────
function getStats() {
  return {
    online: io.engine.clientsCount,
    total: totalConnections,
    messages: totalMessages,
    waiting: waitingQueue.length,
    activeRooms: rooms.size,
  };
}

function broadcastStats() {
  io.emit('stats', getStats());
}

function removeFromQueue(socketId) {
  const idx = waitingQueue.indexOf(socketId);
  if (idx !== -1) waitingQueue.splice(idx, 1);
}

function leaveRoom(socketId) {
  const roomId = userRoom.get(socketId);
  if (!roomId) return;
  const room = rooms.get(roomId);
  if (!room) return;

  // Notify partner
  const partner = room.users.find(id => id !== socketId);
  if (partner) {
    io.to(partner).emit('partner_left');
    userRoom.delete(partner);
  }

  rooms.delete(roomId);
  userRoom.delete(socketId);
}

function tryMatch(socket) {
  // Remove self from queue if somehow already in it
  removeFromQueue(socket.id);

  if (waitingQueue.length > 0) {
    const partnerId = waitingQueue.shift();
    const partnerSocket = io.sockets.sockets.get(partnerId);

    if (!partnerSocket || !partnerSocket.connected) {
      // Partner disconnected while waiting — try again
      tryMatch(socket);
      return;
    }

    // Create room
    const roomId = uuidv4();
    rooms.set(roomId, { users: [socket.id, partnerId], createdAt: Date.now() });
    userRoom.set(socket.id, roomId);
    userRoom.set(partnerId, roomId);

    socket.join(roomId);
    partnerSocket.join(roomId);

    socket.emit('matched', { roomId });
    partnerSocket.emit('matched', { roomId });

    broadcastStats();
  } else {
    // No one waiting — add to queue
    waitingQueue.push(socket.id);
    socket.emit('waiting');
    broadcastStats();
  }
}

// ── Routes ────────────────────────────────────────────────────────────────────
app.get('/api/stats', (req, res) => res.json(getStats()));

app.post('/api/report', (req, res) => {
  const { reason, roomId, reporterId } = req.body;
  if (!reason) return res.status(400).json({ error: 'Reason required' });
  reports.push({ reason, roomId, reporterId, ts: Date.now() });
  res.json({ ok: true });
});

// Serve all HTML pages
app.get('/', (req, res) => res.sendFile(path.join(__dirname, '../public/index.html')));
app.get('/chat', (req, res) => res.sendFile(path.join(__dirname, '../public/chat.html')));
app.get('/about', (req, res) => res.sendFile(path.join(__dirname, '../public/about.html')));
app.get('/terms', (req, res) => res.sendFile(path.join(__dirname, '../public/terms.html')));
app.get('/privacy', (req, res) => res.sendFile(path.join(__dirname, '../public/privacy.html')));

// ── Socket.io ─────────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  totalConnections++;
  broadcastStats();

  // ── Find chat ──────────────────────────────────────────────────────────────
  socket.on('find_chat', () => {
    // Already in a room → leave first
    if (userRoom.has(socket.id)) leaveRoom(socket.id);
    tryMatch(socket);
  });

  // ── Send message ───────────────────────────────────────────────────────────
  socket.on('message', (data) => {
    const roomId = userRoom.get(socket.id);
    if (!roomId) return;

    const text = typeof data.text === 'string' ? data.text.trim().slice(0, 2000) : '';
    if (!text) return;

    totalMessages++;

    // Send to partner only (not self — client echoes own messages)
    socket.to(roomId).emit('message', {
      text,
      ts: Date.now(),
    });

    broadcastStats();
  });

  // ── Typing indicator ───────────────────────────────────────────────────────
  socket.on('typing', (isTyping) => {
    const roomId = userRoom.get(socket.id);
    if (!roomId) return;
    socket.to(roomId).emit('typing', isTyping);
  });

  // ── Leave chat ─────────────────────────────────────────────────────────────
  socket.on('leave_chat', () => {
    leaveRoom(socket.id);
    removeFromQueue(socket.id);
    broadcastStats();
  });

  // ── Disconnect ─────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    leaveRoom(socket.id);
    removeFromQueue(socket.id);
    broadcastStats();
  });
});

// ── Start ─────────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`\n👻 JinnChat server running on http://localhost:${PORT}\n`);
});
