/**
 * Venue Controller
 * Handles venue management, premium features, and B2B analytics
 */

import Venue from '../models/Venue.js';
import Analytics from '../models/Analytics.js';
import Vibe from '../models/Vibe.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { getNearbyVenues, calculateDistanceBetweenCoords } from '../utils/locationUtils.js';

/**
 * GET /api/v1/venues
 * Get all venues
 */
export const getAllVenues = asyncHandler(async (req, res) => {
  const { limit = 100, offset = 0, area } = req.query;

  const query = {};
  if (area) {
    query.area = area;
  }

  const venues = await Venue.find(query)
    .select('name latitude longitude area rating averageRating currentVibeCount')
    .limit(parseInt(limit))
    .skip(parseInt(offset))
    .lean();

  const total = await Venue.countDocuments(query);

  res.json({
    success: true,
    data: venues,
    pagination: {
      total,
      limit: parseInt(limit),
      offset: parseInt(offset),
    },
  });
});

/**
 * GET /api/v1/venues/:id
 * Get single venue with full details
 */
export const getVenueDetail = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const venue = await Venue.findById(id);

  if (!venue) {
    throw new AppError('Venue not found', 404);
  }

  // Get recent vibes for this venue
  const recentVibes = await Vibe.find({
    'venue.id': id,
    isBanned: false,
  })
    .select('genre energyLevel crowdDensity createdAt')
    .sort({ createdAt: -1 })
    .limit(10)
    .lean();

  // Get today's analytics
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const analytics = await Analytics.findOne({
    venueId: id,
    date: { $gte: today },
  });

  res.json({
    success: true,
    data: {
      ...venue.toObject(),
      recentVibes,
      analytics: analytics?.daily || null,
    },
  });
});

/**
 * GET /api/v1/venues/nearby
 * Get nearby venues from user location
 */
export const getNearbyVenuesForUser = asyncHandler(async (req, res) => {
  const { latitude, longitude, radiusKm = 5 } = req.query;

  if (!latitude || !longitude) {
    throw new AppError('Location coordinates required', 400);
  }

  const venues = await getNearbyVenues(
    parseFloat(latitude),
    parseFloat(longitude),
    parseFloat(radiusKm) * 1000
  );

  res.json({
    success: true,
    data: venues,
    count: venues.length,
  });
});

/**
 * GET /api/v1/venues/trending
 * Get trending venues by vibe activity
 */
export const getTrendingVenues = asyncHandler(async (req, res) => {
  const { limit = 20, timeWindow = 3600 } = req.query;

  const since = new Date(Date.now() - timeWindow * 1000);

  // Get venues with most recent vibes
  const trendingVenues = await Vibe.aggregate([
    {
      $match: {
        createdAt: { $gte: since },
        isBanned: false,
      },
    },
    {
      $group: {
        _id: '$venue.id',
        venueName: { $first: '$venue.name' },
        vibeCount: { $sum: 1 },
        avgEnergy: { $avg: '$energyLevel' },
        avgCrowdDensity: { $avg: '$crowdDensity' },
        genres: { $push: '$genre' },
      },
    },
    {
      $sort: { vibeCount: -1 },
    },
    {
      $limit: parseInt(limit),
    },
  ]);

  res.json({
    success: true,
    data: trendingVenues,
  });
});

/**
 * GET /api/v1/venues/:id/analytics
 * Get B2B analytics for venue (premium feature)
 */
export const getVenueAnalytics = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { days = 7 } = req.query;

  const venue = await Venue.findById(id);

  if (!venue) {
    throw new AppError('Venue not found', 404);
  }

  if (!venue.isPremium) {
    return res.status(403).json({
      success: false,
      message: 'Premium analytics requires Boosted Radar subscription',
    });
  }

  // Get analytics for specified days
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - parseInt(days));

  const analytics = await Analytics.find({
    venueId: id,
    date: { $gte: startDate },
  }).sort({ date: -1 });

  res.json({
    success: true,
    data: {
      venue: {
        id: venue._id,
        name: venue.name,
        category: venue.category,
      },
      analytics,
      timeframe: {
        start: startDate,
        end: new Date(),
        days: parseInt(days),
      },
    },
  });
});

/**
 * POST /api/v1/venues
 * Create new venue (admin only)
 */
export const createVenue = asyncHandler(async (req, res) => {
  const { name, latitude, longitude, address, area, category } = req.body;

  // Basic validation
  if (!name || !latitude || !longitude) {
    throw new AppError('Missing required fields', 400);
  }

  // Check for duplicates
  const exists = await Venue.findOne({
    name: new RegExp(`^${name}$`, 'i'),
  });

  if (exists) {
    throw new AppError('Venue already exists', 400);
  }

  const venue = new Venue({
    name,
    latitude,
    longitude,
    address,
    area,
    category,
  });

  await venue.save();

  res.status(201).json({
    success: true,
    message: 'Venue created successfully',
    data: venue,
  });
});

/**
 * PUT /api/v1/venues/:id/boost
 * Enable premium boost for venue
 */
export const activatePremiumBoost = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { durationDays = 30 } = req.body;

  const venue = await Venue.findByIdAndUpdate(
    id,
    {
      isPremium: true,
      premiumExpiresAt: new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000),
    },
    { new: true }
  );

  if (!venue) {
    throw new AppError('Venue not found', 404);
  }

  res.json({
    success: true,
    message: 'Premium boost activated',
    data: {
      venueId: venue._id,
      venueName: venue.name,
      isPremium: true,
      expiresAt: venue.premiumExpiresAt,
    },
  });
});

/**
 * GET /api/v1/venues/hot-spots
 * Get real-time hot spots aggregated by area
 */
export const getHotSpots = asyncHandler(async (req, res) => {
  const timeWindow = 3600; // Last hour
  const since = new Date(Date.now() - timeWindow * 1000);

  const hotSpots = await Vibe.aggregate([
    {
      $match: {
        createdAt: { $gte: since },
        isBanned: false,
      },
    },
    {
      $group: {
        _id: '$venue.name',
        latitude: { $first: '$latitude' },
        longitude: { $first: '$longitude' },
        vibeCount: { $sum: 1 },
        avgEnergy: { $avg: '$energyLevel' },
      },
    },
    {
      $sort: { vibeCount: -1 },
    },
  ]);

  res.json({
    success: true,
    data: hotSpots,
    timeWindow,
  });
});
