import React, { useState } from 'react';
import { useAppStore } from '../context/store';
import { useModalAnimation } from '../hooks';
import gsap from 'gsap';

export const Sidebar = () => {
  const {
    activeTab,
    setActiveTab,
    setShowRecordModal,
    selectedGenre,
    setGenreFilter,
    selectedArea,
    setAreaFilter,
    filters,
    setTimeWindowFilter,
    resetFilters,
  } = useAppStore();

  const [expandFilters, setExpandFilters] = useState(false);

  const genres = [
    { id: 'amapiano', name: 'Amapiano', emoji: '🎹' },
    { id: 'gengetone', name: 'Gengetone', emoji: '🥁' },
    { id: 'reggae', name: 'Reggae', emoji: '🎸' },
    { id: 'riddim', name: 'Riddim', emoji: '🎵' },
    { id: 'afrobeats', name: 'Afrobeats', emoji: '🎤' },
  ];

  const areas = [
    { id: 'cbd', name: 'CBD', emoji: '🏢' },
    { id: 'westlands', name: 'Westlands', emoji: '🌆' },
    { id: 'kilimani', name: 'Kilimani', emoji: '🏘️' },
    { id: 'roysambu', name: 'Roysambu', emoji: '🌳' },
  ];

  const timeWindows = [
    { id: 900, label: '15 min' },
    { id: 3600, label: '1 hour' },
    { id: 21600, label: '6 hours' },
    { id: 86400, label: '24 hours' },
  ];

  return (
    <div className="fixed left-0 top-0 h-screen w-80 glass-panel rounded-none border-r border-white/10 overflow-y-auto z-20 p-6 space-y-6">
      {/* Logo/Brand */}
      <div className="space-y-2">
        <h1 className="text-3xl font-black gradient-text">VibeTrace</h1>
        <p className="text-toxic-cyan text-sm font-semibold">Nairobi Nightlife Map</p>
      </div>

      {/* Tab Navigation */}
      <div className="flex gap-2 bg-black/30 p-1 rounded-lg">
        <button
          onClick={() => setActiveTab('sherehe')}
          className={`flex-1 px-4 py-2 rounded-md font-bold transition-all ${
            activeTab === 'sherehe'
              ? 'bg-neon-pink text-black'
              : 'text-toxic-cyan hover:bg-white/5'
          }`}
        >
          🎵 Sherehe
        </button>
        <button
          onClick={() => setActiveTab('lore')}
          className={`flex-1 px-4 py-2 rounded-md font-bold transition-all ${
            activeTab === 'lore'
              ? 'bg-neon-pink text-black'
              : 'text-toxic-cyan hover:bg-white/5'
          }`}
        >
          📖 Lore
        </button>
      </div>

      {/* Main Action Button */}
      <button
        onClick={() => setShowRecordModal(true)}
        className="btn-primary w-full py-3 font-bold text-lg"
      >
        🎤 Record Vibe
      </button>

      {/* Filters */}
      <div className="space-y-4">
        <button
          onClick={() => setExpandFilters(!expandFilters)}
          className="w-full flex items-center justify-between px-4 py-3 glass-panel-hover rounded-lg"
        >
          <span className="text-toxic-cyan font-bold">🎚️ Filters</span>
          <span className={`transition-transform ${expandFilters ? 'rotate-180' : ''}`}>
            ▼
          </span>
        </button>

        {expandFilters && (
          <div className="space-y-4 pl-2 border-l-2 border-nganya-violet/30">
            {/* Genre Filter */}
            <div className="space-y-2">
              <p className="text-white/70 text-sm font-semibold">Genre</p>
              <div className="space-y-2">
                {genres.map((genre) => (
                  <button
                    key={genre.id}
                    onClick={() =>
                      setGenreFilter(filters.genre === genre.id ? null : genre.id)
                    }
                    className={`w-full px-3 py-2 rounded-lg text-left transition-all ${
                      filters.genre === genre.id
                        ? 'bg-neon-pink text-black font-bold'
                        : 'glass-panel-hover text-white/70'
                    }`}
                  >
                    {genre.emoji} {genre.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Area Filter */}
            <div className="space-y-2">
              <p className="text-white/70 text-sm font-semibold">Area</p>
              <div className="grid grid-cols-2 gap-2">
                {areas.map((area) => (
                  <button
                    key={area.id}
                    onClick={() =>
                      setAreaFilter(filters.area === area.id ? null : area.id)
                    }
                    className={`px-3 py-2 rounded-lg text-center transition-all ${
                      filters.area === area.id
                        ? 'bg-toxic-cyan text-midnight font-bold'
                        : 'glass-panel-hover text-white/70'
                    }`}
                  >
                    {area.emoji} {area.name}
                  </button>
                ))}
              </div>
            </div>

            {/* Time Window */}
            <div className="space-y-2">
              <p className="text-white/70 text-sm font-semibold">Time Window</p>
              <div className="grid grid-cols-2 gap-2">
                {timeWindows.map((tw) => (
                  <button
                    key={tw.id}
                    onClick={() => setTimeWindowFilter(tw.id)}
                    className={`px-3 py-2 rounded-lg text-sm transition-all ${
                      filters.timeWindow === tw.id
                        ? 'bg-nganya-violet text-white font-bold'
                        : 'glass-panel-hover text-white/70'
                    }`}
                  >
                    {tw.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Reset Button */}
            <button
              onClick={resetFilters}
              className="w-full px-4 py-2 bg-warning-amber/20 text-warning-amber rounded-lg font-semibold hover:bg-warning-amber/30 transition-all"
            >
              🔄 Reset Filters
            </button>
          </div>
        )}
      </div>

      {/* Active Filters Display */}
      {(filters.genre || filters.area || filters.timeWindow !== 3600) && (
        <div className="glass-panel p-4 rounded-lg space-y-2">
          <p className="text-toxic-cyan text-xs font-semibold uppercase">Active Filters</p>
          <div className="flex flex-wrap gap-2">
            {filters.genre && (
              <span className="px-2 py-1 bg-neon-pink/30 text-neon-pink rounded-full text-xs">
                {genres.find((g) => g.id === filters.genre)?.name}
              </span>
            )}
            {filters.area && (
              <span className="px-2 py-1 bg-toxic-cyan/30 text-toxic-cyan rounded-full text-xs">
                {areas.find((a) => a.id === filters.area)?.name}
              </span>
            )}
          </div>
        </div>
      )}

      {/* Stats */}
      <div className="glass-panel p-4 rounded-lg space-y-3">
        <p className="text-toxic-cyan text-xs font-semibold uppercase">Quick Stats</p>
        <div className="space-y-2 text-sm">
          <div className="flex justify-between">
            <span className="text-white/60">Active Users</span>
            <span className="text-neon-pink font-bold">2,847</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Vibes Today</span>
            <span className="text-toxic-cyan font-bold">12,456</span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Trending Genre</span>
            <span className="text-nganya-violet font-bold">Amapiano</span>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="pt-6 border-t border-white/10 space-y-2 text-xs text-white/50">
        <p>© 2024 VibeTrace KE</p>
        <p>Zero-friction nightlife mapping</p>
        <div className="flex gap-4 pt-2">
          <a href="#" className="hover:text-toxic-cyan transition-colors">
            Privacy
          </a>
          <a href="#" className="hover:text-toxic-cyan transition-colors">
            Terms
          </a>
          <a href="#" className="hover:text-toxic-cyan transition-colors">
            Contact
          </a>
        </div>
      </div>
    </div>
  );
};
