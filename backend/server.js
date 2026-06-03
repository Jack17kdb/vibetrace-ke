import express            from 'express';
import cors               from 'cors';
import dotenv             from 'dotenv';
import path               from 'path';
import { fileURLToPath }  from 'url';
import { existsSync }     from 'fs';
import { createServer }   from 'http';
import { Server as SocketServer } from 'socket.io';

import connectDB              from './config/database.js';
import { errorHandler }       from './middleware/errorHandler.js';
import { deviceIdMiddleware }  from './middleware/deviceId.js';
import { startCleanupJob }     from './utils/cleanupJob.js';

import vibeRoutes    from './routes/vibeRoutes.js';
import lorePinRoutes from './routes/lorePinRoutes.js';
import venueRoutes   from './routes/venueRoutes.js';
import clubRoutes    from './routes/clubRoutes.js';
import adminRoutes   from './routes/adminRoutes.js';

dotenv.config();

// ── Startup guards ─────────────────────────────────────────────────────────
if (!process.env.JWT_SECRET) {
  console.error('\n  [FATAL] JWT_SECRET env var is not set. Set it in .env before starting.\n');
  process.exit(1);
}
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_PATH = path.join(__dirname, '..', 'frontend', 'dist');
const API       = `/api/${process.env.API_VERSION || 'v1'}`;

// Serve static files if dist exists — works regardless of NODE_ENV value
const SERVE_STATIC = existsSync(path.join(DIST_PATH, 'index.html'));

const app        = express();
const httpServer = createServer(app);

// ── Socket.IO ──────────────────────────────────────────────────────────────
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
  .split(',').map(s => s.trim());

const io = new SocketServer(httpServer, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST'], credentials: true },
  transports: ['websocket', 'polling'],
});
app.set('io', io);
io.on('connection', s => console.log('[WS] connected:', s.id));

// ── DB + jobs ──────────────────────────────────────────────────────────────
await connectDB();
startCleanupJob();

// ── Security headers ───────────────────────────────────────────────────────
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'geolocation=(self)');
  next();
});

// ── CORS ───────────────────────────────────────────────────────────────────
app.use(cors({
  origin:         (origin, cb) =>
    (!origin || allowedOrigins.includes(origin)) ? cb(null, true) : cb(new Error('CORS blocked')),
  credentials:    true,
  methods:        ['GET','POST','PUT','PATCH','DELETE','OPTIONS'],
  allowedHeaders: ['Content-Type','Authorization','X-Device-Id'],
}));

// ── Body parsing ───────────────────────────────────────────────────────────
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ limit: '50mb', extended: true }));

// ── Health ─────────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({
  success:    true,
  service:    'VibeTrace KE API',
  version:    process.env.API_VERSION || 'v1',
  env:        process.env.NODE_ENV || 'development',
  serveStatic:SERVE_STATIC,
  distPath:   DIST_PATH,
  uptime:     Math.round(process.uptime()) + 's',
}));

// ── API routes ─────────────────────────────────────────────────────────────
app.use(API, deviceIdMiddleware);
app.use(`${API}/vibes`,     vibeRoutes);
app.use(`${API}/lore-pins`, lorePinRoutes);
app.use(`${API}/venues`,    venueRoutes);
app.use(`${API}/clubs`,     clubRoutes);
app.use(`${API}/admin`,     adminRoutes);

// ── Static files + SPA fallback ───────────────────────────────────────────
// Runs whenever dist/index.html exists — no NODE_ENV check needed
if (SERVE_STATIC) {
  // Serve hashed assets with long cache, index.html with no-cache
  app.use(express.static(DIST_PATH, {
    maxAge:       '7d',
    etag:         true,
    setHeaders:   (res, filePath) => {
      if (filePath.endsWith('index.html')) {
        res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
      }
    },
  }));

  // SPA fallback: all non-API routes → index.html (React handles routing)
  app.get('*', (req, res) => {
    if (req.originalUrl.startsWith('/api/')) {
      return res.status(404).json({ success: false, message: `API route not found: ${req.originalUrl}` });
    }
    res.sendFile(path.join(DIST_PATH, 'index.html'));
  });
} else {
  // Dev: return 404 JSON for unknown routes
  app.use((req, res) => res.status(404).json({
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
    hint:    'Run "cd frontend && npm run build" to enable static serving',
  }));
}

// ── Global error handler ───────────────────────────────────────────────────
app.use(errorHandler);

// ── Start ──────────────────────────────────────────────────────────────────
const PORT = Number(process.env.PORT) || 5000;
httpServer.listen(PORT, () => {
  console.log(`\n  \x1b[36m▶ VibeTrace KE\x1b[0m  ready on :${PORT}`);
  console.log(`  \x1b[90mAPI   → http://localhost:${PORT}${API}\x1b[0m`);
  console.log(`  \x1b[90mMode  → ${SERVE_STATIC ? 'FULL-STACK (serving frontend)' : 'API-ONLY (no dist)'}\x1b[0m`);
  if (SERVE_STATIC) {
    console.log(`  \x1b[90mDist  → ${DIST_PATH}\x1b[0m`);
  }
  console.log('');
});
