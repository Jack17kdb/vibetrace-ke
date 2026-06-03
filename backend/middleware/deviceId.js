/**
 * Device ID Middleware
 * Handles Ghost Identity system - anonymous device tracking
 */

import Device from '../models/Device.js';
import { AppError } from './errorHandler.js';

export const deviceIdMiddleware = async (req, res, next) => {
  try {
    // Get device ID from header
    const deviceId = req.headers['x-device-id'] || req.query.deviceId;

    if (!deviceId) {
      return next(new AppError('Device ID is required', 400));
    }

    // Check if device is banned
    const device = await Device.findOne({ deviceId });

    if (device && device.isBanned) {
      // Allow shadow ban - don't reveal to user
      req.shadowBanned = true;
      req.deviceId = deviceId;
      return next();
    }

    // Atomic upsert — safe against race conditions (fixes E11000 duplicate key error)
    await Device.findOneAndUpdate(
      { deviceId },
      {
        $setOnInsert: {
          deviceId,
          userPreferences: { filterExplicitContent: true },
        },
        $set: { lastActive: new Date() },
      },
      { upsert: true, new: true }
    );

    req.deviceId = deviceId;
    req.shadowBanned = device?.shadowBanEnabled || false;
    next();
  } catch (error) {
    next(error);
  }
};

export const validateDeviceNotBanned = async (req, res, next) => {
  try {
    const device = await Device.findOne({ deviceId: req.deviceId });

    if (device && device.isBanned) {
      return next(new AppError('Device has been banned', 403));
    }

    next();
  } catch (error) {
    next(error);
  }
};
