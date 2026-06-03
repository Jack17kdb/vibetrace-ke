import mongoose from 'mongoose';

const analyticsSchema = new mongoose.Schema(
  {
    venueId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Venue',
      required: true,
    },
    date: {
      type: Date,
      required: true,
      index: true,
    },
    hourly: {
      hour: Number,
      vibeCount: Number,
      peakEnergy: Number,
      averageCrowdDensity: Number,
      dominantGenre: String,
    },
    daily: {
      totalVibes: Number,
      peakHour: Number,
      averageEnergy: Number,
      averageCrowdDensity: Number,
      estimatedAttendance: Number,
      topGenres: [
        {
          genre: String,
          count: Number,
        },
      ],
    },
    demographics: {
      estimatedAge: String,
      genderDiversity: String,
      sentimentScore: Number,
    },
    arrivalTrends: [
      {
        hour: Number,
        arrivals: Number,
      },
    ],
    peakArrivalTime: String,
    sentimentAnalysis: {
      positive: Number,
      neutral: Number,
      negative: Number,
    },
    competitorActivity: {
      nearbyVenueActivity: [
        {
          venueId: mongoose.Schema.Types.ObjectId,
          venueName: String,
          vibeCount: Number,
        },
      ],
    },
  },
  {
    timestamps: true,
  }
);

analyticsSchema.index({ venueId: 1, date: 1 });

const Analytics = mongoose.model('Analytics', analyticsSchema);

export default Analytics;
