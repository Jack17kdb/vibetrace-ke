import express from 'express';
import { createVibe, getHeatmap, getVenueVibes, getNearbyVibes, getTrendingAreas } from '../controllers/vibeController.js';

const router = express.Router();

router.post('/',              createVibe);
router.get('/heatmap',        getHeatmap);
router.get('/nearby',         getNearbyVibes);
router.get('/trending',       getTrendingAreas);
router.get('/venue/:venueId', getVenueVibes);

export default router;
