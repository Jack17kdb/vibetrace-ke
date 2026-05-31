import React, { useState, useEffect } from 'react';
import { venueAPI } from '../utils/api';
import { formatTimeAgo, getGenreInfo } from '../utils/helpers';
import gsap from 'gsap';

export const VenueDetailsPanel = ({ venue, onClose }) => {
  const [venueData, setVenueData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAnalytics, setShowAnalytics] = useState(false);
  const panelRef = React.useRef(null);

  useEffect(() => {
    fetchVenueDetails();
    
    if (panelRef.current) {
      gsap.from(panelRef.current, {
        x: -400,
        opacity: 0,
        duration: 0.4,
        ease: 'power2.out',
      });
    }
  }, [venue]);

  const fetchVenueDetails = async () => {
    try {
      setLoading(true);
      const response = await venueAPI.getVenueDetail(venue._id);
      setVenueData(response.data);
    } catch (error) {
      console.error('Error fetching venue details:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div
        ref={panelRef}
        className="absolute left-6 bottom-6 glass-panel rounded-2xl p-6 max-w-sm animate-pulse"
      >
        <div className="h-8 bg-white/10 rounded mb-4" />
        <div className="space-y-3">
          <div className="h-4 bg-white/10 rounded" />
          <div className="h-4 bg-white/10 rounded w-3/4" />
        </div>
      </div>
    );
  }

  if (!venueData) {
    return null;
  }

  const openingHour = venueData.operatingHours?.monday?.open || 'N/A';
  const closingHour = venueData.operatingHours?.monday?.close || 'N/A';

  return (
    <div
      ref={panelRef}
      className="absolute left-6 bottom-6 glass-panel rounded-2xl p-6 max-w-sm shadow-2xl border-2 border-toxic-cyan"
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-toxic-cyan hover:text-neon-pink transition-colors"
      >
        ✕
      </button>

      {/* Venue Header */}
      <div className="mb-4">
        <h2 className="text-2xl font-black text-neon-pink neon-glow-pink">
          {venueData.name}
        </h2>
        <p className="text-toxic-cyan text-sm font-semibold mt-1">
          {venueData.category ? venueData.category.toUpperCase() : 'VENUE'}
        </p>
      </div>

      {/* Live Status */}
      <div className="glass-panel p-3 rounded-lg mb-4 border-l-4 border-neon-pink">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-2 h-2 bg-neon-pink rounded-full animate-pulse" />
          <span className="text-neon-pink font-bold">LIVE NOW</span>
        </div>
        <p className="text-white font-black text-2xl">
          {venueData.currentVibeCount || 0}
          <span className="text-sm text-white/60"> active vibes</span>
        </p>
      </div>

      {/* Rating */}
      {venueData.averageRating && (
        <div className="flex items-center gap-2 mb-4">
          <span className="text-2xl">⭐</span>
          <div className="flex-1">
            <p className="text-white font-bold">{venueData.averageRating.toFixed(1)}</p>
            <p className="text-white/60 text-xs">
              {venueData.reviewCount} reviews
            </p>
          </div>
        </div>
      )}

      {/* Operating Hours */}
      <div className="glass-panel p-3 rounded-lg mb-4">
        <p className="text-toxic-cyan text-xs font-semibold mb-2">HOURS</p>
        <p className="text-white font-bold">
          {openingHour} - {closingHour}
        </p>
      </div>

      {/* Contact Info */}
      <div className="space-y-2 mb-4 text-sm">
        {venueData.phone && (
          <a
            href={`tel:${venueData.phone}`}
            className="flex items-center gap-2 text-toxic-cyan hover:text-neon-pink transition-colors"
          >
            <span>📞</span> {venueData.phone}
          </a>
        )}
        {venueData.instagram && (
          <a
            href={`https://instagram.com/${venueData.instagram}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-toxic-cyan hover:text-neon-pink transition-colors"
          >
            <span>📱</span> @{venueData.instagram}
          </a>
        )}
        {venueData.website && (
          <a
            href={venueData.website}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 text-toxic-cyan hover:text-neon-pink transition-colors"
          >
            <span>🌐</span> Website
          </a>
        )}
      </div>

      {/* Genres */}
      {venueData.genres && venueData.genres.length > 0 && (
        <div className="mb-4">
          <p className="text-toxic-cyan text-xs font-semibold mb-2">GENRES</p>
          <div className="flex flex-wrap gap-2">
            {venueData.genres.map((genre) => {
              const info = getGenreInfo(genre);
              return (
                <span
                  key={genre}
                  className="px-2 py-1 bg-nganya-violet/30 text-white rounded text-xs font-semibold"
                >
                  {info.emoji} {info.name}
                </span>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Vibes */}
      {venueData.recentVibes && venueData.recentVibes.length > 0 && (
        <div className="mb-4">
          <p className="text-toxic-cyan text-xs font-semibold mb-2">RECENT VIBES</p>
          <div className="space-y-2 max-h-32 overflow-y-auto">
            {venueData.recentVibes.slice(0, 3).map((vibe, idx) => (
              <div key={idx} className="bg-black/30 p-2 rounded text-xs">
                <p className="text-white/70">
                  {getGenreInfo(vibe.genre).emoji}{' '}
                  <span className="font-bold">{vibe.genre}</span>
                </p>
                <p className="text-white/50">{formatTimeAgo(vibe.createdAt)}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Analytics Toggle */}
      {venueData.isPremium && (
        <button
          onClick={() => setShowAnalytics(!showAnalytics)}
          className="btn-secondary w-full py-2 text-sm font-bold mb-2"
        >
          {showAnalytics ? '📉 Hide Analytics' : '📊 View Analytics'}
        </button>
      )}

      {/* Analytics Preview */}
      {showAnalytics && venueData.analytics && (
        <div className="glass-panel p-3 rounded-lg text-xs space-y-2">
          <div className="flex justify-between">
            <span className="text-white/60">Avg Crowd Density</span>
            <span className="text-neon-pink font-bold">
              {venueData.analytics.averageCrowdDensity?.toFixed(1)}/10
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Peak Hour</span>
            <span className="text-toxic-cyan font-bold">
              {venueData.analytics.peakHour}:00
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-white/60">Est. Attendance</span>
            <span className="text-nganya-violet font-bold">
              {venueData.analytics.estimatedAttendance || '~250'}
            </span>
          </div>
        </div>
      )}

      {/* Boosted Badge */}
      {venueData.isPremium && (
        <div className="mt-4 p-3 bg-gradient-to-r from-neon-pink/20 to-warning-amber/20 rounded-lg border border-warning-amber/50">
          <p className="text-warning-amber text-xs font-bold">✨ BOOSTED VENUE</p>
          <p className="text-white/70 text-xs mt-1">
            Premium analytics & features enabled
          </p>
        </div>
      )}

      {/* Actions */}
      <div className="mt-4 flex gap-2">
        <button className="btn-primary flex-1 py-2 text-sm">📍 Navigate</button>
        <button className="btn-ghost flex-1 py-2 text-sm">❤️ Save</button>
      </div>
    </div>
  );
};
