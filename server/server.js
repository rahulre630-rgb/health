const express = require('express');
const cors = require('cors');
const path = require('path');

// Initialize database (runs schema + seed)
const db = require('./db');

const authRoutes = require('./routes/auth');
const hospitalRoutes = require('./routes/hospitals');
const bookingRoutes = require('./routes/bookings');

const app = express();
const PORT = 3000;

// ─── Middleware ──────────────────────────────────────────
app.use(cors());
app.use(express.json());

// Serve static frontend files from parent directory
app.use(express.static(path.join(__dirname, '..')));

// ─── API Routes ─────────────────────────────────────────
app.use('/api/auth', authRoutes);
app.use('/api/hospitals', hospitalRoutes);
app.use('/api/bookings', bookingRoutes);

// ─── Health Check ───────────────────────────────────────
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ─── SPA Fallback ───────────────────────────────────────
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// ─── Start Server ───────────────────────────────────────
app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════════════════╗
  ║   🏥 HOSPiTrack Server Running          ║
  ║   http://localhost:${PORT}                 ║
  ║   API: http://localhost:${PORT}/api        ║
  ╚══════════════════════════════════════════╝
  `);
});
