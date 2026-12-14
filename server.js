const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);
const PORT = process.env.PORT || 3000;

// Latest location is kept in memory so a customer who joins later
// can receive the most recent rider position.
const latestLocations = new Map();

app.use(express.static(__dirname));
app.get('/health', (_req, res) => res.json({ ok: true }));

function validCode(code) {
  return typeof code === 'string' && /^[A-F0-9]{12}$/.test(code);
}

io.on('connection', socket => {
  socket.on('join-delivery', code => {
    if (!validCode(code)) return;
    socket.join(`delivery:${code}`);
    socket.emit('joined-delivery', { code });
    const latest = latestLocations.get(code);
    if (latest) socket.emit('rider-location', latest);
  });

  socket.on('location-update', data => {
    if (!data || !validCode(data.code)) return;
    const lat = Number(data.lat);
    const lng = Number(data.lng);
    const accuracy = Number(data.accuracy) || null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) ||
        lat < -90 || lat > 90 || lng < -180 || lng > 180) return;

    const location = { lat, lng, accuracy, updatedAt: Date.now() };
    latestLocations.set(data.code, location);
    io.to(`delivery:${data.code}`).emit('rider-location', location);
  });

  socket.on('stop-sharing', code => {
    if (!validCode(code)) return;
    latestLocations.delete(code);
    io.to(`delivery:${code}`).emit('tracking-stopped');
  });
});

server.listen(PORT, () => {
  console.log(`SwiftTrack running at http://localhost:${PORT}`);
});
