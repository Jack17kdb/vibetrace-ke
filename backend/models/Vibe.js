import mongoose from 'mongoose';

const vibeSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, index: true },

    // ── Location ─────────────────────────────────────────────────────────
    latitude:  { type: Number, required: true },
    longitude: { type: Number, required: true },
    area: {
      type: String,
      enum: ['cbd','westlands','kilimani','roysambu','parklands','lavington','karen','gigiri','thika-rd','other'],
      default: 'other',
      index: true,   // fast area-based filtering
    },
    venue: { name: String, id: mongoose.Schema.Types.ObjectId },

    // ── Media ─────────────────────────────────────────────────────────────
    mediaUrl:          { type: String, default: null },
    mediaPublicId:     { type: String, default: null },
    mediaType:         { type: String, enum: ['video','audio'], default: 'audio' },
    isBlurred:         { type: Boolean, default: false },
    isPubliclyViewable:{ type: Boolean, default: false },
    mediaDeleted:      { type: Boolean, default: false },

    // ── Audio analysis ────────────────────────────────────────────────────
    genre: {
      type: String,
      enum: ['amapiano','gengetone','reggae','riddim','afrobeats','other'],
      default: 'other',
      index: true,
    },
    tempo:            Number,
    energyLevel:      { type: Number, min: 0, max: 10, default: 5 },
    crowdDensity:     { type: Number, min: 0, max: 10 },
    audioFingerprint: String,
    voiceTranscript:  String,

    // ── Lifecycle ─────────────────────────────────────────────────────────
    isFading:  { type: Boolean, default: false },  // true at 3h — cleanup job sets this
    isBanned:  { type: Boolean, default: false },

    // TTL — MongoDB auto-deletes doc at 5h
    expiresAt: {
      type:    Date,
      default: () => new Date(Date.now() + 5 * 60 * 60 * 1000),
      index:   { expireAfterSeconds: 0 },
    },
  },
  { timestamps: true }
);

// Compound index for geo + time queries
vibeSchema.index({ latitude: 1, longitude: 1, createdAt: -1 });
vibeSchema.index({ area: 1, genre: 1, createdAt: -1 });

const Vibe = mongoose.model('Vibe', vibeSchema);
export default Vibe;
