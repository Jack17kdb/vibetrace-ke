import express from 'express';
import {
  getAllVenues,
  getVenueDetail,
  getNearbyVenuesForUser,
  getTrendingVenues,
  getVenueAnalytics,
  createVenue,
  activatePremiumBoost,
  getHotSpots,
} from '../controllers/venueController.js';

const router = express.Router();

// GET - Get trending venues
router.get('/trending', getTrendingVenues);

// GET - Get hot spots
router.get('/hot-spots', getHotSpots);

// GET - Get nearby venues
router.get('/nearby', getNearbyVenuesForUser);

// GET - Get all venues
router.get('/', getAllVenues);

// POST - Create venue (admin)
router.post('/', createVenue);

// GET - Get venue details
router.get('/:id', getVenueDetail);

// GET - Get venue analytics (premium)
router.get('/:id/analytics', getVenueAnalytics);

// PUT - Activate premium boost
router.put('/:id/boost', activatePremiumBoost);

export default router;
