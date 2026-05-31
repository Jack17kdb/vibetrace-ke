import mongoose from 'mongoose';

// Active clubs are permanent admin-managed listings shown in the Clubs tab.
// They appear as a low-glow map pin; glow intensity scales with currentVibeCount.
const activeClubSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, index: true },
    description: { type: String, maxlength: 400 },
    address: String,
    area: {
      type: String,
      enum: ['cbd', 'westlands', 'kilimani', 'roysambu', 'parklands', 'other'],
      default: 'other',
    },
    latitude:  { type: Number, required: true },
    longitude: { type: Number, required: true },
    location: {
      type: { type: String, enum: ['Point'], default: 'Point' },
      coordinates: { type: [Number], default: [0, 0] }, // [lng, lat]
    },
    category: {
      type: String,
      enum: ['nightclub', 'bar', 'lounge', 'restaurant', 'event-space', 'rooftop'],
      default: 'nightclub',
    },
    genres: [String],
    phone: String,
    instagram: String,
    imageUrl: String,
    coverCharge: Number,           // KES
    openTime: String,              // e.g. '22:00'
    closeTime: String,             // e.g. '06:00'
    operatingDays: [String],       // ['friday','saturday']

    // Map glow — set by admin; scales UP with real vibes nearby
    adminGlowBase: { type: Number, default: 2, min: 1, max: 5 },

    // Real-time vibe counter (updated by vibeController on each post)
    currentVibeCount: { type: Number, default: 0 },
    totalVibesAllTime: { type: Number, default: 0 },

    isActive: { type: Boolean, default: true },
    addedBy: String, // admin username
  },
  { timestamps: true }
);

activeClubSchema.index({ location: '2dsphere' });

// Auto-sync location GeoJSON from lat/lng before save
activeClubSchema.pre('save', function (next) {
  this.location = { type: 'Point', coordinates: [this.longitude, this.latitude] };
  next();
});

const ActiveClub = mongoose.model('ActiveClub', activeClubSchema);
export default ActiveClub;
