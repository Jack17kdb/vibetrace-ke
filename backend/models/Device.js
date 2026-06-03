import mongoose from 'mongoose';

const deviceSchema = new mongoose.Schema(
  {
    deviceId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    lastActive: {
      type: Date,
      default: Date.now,
    },
    isBanned: {
      type: Boolean,
      default: false,
    },
    banReason: String,
    bannedAt: Date,
    vibeCount: {
      type: Number,
      default: 0,
    },
    lorePinCount: {
      type: Number,
      default: 0,
    },
    totalUploads: {
      type: Number,
      default: 0,
    },
    flaggedContent: [
      {
        contentId: mongoose.Schema.Types.ObjectId,
        contentType: String, // 'vibe' or 'lore'
        reason: String,
        flaggedAt: Date,
      },
    ],
    abuseReports: [
      {
        reportedAt: Date,
        reason: String,
        resolved: Boolean,
      },
    ],
    shadowBanEnabled: {
      type: Boolean,
      default: false,
    },
    userPreferences: {
      preferredGenres: [String],
      preferredAreas: [String],
      filterExplicitContent: {
        type: Boolean,
        default: true,
      },
    },
    appVersion: String,
    lastIPAddress: String,
  },
  {
    timestamps: true,
  }
);

const Device = mongoose.model('Device', deviceSchema);

export default Device;
