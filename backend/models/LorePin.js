import mongoose from 'mongoose';

const lorePinSchema = new mongoose.Schema(
  {
    deviceId: {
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
    title: {
      type: String,
      required: true,
    },
    narrative: {
      type: String,
      required: true,
    },
    narrativeRedacted: String, // Narrative with anonymized names
    category: {
      type: String,
      enum: ['street-battle', 'legendary-event', 'character-development', 'relationship-drama', 'cultural-landmark'],
      required: true,
    },
    venue: {
      name: String,
      id: mongoose.Schema.Types.ObjectId,
    },
    tags: [String],
    mediaUrls: [String],
    votes: {
      type: Number,
      default: 0,
    },
    isRedacted: {
      type: Boolean,
      default: false,
    },
    containsIdentifyingInfo: {
      type: Boolean,
      default: false,
    },
    flagged: {
      type: Boolean,
      default: false,
    },
    flagReason: String,
  },
  {
    timestamps: true,
  }
);

// Geospatial index
lorePinSchema.index({ latitude: '2dsphere', longitude: '2dsphere' });

const LorePin = mongoose.model('LorePin', lorePinSchema);

export default LorePin;
