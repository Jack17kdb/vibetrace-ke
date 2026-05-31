/**
 * VibeList — "Near Me" bottom sheet
 * Map = discovery, List = decision, Feed = validation
 * Shows nearby active vibes sorted by heat — tapping opens VibeSwiper
 */
import React, { useState, useEffect, useCallback } from 'react';
import { useAppStore } from '../context/store';
import { vibeAPI } from '../utils/api';
import { getGenreInfo, formatTimeAgo } from '../utils/helpers';

const AREA_LABELS = {
  westlands:'Westlands', cbd:'CBD', kilimani:'Kilimani',
  roysambu:'Roysambu', parklands:'Parklands', lavington:'Lavington',
  karen:'Karen', gigiri:'Gigiri', 'thika-rd':'Thika Rd', other:'Nearby',
};

export const VibeList = () => {
  const { activeTab, setActiveTab, userLocation, filters, setSelectedCluster } = useAppStore();
  const [vibes, setVibes]     = useState([]);
  const [trending, setTrending] = useState([]);
  const [loading, setLoading] = useState(false);

  const isOpen = activeTab === 'list';

  const load = useCallback(async () => {
    if (!userLocation) return;
    setLoading(true);
    try {
      const [nearRes, trendRes] = await Promise.all([
        vibeAPI.getNearbyVibes({
          latitude:  userLocation.latitude,
          longitude: userLocation.longitude,
          radiusKm:  5,
          limit:     30,
          ...(filters.genre ? { genre: filters.genre } : {}),
        }),
        vibeAPI.getTrending(),
      ]);
      setVibes(nearRes?.data || []);
      setTrending(trendRes?.data || []);
    } catch { setVibes([]); }
    finally { setLoading(false); }
  }, [userLocation, filters.genre]);

  useEffect(() => { if (isOpen) load(); }, [isOpen, load]);

  const openSwiper = (vibe) => {
    setSelectedCluster({
      lat:      vibe.latitude,
      lng:      vibe.longitude,
      genre:    vibe.genre,
      vibeCount:1,
      energy:   vibe.energyLevel,
    });
    setActiveTab('sherehe');
  };

  return (
    <div className={'sheet ' + (isOpen ? 'open' : '')} style={{ maxHeight: '80vh', overflowY: 'auto' }}>
      <div className="sheet-handle" />

      <div className="px-5 pb-2 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold gradient-text">Near Me</h2>
        <button onClick={() => setActiveTab('sherehe')} className="text-white/30 text-xl leading-none">✕</button>
      </div>

      {/* Trending area quick-jump cards */}
      {trending.length > 0 && (
        <div className="px-5 mb-3">
          <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">🔥 Trending Areas</p>
          <div className="flex gap-2 overflow-x-auto filter-scroll pb-1">
            {trending.map(t => (
              <button key={t.area}
                className="flex-shrink-0 flex flex-col items-start gap-1 px-3 py-2 rounded-2xl"
                style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.09)', minWidth: 100 }}
                onClick={() => {
                  setActiveTab('sherehe');
                  // Centre map on the area by emitting a store event
                }}>
                <span className="font-display font-bold text-white text-sm">{AREA_LABELS[t.area] || t.area}</span>
                <span className="text-[10px] font-semibold" style={{ color: t.trendScore > 60 ? 'var(--pink)' : 'var(--cyan)' }}>
                  {t.vibeCount} vibes · {t.trendScore}%
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="px-5 pb-28 flex flex-col gap-3">
        {loading && [...Array(4)].map((_, i) => (
          <div key={i} className="lore-card h-16 animate-pulse" style={{ background: 'rgba(255,255,255,0.04)' }} />
        ))}

        {!loading && vibes.length === 0 && (
          <div className="text-center py-10 text-white/30 text-sm">
            No vibes nearby right now — be the first to post one!
          </div>
        )}

        {!loading && vibes.map((vibe, i) => {
          const info = getGenreInfo(vibe.genre);
          return (
            <button key={vibe._id || i} onClick={() => openSwiper(vibe)}
              className="lore-card w-full text-left active:scale-[0.98] transition-all"
              style={{ borderLeftWidth: 3, borderLeftColor: info.color }}>
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 flex-1 min-w-0">
                  <span className="text-2xl flex-shrink-0">{info.emoji}</span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-sm text-white">{info.name}</span>
                      {vibe.venue?.name && (
                        <span className="text-[10px] text-white/40 truncate">@ {vibe.venue.name}</span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-semibold" style={{ color: 'rgba(255,255,255,0.4)' }}>
                        {AREA_LABELS[vibe.area] || 'Nearby'}
                      </span>
                      <span className="text-[10px] text-white/25">{formatTimeAgo(vibe.createdAt)}</span>
                    </div>
                  </div>
                </div>
                {/* Energy pill */}
                <div className="flex-shrink-0 flex flex-col items-center">
                  <span className="font-display font-bold text-lg" style={{ color: info.color, lineHeight: 1 }}>
                    {vibe.energyLevel || 0}
                  </span>
                  <span className="text-[9px] text-white/30 font-semibold">energy</span>
                </div>
                {/* Media type */}
                <span className="text-xs flex-shrink-0" style={{ color: 'rgba(255,255,255,0.25)' }}>
                  {vibe.mediaType === 'video' ? '📹' : '🎤'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
