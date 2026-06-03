/**
 * Get user's current location
 */
export const getCurrentLocation = () => {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation not supported'));
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        resolve({
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        reject(error);
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  });
};

/**
 * Watch user's location in real-time
 */
export const watchLocation = (callback, onError) => {
  if (!navigator.geolocation) {
    onError?.(new Error('Geolocation not supported'));
    return null;
  }

  const watchId = navigator.geolocation.watchPosition(
    (position) => {
      callback({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });
    },
    (error) => {
      onError?.(error);
    },
    {
      enableHighAccuracy: true,
      timeout: 5000,
      maximumAge: 0,
    }
  );

  return watchId;
};

/**
 * Stop watching location
 */
export const stopWatchingLocation = (watchId) => {
  if (watchId !== null) {
    navigator.geolocation.clearWatch(watchId);
  }
};

/**
 * Format time relative to now
 */
export const formatTimeAgo = (date) => {
  const seconds = Math.floor((new Date() - new Date(date)) / 1000);

  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;

  return new Date(date).toLocaleDateString();
};

/**
 * Format energy level with emoji
 */
export const formatEnergyLevel = (level) => {
  if (level <= 2) return '🥶 Chill';
  if (level <= 4) return '😌 Relaxed';
  if (level <= 6) return '🔥 Heating Up';
  if (level <= 8) return '🚀 Vibing';
  return '⚡ Crazy Energy';
};

/**
 * Get genre display name with icon
 */
export const getGenreInfo = (genre) => {
  const genreMap = {
    amapiano: { name: 'Amapiano', emoji: '🎹', color: '#FF2A85' },
    gengetone: { name: 'Gengetone', emoji: '🥁', color: '#00F2FE' },
    reggae: { name: 'Reggae', emoji: '🎸', color: '#8A2BE2' },
    riddim: { name: 'Riddim', emoji: '🎵', color: '#FF9F0A' },
    afrobeats: { name: 'Afrobeats', emoji: '🎤', color: '#FF2A85' },
    other: { name: 'Other', emoji: '🎶', color: '#00F2FE' },
  };

  return genreMap[genre] || genreMap.other;
};

/**
 * Get area name from coordinates
 */
export const getAreaName = (latitude, longitude) => {
  const areas = {
    cbd: { latRange: [-1.310, -1.260], lngRange: [36.795, 36.835], name: 'CBD' },
    westlands: { latRange: [-1.300, -1.240], lngRange: [36.780, 36.830], name: 'Westlands' },
    kilimani: { latRange: [-1.320, -1.270], lngRange: [36.750, 36.800], name: 'Kilimani' },
    roysambu: { latRange: [-1.250, -1.190], lngRange: [36.860, 36.920], name: 'Roysambu' },
  };

  for (const [key, bounds] of Object.entries(areas)) {
    if (
      latitude >= bounds.latRange[0] &&
      latitude <= bounds.latRange[1] &&
      longitude >= bounds.lngRange[0] &&
      longitude <= bounds.lngRange[1]
    ) {
      return bounds.name;
    }
  }

  return 'Nairobi';
};

/**
 * Start recording audio/video
 */
export const startMediaRecording = async () => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video: false,
      audio: true,
    });

    const mediaRecorder = new MediaRecorder(stream);
    const chunks = [];

    mediaRecorder.ondataavailable = (e) => {
      chunks.push(e.data);
    };

    return {
      mediaRecorder,
      stream,
      getBlob: () => new Blob(chunks, { type: 'audio/webm' }),
      stop: () => {
        mediaRecorder.stop();
        stream.getTracks().forEach(track => track.stop());
      },
    };
  } catch (error) {
    console.error('Media recording error:', error);
    throw error;
  }
};

/**
 * Debounce function for performance
 */
export const debounce = (func, wait) => {
  let timeout;
  return (...args) => {
    clearTimeout(timeout);
    timeout = setTimeout(() => func(...args), wait);
  };
};

/**
 * Throttle function
 */
export const throttle = (func, limit) => {
  let inThrottle;
  return (...args) => {
    if (!inThrottle) {
      func(...args);
      inThrottle = true;
      setTimeout(() => (inThrottle = false), limit);
    }
  };
};

/**
 * Calculate distance between two coordinates in km
 */
export const calculateDistance = (lat1, lon1, lat2, lon2) => {
  const R = 6371; // Earth's radius in km
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * 
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};
