/**
 * Lore Pin Controller
 * Handles permanent cultural and historical landmarks
 */

import LorePin from '../models/LorePin.js';
import Device from '../models/Device.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import { redactPersonalIdentifiers, validateContentCompliance } from '../utils/privacyUtils.js';
import { reverseGeocodeLocation } from '../utils/locationUtils.js';

/**
 * POST /api/v1/lore-pins
 * Create a new permanent lore pin
 */
export const createLorePin = asyncHandler(async (req, res) => {
  const { latitude, longitude, title, narrative, category, venue, mediaUrls } = req.body;
  const { deviceId } = req;

  // Validation
  if (!latitude || !longitude || !title || !narrative) {
    throw new AppError('Missing required fields', 400);
  }

  if (!['street-battle', 'legendary-event', 'character-development', 'relationship-drama', 'cultural-landmark'].includes(category)) {
    throw new AppError('Invalid category', 400);
  }

  // Content compliance check
  const compliance = validateContentCompliance(narrative);
  if (!compliance.isCompliant) {
    return res.status(400).json({
      success: false,
      message: 'Content violates platform policies',
      violations: compliance.violations,
    });
  }

  // Check for personal identifiers and redact
  const hasIdentifiers = /\b[A-Z][a-z]+ [A-Z][a-z]+\b/.test(narrative) || /(\+254|0)[1-9]\d{8}/.test(narrative);
  const redactedNarrative = redactPersonalIdentifiers(narrative);

  // Create lore pin
  const lorePin = new LorePin({
    deviceId,
    latitude,
    longitude,
    title,
    narrative,
    narrativeRedacted: redactedNarrative,
    category,
    venue,
    mediaUrls: mediaUrls || [],
    isRedacted: hasIdentifiers,
    containsIdentifyingInfo: hasIdentifiers,
  });

  // Handle shadow ban — return ghost success without saving or counting
  if (req.shadowBanned) {
    return res.status(201).json({
      success: true,
      message: 'Lore recorded successfully',
      data: {
        id: lorePin._id,
        title,
      },
      _shadow: true,
    });
  }

  await lorePin.save();

  // Update device stats only for real (non-shadow) saves
  await Device.findOneAndUpdate(
    { deviceId },
    {
      $inc: { lorePinCount: 1, totalUploads: 1 },
      lastActive: new Date(),
    }
  );

  res.status(201).json({
    success: true,
    message: 'Lore recorded successfully',
    data: {
      id: lorePin._id,
      title,
      category,
      location: { latitude, longitude },
      isRedacted: hasIdentifiers,
    },
  });
});

/**
 * GET /api/v1/lore-pins
 * Get all lore pins with optional filters
 */
export const getLorePins = asyncHandler(async (req, res) => {
  const { category, minLat, maxLat, minLng, maxLng, limit = 100, offset = 0 } = req.query;

  const query = { flagged: false };

  // Category filter
  if (category) {
    query.category = category;
  }

  // Geographic bounds — uses 2dsphere index via $geoWithin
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

  const lorePins = await LorePin.find(query)
    .select('title category latitude longitude votes createdAt mediaUrls')
    .sort({ votes: -1, createdAt: -1 })
    .limit(parseInt(limit))
    .skip(parseInt(offset))
    .lean();

  const total = await LorePin.countDocuments(query);

  res.json({
    success: true,
    data: lorePins,
    pagination: {
      total,
      limit: parseInt(limit),
      offset: parseInt(offset),
    },
  });
});

/**
 * GET /api/v1/lore-pins/:id
 * Get single lore pin with full details
 */
export const getLorePinDetail = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const lorePin = await LorePin.findById(id);

  if (!lorePin) {
    throw new AppError('Lore pin not found', 404);
  }

  res.json({
    success: true,
    data: {
      ...lorePin.toObject(),
      // Show redacted version if it was redacted
      narrative: lorePin.isRedacted ? lorePin.narrativeRedacted : lorePin.narrative,
    },
  });
});

/**
 * POST /api/v1/lore-pins/:id/vote
 * Upvote a lore pin
 */
export const voteLorePin = asyncHandler(async (req, res) => {
  const { id } = req.params;

  const lorePin = await LorePin.findByIdAndUpdate(
    id,
    { $inc: { votes: 1 } },
    { new: true }
  );

  if (!lorePin) {
    throw new AppError('Lore pin not found', 404);
  }

  res.json({
    success: true,
    message: 'Vote recorded',
    data: {
      id: lorePin._id,
      votes: lorePin.votes,
    },
  });
});

/**
 * POST /api/v1/lore-pins/:id/flag
 * Flag lore pin for review
 */
export const flagLorePin = asyncHandler(async (req, res) => {
  const { id } = req.params;
  const { reason } = req.body;

  if (!reason) {
    throw new AppError('Flag reason required', 400);
  }

  const lorePin = await LorePin.findByIdAndUpdate(
    id,
    {
      flagged: true,
      flagReason: reason,
    },
    { new: true }
  );

  if (!lorePin) {
    throw new AppError('Lore pin not found', 404);
  }

  res.json({
    success: true,
    message: 'Lore pin flagged for review',
    data: {
      id: lorePin._id,
      flagged: true,
    },
  });
});

/**
 * GET /api/v1/lore-pins/category/:category
 * Get lore pins by specific category
 */
export const getLorePinsByCategory = asyncHandler(async (req, res) => {
  const { category } = req.params;
  const { limit = 50, offset = 0 } = req.query;

  const validCategories = ['street-battle', 'legendary-event', 'character-development', 'relationship-drama', 'cultural-landmark'];

  if (!validCategories.includes(category)) {
    throw new AppError('Invalid category', 400);
  }

  const lorePins = await LorePin.find({ category, flagged: false })
    .select('title latitude longitude votes createdAt')
    .sort({ votes: -1 })
    .limit(parseInt(limit))
    .skip(parseInt(offset))
    .lean();

  res.json({
    success: true,
    data: lorePins,
    category,
  });
});
