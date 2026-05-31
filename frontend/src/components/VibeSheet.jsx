// VibeSheet — TikTok-style vertical swiper for live vibe clips
// Activated when a heat zone is tapped on the map
import React, { useState, useEffect, useRef } from "react";
import { useAppStore } from "../context/store";
import { vibeAPI } from "../utils/api";
import { getGenreInfo, formatTimeAgo } from "../utils/helpers";

export const VibeSheet = () => {
  const { selectedVenue, setSelectedVenue } = useAppStore();
  const [vibes, setVibes] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  const isOpen = !!selectedVenue;

  useEffect(() => {
    if (!isOpen || !selectedVenue?._id) return;
    setLoading(true);
    setCurrentIndex(0);
    vibeAPI.getVibesByVenue(selectedVenue._id, { limit: 20 })
      .then(r => setVibes(r?.data || []))
      .catch(() => setVibes([]))
      .finally(() => setLoading(false));
  }, [selectedVenue?._id, isOpen]);

  const handleSwipe = (dir) => {
    setCurrentIndex(i => {
      if (dir === "up" && i < vibes.length - 1) return i + 1;
      if (dir === "down" && i > 0) return i - 1;
      return i;
    });
  };

  if (!isOpen) return null;

  const vibe = vibes[currentIndex];
  const genreInfo = vibe ? getGenreInfo(vibe.genre) : null;

  return (
    <div
      className="sheet open"
      style={{ height: "65vh", overflowY: "hidden" }}
      ref={containerRef}
    >
      <div className="sheet-handle" />

      {/* Header */}
      <div className="px-5 pb-3 flex items-center justify-between">
        <h3 className="font-display text-lg font-bold text-white">
          {selectedVenue?.name || "Live Vibes"}
        </h3>
        <button onClick={() => setSelectedVenue(null)} className="text-white/30 text-xl leading-none">x</button>
      </div>

      {/* Content */}
      {loading && (
        <div className="flex flex-col items-center justify-center h-40 gap-4">
          <div className="spinner" />
          <p className="text-white/40 text-sm">Loading vibes...</p>
        </div>
      )}

      {!loading && vibes.length === 0 && (
        <div className="flex flex-col items-center justify-center h-40 gap-3">
          <span className="text-4xl">🎵</span>
          <p className="text-white/40 text-sm">No live vibes here yet</p>
        </div>
      )}

      {!loading && vibe && (
        <div className="px-5 flex flex-col gap-4">
          {/* Vibe card */}
          <div
            className="rounded-2xl overflow-hidden flex flex-col gap-3 p-4"
            style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.08)" }}
          >
            {/* Genre + energy */}
            <div className="flex items-center justify-between">
              <span
                className="chip"
                style={{ color: genreInfo?.color, borderColor: genreInfo?.color + "44" }}
              >
                {genreInfo?.emoji} {genreInfo?.name}
              </span>
              <div className="live-badge">
                <div className="live-dot" />
                LIVE
              </div>
            </div>

            {/* Media player — only rendered if blur pipeline confirmed safe */}
            {vibe.mediaUrl && vibe.mediaType === "video" && (
              <div className="rounded-xl overflow-hidden" style={{ aspectRatio: "16/9", background: "#000" }}>
                <video
                  src={vibe.mediaUrl}
                  controls
                  playsInline
                  preload="metadata"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            {vibe.mediaUrl && vibe.mediaType === "audio" && (
              <div className="rounded-xl p-3 flex flex-col gap-2" style={{ background: "rgba(0,0,0,0.35)" }}>
                <audio src={vibe.mediaUrl} controls preload="metadata" className="w-full" style={{ height: 36 }} />
              </div>
            )}
            {/* Waveform visualizer shown when no media URL (audio-only / processing) */}
            {!vibe.mediaUrl && (
              <div className="rounded-xl flex items-center justify-center gap-1"
                style={{ height: 64, background: "rgba(0,0,0,0.3)" }}>
                {[...Array(18)].map((_, i) => (
                  <div key={i} className="wave-bar" style={{
                    height: Math.round(16 + Math.sin(i) * 14) + "px",
                    animationName: "wave",
                    animationDuration: (0.35 + i * 0.06) + "s",
                    animationTimingFunction: "ease-in-out",
                    animationIterationCount: "infinite",
                    animationDirection: "alternate",
                    animationDelay: (i * 0.04) + "s",
                  }} />
                ))}
                <span className="text-white/25 text-[9px] absolute">audio only</span>
              </div>
            )}

            {/* Meta */}
            <div className="flex items-center justify-between text-xs">
              <span style={{ color: "rgba(255,255,255,0.4)" }}>
                {formatTimeAgo(vibe.createdAt)}
              </span>
              {vibe.auraScore && (
                <span style={{ color: "var(--cyan)", fontWeight: 700 }}>
                  Aura: {vibe.auraScore}
                </span>
              )}
            </div>
          </div>

          {/* Navigation arrows */}
          <div className="flex items-center justify-between px-2">
            <button
              onClick={() => handleSwipe("down")}
              disabled={currentIndex === 0}
              className="py-2 px-5 rounded-xl font-semibold text-sm transition-all"
              style={{
                background: currentIndex === 0 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.08)",
                color: currentIndex === 0 ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.7)",
              }}
            >
              Prev
            </button>

            <span className="text-white/30 text-xs font-semibold">
              {currentIndex + 1} / {vibes.length}
            </span>

            <button
              onClick={() => handleSwipe("up")}
              disabled={currentIndex === vibes.length - 1}
              className="py-2 px-5 rounded-xl font-semibold text-sm transition-all"
              style={{
                background: currentIndex === vibes.length - 1 ? "rgba(255,255,255,0.04)" : "rgba(255,42,133,0.2)",
                color: currentIndex === vibes.length - 1 ? "rgba(255,255,255,0.2)" : "var(--pink)",
                border: currentIndex === vibes.length - 1 ? "none" : "1px solid rgba(255,42,133,0.3)",
              }}
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
