import express from 'express';
import ActiveClub from '../models/ActiveClub.js';
import { asyncHandler } from '../middleware/errorHandler.js';
import { clubGlowIntensity } from '../utils/heatEngine.js';

const router = express.Router();

// GET /api/v1/clubs
router.get('/', asyncHandler(async (req, res) => {
  const { minLat, maxLat, minLng, maxLng } = req.query;

  const query = { isActive: true };
  if (minLat && maxLat && minLng && maxLng) {
    query.location = {
      $geoWithin: {
        $box: [
          [parseFloat(minLng), parseFloat(minLat)],  // [lng, lat] — GeoJSON order
          [parseFloat(maxLng), parseFloat(maxLat)],
        ],
      },
    };
  }

  const clubs = await ActiveClub.find(query)
    .select('name latitude longitude category genres adminGlowBase currentVibeCount description openTime closeTime coverCharge instagram area')
    .lean();

  const data = clubs.map(c => ({
    ...c,
    glowIntensity: clubGlowIntensity(c.adminGlowBase, c.currentVibeCount),
  }));

  res.json({ success: true, data });
}));

// GET /api/v1/clubs/:id
router.get('/:id', asyncHandler(async (req, res) => {
  const club = await ActiveClub.findById(req.params.id).lean();
  if (!club) return res.status(404).json({ success: false, message: 'Club not found' });
  res.json({ success: true, data: { ...club, glowIntensity: clubGlowIntensity(club.adminGlowBase, club.currentVibeCount) } });
}));

export default router;
