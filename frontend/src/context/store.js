import { create } from "zustand";

// Generate or retrieve persistent device ID (anonymous identity)
const getOrCreateDeviceId = () => {
  let id = localStorage.getItem("vibetrace-device-id");
  if (!id) {
    id = "vt-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 9);
    localStorage.setItem("vibetrace-device-id", id);
  }
  return id;
};

export const useAppStore = create((set, get) => ({
  // ── Identity
  deviceId: getOrCreateDeviceId(),

  // ── Location
  userLocation: null,

  // ── Map
  mapBounds: { minLat: -1.35, maxLat: -1.2, minLng: 36.7, maxLng: 36.95 },
  heatmapData: [],
  clubs: [],
  lorePins: [],

  // ── Selected items
  selectedVenue: null,
  selectedLorePin: null,
  selectedCluster: null,   // tapped heatmap zone — opens TikTok swiper

  // ── UI state
  activeTab: "sherehe",          // "sherehe" | "lore"
  showRecordModal: false,
  loading: false,
  error: null,

  // ── Recording
  isRecording: false,
  recordingTime: 0,
  mediaStream: null,

  // ── Filters
  filters: {
    genre: null,
    area: null,
    energy: null,
    timeWindow: 3600,
  },

  // ── Actions: location
  setUserLocation: (location) => set({ userLocation: location }),

  // ── Actions: map
  setMapBounds: (mapBounds) => set({ mapBounds }),
  setHeatmapData: (heatmapData) => set({ heatmapData }),
  setClubs: (clubs) => set({ clubs }),
  setLorePins: (lorePins) => set({ lorePins }),

  // ── Actions: selection
  setSelectedVenue: (selectedVenue) => set({ selectedVenue }),
  setSelectedLorePin: (selectedLorePin) => set({ selectedLorePin }),
  setSelectedCluster: (selectedCluster) => set({ selectedCluster }),

  // ── Actions: UI
  setActiveTab: (activeTab) => set({ activeTab }),
  setShowRecordModal: (showRecordModal) => set({ showRecordModal }),
  setLoading: (loading) => set({ loading }),
  setError: (error) => set({ error }),

  // ── Actions: recording
  setIsRecording: (isRecording) => set({ isRecording }),
  setRecordingTime: (recordingTime) => set({ recordingTime }),
  setMediaStream: (mediaStream) => set({ mediaStream }),

  // ── Actions: filters
  setGenreFilter: (genre) =>
    set((s) => ({ filters: { ...s.filters, genre } })),
  setAreaFilter: (area) =>
    set((s) => ({ filters: { ...s.filters, area } })),
  setEnergyFilter: (energy) =>
    set((s) => ({ filters: { ...s.filters, energy } })),
  setTimeWindowFilter: (timeWindow) =>
    set((s) => ({ filters: { ...s.filters, timeWindow } })),
  resetFilters: () =>
    set({ filters: { genre: null, area: null, energy: null, timeWindow: 3600 } }),

  // ── Misc
  clearState: () =>
    set({ heatmapData: [], clubs: [], lorePins: [], selectedVenue: null, selectedLorePin: null, error: null }),
}));
