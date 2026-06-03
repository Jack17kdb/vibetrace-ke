import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api/v1';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Device ID — persistent anonymous identity
const getDeviceId = () => {
  let id = localStorage.getItem('vibetrace-device-id');
  if (!id) {
    id = `vt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
    localStorage.setItem('vibetrace-device-id', id);
  }
  return id;
};

// Attach device ID to every request
apiClient.interceptors.request.use((config) => {
  config.headers['X-Device-Id'] = getDeviceId();
  return config;
});

// Full error logging — log status code, url, and server message
apiClient.interceptors.response.use(
  (res) => res.data,
  (err) => {
    const status  = err.response?.status;
    const url     = err.config?.url;
    const message = err.response?.data?.message || err.message;
    console.error(`[API] ${status || 'NET'} ${url} — ${message}`, err.response?.data || '');
    return Promise.reject(err.response?.data || { message, status });
  }
);

// ── Simple bbox cache (avoids refetching same viewport) ──────────────────
const _cache = new Map();
const _cacheGet = (key) => {
  const hit = _cache.get(key);
  if (!hit) return null;
  if (Date.now() - hit.ts > 25_000) { _cache.delete(key); return null; } // 25s TTL
  return hit.data;
};
const _cacheSet = (key, data) => _cache.set(key, { data, ts: Date.now() });

const boundsKey = (params) =>
  `${Number(params.minLat).toFixed(3)},${Number(params.maxLat).toFixed(3)},${Number(params.minLng).toFixed(3)},${Number(params.maxLng).toFixed(3)},${params.genre || ''},${params.area || ''}`;

// ── Vibe APIs ─────────────────────────────────────────────────────────────
export const vibeAPI = {
  createVibe:    (data)             => apiClient.post('/vibes', data),
  getVenueVibes: (venueId, params)  => apiClient.get(`/vibes/venue/${venueId}`, { params }),
  getVibesByVenue:(venueId, params) => apiClient.get(`/vibes/venue/${venueId}`, { params }),
  getTrending:   ()                 => apiClient.get('/vibes/trending'),

  getHeatmap: async (params) => {
    const key = 'heat:' + boundsKey(params);
    const hit = _cacheGet(key);
    if (hit) return hit;
    const res = await apiClient.get('/vibes/heatmap', { params });
    _cacheSet(key, res);
    return res;
  },

  getNearbyVibes: async (params) => {
    const key = `near:${Number(params.latitude).toFixed(3)},${Number(params.longitude).toFixed(3)},${params.radiusKm||2},${params.genre||''}`;
    const hit = _cacheGet(key);
    if (hit) return hit;
    const res = await apiClient.get('/vibes/nearby', { params });
    _cacheSet(key, res);
    return res;
  },
};

// ── Lore Pin APIs ─────────────────────────────────────────────────────────
export const lorePinAPI = {
  createLorePin:        (data)          => apiClient.post('/lore-pins', data),
  getLorePins:          (params)        => apiClient.get('/lore-pins', { params }),
  getLorePinDetail:     (id)            => apiClient.get(`/lore-pins/${id}`),
  voteLorePin:          (id)            => apiClient.post(`/lore-pins/${id}/vote`),
  flagLorePin:          (id, reason)    => apiClient.post(`/lore-pins/${id}/flag`, { reason }),
  getLorePinsByCategory:(category, p)   => apiClient.get(`/lore-pins/category/${category}`, { params: p }),

  // Fetch pins for map rendering — cached per bounding box
  getPinsByBounds: async (bounds) => {
    const key = `lore:${Number(bounds.minLat).toFixed(3)},${Number(bounds.maxLat).toFixed(3)},${Number(bounds.minLng).toFixed(3)},${Number(bounds.maxLng).toFixed(3)}`;
    const hit = _cacheGet(key);
    if (hit) return hit;
    const res = await apiClient.get('/lore-pins', { params: { ...bounds, limit: 80 } });
    _cacheSet(key, res);
    return res;
  },
};

// ── Venue APIs ────────────────────────────────────────────────────────────
export const venueAPI = {
  getAllVenues:    (params)  => apiClient.get('/venues', { params }),
  getVenueDetail: (id)      => apiClient.get(`/venues/${id}`),
  getNearbyVenues:(params)  => apiClient.get('/venues/nearby', { params }),
  getTrending:    (params)  => apiClient.get('/venues/trending', { params }),
};

// ── Club APIs (public) ────────────────────────────────────────────────────
export const clubAPI = {
  getClub:  (id)     => apiClient.get(`/clubs/${id}`),

  getClubs: async (params) => {
    // Clubs are cached per bounding box to stop flooding on map drag
    const key = 'clubs:' + boundsKey(params || {});
    const hit = _cacheGet(key);
    if (hit) return hit;
    const res = await apiClient.get('/clubs', { params });
    _cacheSet(key, res);
    return res;
  },
};

// ── Admin APIs (JWT-protected) ────────────────────────────────────────────
export const adminAPI = {
  login:      (creds)        => apiClient.post('/admin/login', creds),
  listClubs:  ()             => apiClient.get('/admin/clubs'),
  createClub: (data)         => apiClient.post('/admin/clubs', data),
  updateClub: (id, data)     => apiClient.patch(`/admin/clubs/${id}`, data),
  deleteClub: (id)           => apiClient.delete(`/admin/clubs/${id}`),
  listVibes:  (params)       => apiClient.get('/admin/vibes', { params }),
  purgeVibe:  (id)           => apiClient.delete(`/admin/vibes/${id}`),
  banDevice:  (deviceId, r)  => apiClient.post(`/admin/devices/${deviceId}/ban`, { reason: r }),
  deleteLore: (id)           => apiClient.delete(`/admin/lore/${id}`),
};

export const setAdminToken = (token) => {
  if (token) {
    apiClient.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    localStorage.setItem('vt-admin-token', token);
  } else {
    delete apiClient.defaults.headers.common['Authorization'];
    localStorage.removeItem('vt-admin-token');
  }
};
const savedToken = localStorage.getItem('vt-admin-token');
if (savedToken) setAdminToken(savedToken);

export default apiClient;
