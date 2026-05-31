/**
 * Location and Venue Utilities
 * Handles geospatial operations, venue extraction, and reverse geocoding
 */

import Venue from '../models/Venue.js';

export const extractVenueFromTranscript = (transcript) => {
  /**
   * Extract venue names from speech transcript using keyword matching
   * Looks for known Nairobi venue patterns
   */
  if (!transcript) return null;

  const nairobiVenues = [
    'alchemist', 'cavalli', 'club 1824', 'tribeca', 'gipsy', 'carnivore',
    'havana', 'extravaganza', 'artcaffe', 'hamo', 'kempinski', 'radisson',
    'parkside', 'westlands', 'cbd', 'karen', 'kilimani', 'nyari'
  ];

  const lowerTranscript = transcript.toLowerCase();
  
  for (const venue of nairobiVenues) {
    if (lowerTranscript.includes(venue)) {
      return {
        name: venue.charAt(0).toUpperCase() + venue.slice(1),
        confidence: 0.9,
        source: 'transcript',
      };
    }
  }

  return null;
};

export const reverseGeocodeLocation = async (latitude, longitude) => {
  /**
   * Reverse geocode GPS coordinates to find nearest venue/location
   * In production, use Google Maps API or similar
   */
  try {
    // Find nearest venue within 15 meters
    const nearbyVenue = await Venue.findOne({
      latitude: {
        $gte: latitude - 0.00015, // Roughly 15 meters
        $lte: latitude + 0.00015,
      },
      longitude: {
        $gte: longitude - 0.00015,
        $lte: longitude + 0.00015,
      },
    });

    if (nearbyVenue) {
      return {
        type: 'venue',
        name: nearbyVenue.name,
        id: nearbyVenue._id,
        area: nearbyVenue.area,
      };
    }

    // Fallback to area detection
    const area = detectAreaFromCoordinates(latitude, longitude);
    
    return {
      type: 'area',
      area: area,
      latitude,
      longitude,
    };
  } catch (error) {
    console.error('Reverse geocoding error:', error);
    return null;
  }
};

export const detectAreaFromCoordinates = (latitude, longitude) => {
  /**
   * Detect Nairobi area from GPS coordinates
   * Nairobi areas with approximate bounds
   */
  
  // CBD: -1.286, 36.817
  // Westlands: -1.266, 36.805
  // Kilimani: -1.290, 36.770
  // Roysambu: -1.229, 36.885

  const areas = {
    cbd: { latRange: [-1.310, -1.260], lngRange: [36.795, 36.835] },
    westlands: { latRange: [-1.300, -1.240], lngRange: [36.780, 36.830] },
    kilimani: { latRange: [-1.320, -1.270], lngRange: [36.750, 36.800] },
    roysambu: { latRange: [-1.250, -1.190], lngRange: [36.860, 36.920] },
  };

  for (const [area, bounds] of Object.entries(areas)) {
    if (
      latitude >= bounds.latRange[0] &&
      latitude <= bounds.latRange[1] &&
      longitude >= bounds.lngRange[0] &&
      longitude <= bounds.lngRange[1]
    ) {
      return area;
    }
  }

  return 'other';
};

export const calculateDistanceBetweenCoords = (lat1, lon1, lat2, lon2) => {
  /**
   * Calculate distance between two coordinates using Haversine formula
   * Returns distance in meters
   */
  const R = 6371000; // Earth's radius in meters
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const Δφ = ((lat2 - lat1) * Math.PI) / 180;
  const Δλ = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
    Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
};

export const getNearbyVenues = async (latitude, longitude, radiusMeters = 1000) => {
  /**
   * Get all venues within specified radius
   */
  try {
    const venues = await Venue.find({
      latitude: {
        $gte: latitude - (radiusMeters / 111320),
        $lte: latitude + (radiusMeters / 111320),
      },
      longitude: {
        $gte: longitude - (radiusMeters / (111320 * Math.cos(latitude * (Math.PI / 180)))),
        $lte: longitude + (radiusMeters / (111320 * Math.cos(latitude * (Math.PI / 180)))),
      },
    });

    return venues.sort((a, b) => {
      const distA = calculateDistanceBetweenCoords(latitude, longitude, a.latitude, a.longitude);
      const distB = calculateDistanceBetweenCoords(latitude, longitude, b.latitude, b.longitude);
      return distA - distB;
    });
  } catch (error) {
    console.error('Error fetching nearby venues:', error);
    return [];
  }
};
