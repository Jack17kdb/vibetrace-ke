/**
 * Admin Controller
 * Auth login, club management, content moderation
 */
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import Admin from '../models/Admin.js';
import ActiveClub from '../models/ActiveClub.js';
import Vibe from '../models/Vibe.js';
import Device from '../models/Device.js';
import LorePin from '../models/LorePin.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';

const JWT_SECRET  = process.env.JWT_SECRET  || 'change_me';
const JWT_EXPIRES = process.env.JWT_EXPIRES_IN || '8h';
const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 15;

// ── Helpers ────────────────────────────────────────────────────────────────

const signToken = (adminId, role) =>
  jwt.sign({ id: adminId, role }, JWT_SECRET, { expiresIn: JWT_EXPIRES });

// ── Auth ──────────────────────────────────────────────────────────────────

/**
 * POST /api/v1/admin/login
 */
export const adminLogin = asyncHandler(async (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) throw new AppError('Username and password required', 400);

  const admin = await Admin.findOne({ username: username.toLowerCase().trim() });
  if (!admin) throw new AppError('Invalid credentials', 401);

  // Lock check
  if (admin.lockedUntil && admin.lockedUntil > new Date()) {
    const mins = Math.ceil((admin.lockedUntil - Date.now()) / 60000);
    throw new AppError(`Account locked. Try again in ${mins} minute(s).`, 429);
  }

  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    admin.loginAttempts += 1;
    if (admin.loginAttempts >= MAX_ATTEMPTS) {
      admin.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60 * 1000);
      admin.loginAttempts = 0;
    }
    await admin.save();
    throw new AppError('Invalid credentials', 401);
  }

  // Successful login
  admin.loginAttempts = 0;
  admin.lockedUntil   = undefined;
  admin.lastLogin     = new Date();
  await admin.save();

  const token = signToken(admin._id, admin.role);

  res.json({
    success: true,
    token,
    admin: { id: admin._id, username: admin.username, role: admin.role },
  });
});

/**
 * POST /api/v1/admin/seed
 * One-time seed for first admin — disabled in production after first use
 */
export const seedAdmin = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV === 'production') {
    throw new AppError('Seed disabled in production', 403);
  }
  const existing = await Admin.countDocuments();
  if (existing > 0) throw new AppError('Admin already seeded', 409);

  const { username, password } = req.body;
  if (!username || !password || password.length < 8)
    throw new AppError('Username and password (min 8 chars) required', 400);

  const passwordHash = await bcrypt.hash(password, 12);
  const admin = await Admin.create({ username, passwordHash, role: 'superadmin' });

  res.status(201).json({ success: true, message: 'Admin created', username: admin.username });
});

// ── Club Management ───────────────────────────────────────────────────────

/**
 * GET /api/v1/admin/clubs
 */
export const listClubs = asyncHandler(async (req, res) => {
  const clubs = await ActiveClub.find().sort({ createdAt: -1 }).lean();
  res.json({ success: true, data: clubs });
});

/**
 * POST /api/v1/admin/clubs
 */
export const createClub = asyncHandler(async (req, res) => {
  const {
    name, description, address, area, latitude, longitude,
    category, genres, phone, instagram, imageUrl,
    coverCharge, openTime, closeTime, operatingDays, adminGlowBase,
  } = req.body;

  if (!name || !latitude || !longitude) throw new AppError('name, latitude, longitude required', 400);

  const club = await ActiveClub.create({
    name, description, address, area,
    latitude: parseFloat(latitude),
    longitude: parseFloat(longitude),
    category, genres, phone, instagram, imageUrl,
    coverCharge, openTime, closeTime, operatingDays,
    adminGlowBase: adminGlowBase ?? 2,
    addedBy: req.admin?.username || 'admin',
  });

  // Broadcast to all connected clients
  req.app.get('io')?.emit('club:new', { club });

  res.status(201).json({ success: true, data: club });
});

/**
 * PATCH /api/v1/admin/clubs/:id
 */
export const updateClub = asyncHandler(async (req, res) => {
  const club = await ActiveClub.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!club) throw new AppError('Club not found', 404);
  req.app.get('io')?.emit('club:updated', { club });
  res.json({ success: true, data: club });
});

/**
 * DELETE /api/v1/admin/clubs/:id
 */
export const deleteClub = asyncHandler(async (req, res) => {
  await ActiveClub.findByIdAndDelete(req.params.id);
  req.app.get('io')?.emit('club:deleted', { id: req.params.id });
  res.json({ success: true, message: 'Club removed' });
});

// ── Content Moderation ────────────────────────────────────────────────────

/**
 * GET /api/v1/admin/vibes  — list recent vibes for review
 */
export const listVibes = asyncHandler(async (req, res) => {
  const { limit = 50, offset = 0, flagged } = req.query;
  const query = flagged ? { isBanned: true } : {};
  // Never expose raw media URLs in the admin panel
  const vibes = await Vibe.find(query)
    .select("deviceId latitude longitude genre energyLevel mediaType isPubliclyViewable isBlurred isBanned createdAt")
    .sort({ createdAt: -1 }).limit(+limit).skip(+offset).lean();
  const total = await Vibe.countDocuments(query);
  res.json({ success: true, data: vibes, total });
});

/**
 * DELETE /api/v1/admin/vibes/:id  — hard delete + socket broadcast
 */
export const purgeVibe = asyncHandler(async (req, res) => {
  const vibe = await Vibe.findById(req.params.id).select('mediaType');
  if (vibe) {
    // Delete Cloudinary asset if one exists
    if (vibe.mediaUrl && vibe.mediaPublicId) {
      const { deleteMediaAsset } = await import('../utils/mediaProcessor.js');
      await deleteMediaAsset(vibe.mediaPublicId, vibe.mediaType);
    }
    await vibe.deleteOne();
  }
  req.app.get('io')?.emit('vibe:purged', { id: req.params.id });
  res.json({ success: true, message: 'Vibe purged' });
});

/**
 * POST /api/v1/admin/devices/:deviceId/ban
 */
export const banDevice = asyncHandler(async (req, res) => {
  const { deviceId } = req.params;
  const { reason } = req.body;
  await Device.findOneAndUpdate(
    { deviceId },
    { isBanned: true, banReason: reason || 'admin_action', bannedAt: new Date() },
    { upsert: true, new: true }
  );
  res.json({ success: true, message: `Device ${deviceId} banned` });
});

/**
 * DELETE /api/v1/admin/lore/:id
 */
export const deleteLorePin = asyncHandler(async (req, res) => {
  await LorePin.findByIdAndDelete(req.params.id);
  req.app.get('io')?.emit('lore:purged', { id: req.params.id });
  res.json({ success: true, message: 'Lore pin deleted' });
});
