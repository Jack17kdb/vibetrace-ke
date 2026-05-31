import mongoose from 'mongoose';

const venueSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      index: true,
    },
    latitude: {
      type: Number,
      required: true,
    },
    longitude: {
      type: Number,
      required: true,
    },
    address: String,
    area: {
      type: String,
      enum: ['cbd', 'westlands', 'kilimani', 'roysambu', 'other'],
    },
    category: {
      type: String,
      enum: ['nightclub', 'bar', 'lounge', 'restaurant', 'event-space'],
    },
    description: String,
    imageUrl: String,
    phone: String,
    instagram: String,
    website: String,
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0,
    },
    reviewCount: {
      type: Number,
      default: 0,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    isPremium: {
      type: Boolean,
      default: false,
    },
    premiumExpiresAt: Date,
    currentVibeCount: {
      type: Number,
      default: 0,
    },
    totalVibesAllTime: {
      type: Number,
      default: 0,
    },
    genres: [String],
    operatingHours: {
      monday: { open: String, close: String },
      tuesday: { open: String, close: String },
      wednesday: { open: String, close: String },
      thursday: { open: String, close: String },
      friday: { open: String, close: String },
      saturday: { open: String, close: String },
      sunday: { open: String, close: String },
    },
  },
  {
    timestamps: true,
  }
);

// Geospatial index
venueSchema.index({ latitude: '2dsphere', longitude: '2dsphere' });

const Venue = mongoose.model('Venue', venueSchema);

export default Venue;
