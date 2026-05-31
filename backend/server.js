import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { createServer } from 'http';
import { Server as SocketServer } from 'socket.io';

import connectDB            from './config/database.js';
import { errorHandler }     from './middleware/errorHandler.js';
import { deviceIdMiddleware } from './middleware/deviceId.js';
import { startCleanupJob }  from './utils/cleanupJob.js';

import vibeRoutes     from './routes/vibeRoutes.js';
import lorePinRoutes  from './routes/lorePinRoutes.js';
import venueRoutes    from './routes/venueRoutes.js';
import clubRoutes     from './routes/clubRoutes.js';
import adminRoutes    from './routes/adminRoutes.js';

import path, { dirname } from 'path';
import { fileURLToPath } from 'url';

dotenv.config();

const app        = express();
const httpServer = createServer(app);
const API        = `/api/${process.env.API_VERSION || 'v1'}`;
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// ── Socket.IO ──────────────────────────────────────────────────────────────
const io = new SocketServer(httpServer, {
  cors: {
    origin:      (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim()),
    methods:     ['GET', 'POST'],
    credentials: true,
  },
  transports: ['websocket', 'polling'],
});
app.set('io', io);
io.on('connection', (socket) => {
  console.log('[WS] connected:', socket.id);
  socket.on('disconnect', () => console.log('[WS] disconnected:', socket.id));
});

// ── Database + jobs ────────────────────────────────────────────────────────
await connectDB();
startCleanupJob();   // deletes Cloudinary media + hard-purges vibes at 5h TTL

// ── Security headers ───────────────────────────────────────────────────────
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(self)');
  next();
});

// ── CORS ───────────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000').split(',').map(s => s.trim());
app.use(cors({
  origin:         (origin, cb) => (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error('Not allowed by CORS')),
  credentials:    true,
  methods:        ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Device-Id'],
}));

// ── Body parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ── Health ─────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({
  success: true, service: 'VibeTrace KE API',
  version: process.env.API_VERSION || 'v1',
  env:     process.env.NODE_ENV || 'development',
  uptime:  Math.round(process.uptime()) + 's',
  ts:      new Date().toISOString(),
}));

// ── Routes ─────────────────────────────────────────────────────────────────
// deviceIdMiddleware on ALL api routes
app.use(API, deviceIdMiddleware);

app.use(`${API}/vibes`,     vibeRoutes);
app.use(`${API}/lore-pins`, lorePinRoutes);
app.use(`${API}/venues`,    venueRoutes);
app.use(`${API}/clubs`,     clubRoutes);
app.use(`${API}/admin`,     adminRoutes);

// ── 404 + error handler ────────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}` }));
app.use(errorHandler);

if(process.env.NODE_ENV === 'production'){
  app.use(express.static(path.join(__dirname, "../frontend/dist")));

  app.get('*all', (req, res) => {
    res.sendFile(path.join(__dirname, "../frontend", "dist", "index.html"));
  })
}

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = process.env.PORT || 5000;
httpServer.listen(PORT, () => {
  console.log("Serving from:", path.join(__dirname, "../frontend/dist"));
  console.log(`\n  \x1b[36m▶ VibeTrace KE\x1b[0m  API ready`);
  console.log(`  \x1b[90mhttp://localhost:${PORT}${API}\x1b[0m`);
  console.log(`  \x1b[90mEnv: ${process.env.NODE_ENV || 'development'}\x1b[0m\n`);
});
