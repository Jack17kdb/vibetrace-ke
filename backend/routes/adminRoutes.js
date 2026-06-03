import express from 'express';
import {
  adminLogin, seedAdmin,
  listClubs, createClub, updateClub, deleteClub,
  listVibes, purgeVibe, banDevice, deleteLorePin,
} from '../controllers/adminController.js';
import { requireAdmin, requireSuperAdmin } from '../middleware/auth.js';

const router = express.Router();

// ── Auth (public) ──────────────────────────────────────────────────────────
router.post('/login', adminLogin);
router.post('/seed',  seedAdmin);       // dev only

// ── All routes below require a valid JWT ───────────────────────────────────
router.use(requireAdmin);

// Clubs
router.get('/clubs',         listClubs);
router.post('/clubs',        createClub);
router.patch('/clubs/:id',   updateClub);
router.delete('/clubs/:id',  requireSuperAdmin, deleteClub);

// Content moderation
router.get('/vibes',            listVibes);
router.delete('/vibes/:id',     purgeVibe);
router.post('/devices/:deviceId/ban', banDevice);
router.delete('/lore/:id',      deleteLorePin);

export default router;
