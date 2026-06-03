import mongoose from 'mongoose';

const lorePinSchema = new mongoose.Schema(
  {
    deviceId: { type: String, required: true, index: true },

    // ── Coordinates (flat — used by frontend directly) ──────────────────
    latitude:  { type: Number, required: true },
    longitude: { type: Number, required: true },

    // ── GeoJSON Point (kept in sync via pre-save hook) ──────────────────
    // Required for 2dsphere geospatial queries
    location: {
      type: {
        type:        String,
        enum:        ['Point'],
        default:     'Point',
      },
      coordinates: {
        type:    [Number],   // [longitude, latitude]  ← GeoJSON order
        default: [0, 0],
      },
    },

    title:             { type: String, required: true },
    narrative:         { type: String, required: true },
    narrativeRedacted: String,

    category: {
      type: String,
      enum: ['street-battle','legendary-event','character-development','relationship-drama','cultural-landmark'],
      required: true,
    },

    venue:    { name: String, id: mongoose.Schema.Types.ObjectId },
    tags:     [String],
    mediaUrls:[String],

    votes:                  { type: Number, default: 0 },
    isRedacted:             { type: Boolean, default: false },
    containsIdentifyingInfo:{ type: Boolean, default: false },
    flagged:                { type: Boolean, default: false },
    flagReason:             String,
  },
  { timestamps: true }
);

// Auto-sync location GeoJSON from flat lat/lng on every save
lorePinSchema.pre('save', function (next) {
  this.location = {
    type:        'Point',
    coordinates: [this.longitude, this.latitude],  // GeoJSON = [lng, lat]
  };
  next();
});

// Also sync on findOneAndUpdate / updateMany
lorePinSchema.pre(['findOneAndUpdate','updateOne','updateMany'], function (next) {
  const upd = this.getUpdate();
  const lat  = upd?.latitude  ?? upd?.$set?.latitude;
  const lng  = upd?.longitude ?? upd?.$set?.longitude;
  if (lat !== undefined && lng !== undefined) {
    this.set({ location: { type: 'Point', coordinates: [lng, lat] } });
  }
  next();
});

// 2dsphere index on the GeoJSON field only
lorePinSchema.index({ location: '2dsphere' });
lorePinSchema.index({ category: 1, createdAt: -1 });

const LorePin = mongoose.model('LorePin', lorePinSchema);
export default LorePin;
