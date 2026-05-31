/**
 * VibeSwiper — full-screen TikTok-style swiper
 * Opens when a heatmap cluster is tapped.
 * Swipe up/down or use arrow keys to scroll through vibes from that zone.
 */
import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAppStore } from "../context/store";
import { vibeAPI } from "../utils/api";
import { getGenreInfo, formatTimeAgo, formatEnergyLevel } from "../utils/helpers";

const SWIPE_THRESHOLD = 60; // px to count as intentional swipe

export const VibeSwiper = () => {
  const { selectedCluster, setSelectedCluster } = useAppStore();
  const [vibes, setVibes]         = useState([]);
  const [index, setIndex]         = useState(0);
  const [loading, setLoading]     = useState(false);
  const [transitioning, setTrans] = useState(false);
  const [direction, setDir]       = useState(null); // "up" | "down"

  // Touch tracking
  const touchStartY = useRef(null);
  const containerRef = useRef(null);

  const isOpen = !!selectedCluster;

  // Fetch vibes near the tapped cluster
  useEffect(() => {
    if (!isOpen) { setVibes([]); setIndex(0); return; }
    setLoading(true);
    vibeAPI.getNearbyVibes({
      latitude:  selectedCluster.lat,
      longitude: selectedCluster.lng,
      radiusKm:  0.6,
      limit:     40,
      ...(selectedCluster.genre ? { genre: selectedCluster.genre } : {}),
    })
      .then(r => setVibes(r?.data || []))
      .catch(() => setVibes([]))
      .finally(() => setLoading(false));
  }, [selectedCluster?.lat, selectedCluster?.lng, isOpen]);

  // Keyboard nav
  useEffect(() => {
    const onKey = (e) => {
      if (!isOpen) return;
      if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        navigate(e.key === "ArrowDown" ? "up" : "down");
      }
      if (e.key === "Escape") setSelectedCluster(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, index, vibes.length]);

  const navigate = useCallback((dir) => {
    if (transitioning) return;
    if (dir === "up"   && index >= vibes.length - 1) return;
    if (dir === "down" && index <= 0) return;
    setDir(dir);
    setTrans(true);
    setTimeout(() => {
      setIndex(i => dir === "up" ? i + 1 : i - 1);
      setTrans(false);
      setDir(null);
    }, 260);
  }, [transitioning, index, vibes.length]);

  // Touch handlers
  const onTouchStart = (e) => { touchStartY.current = e.touches[0].clientY; };
  const onTouchEnd   = (e) => {
    if (touchStartY.current === null) return;
    const delta = touchStartY.current - e.changedTouches[0].clientY;
    if (Math.abs(delta) > SWIPE_THRESHOLD) navigate(delta > 0 ? "up" : "down");
    touchStartY.current = null;
  };

  if (!isOpen) return null;

  const vibe     = vibes[index];
  const genre    = vibe ? getGenreInfo(vibe.genre) : null;
  const progress = vibes.length > 1 ? ((index + 1) / vibes.length) : 1;

  return (
    <div
      className="fixed inset-0 z-[75] flex flex-col"
      style={{ background: "var(--midnight)", touchAction: "none" }}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
      ref={containerRef}
    >
      {/* ── Top bar ─────────────────────────────────────────────────── */}
      <div
        className="relative flex items-center justify-between px-5 py-4 flex-shrink-0"
        style={{ paddingTop: "calc(1rem + env(safe-area-inset-top,0px))", zIndex: 2 }}
      >
        <button
          onClick={() => setSelectedCluster(null)}
          className="flex items-center gap-2 text-white/60 hover:text-white transition-colors"
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5}
            strokeLinecap="round" width={20} height={20}>
            <path d="M19 12H5M12 19l-7-7 7-7"/>
          </svg>
          <span className="text-sm font-semibold">Back to Map</span>
        </button>

        {/* Progress dots */}
        {vibes.length > 1 && (
          <div className="flex items-center gap-1.5">
            {vibes.slice(0, Math.min(vibes.length, 8)).map((_, i) => (
              <div key={i} className="rounded-full transition-all duration-300"
                style={{
                  width:  i === index ? 18 : 5,
                  height: 5,
                  background: i === index ? "var(--pink)" : "rgba(255,255,255,0.2)",
                }} />
            ))}
            {vibes.length > 8 && (
              <span className="text-white/40 text-[10px] ml-1 font-semibold">{index+1}/{vibes.length}</span>
            )}
          </div>
        )}

        {/* Zone label */}
        {selectedCluster?.genre && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full"
            style={{ background: "rgba(255,255,255,0.08)", border: "1px solid rgba(255,255,255,0.1)" }}>
            <span className="text-xs font-bold" style={{ color: genre?.color }}>
              {genre?.emoji} {genre?.name}
            </span>
          </div>
        )}
      </div>

      {/* ── Thin progress bar ───────────────────────────────────────── */}
      <div className="w-full flex-shrink-0" style={{ height: 2, background: "rgba(255,255,255,0.06)" }}>
        <div className="h-full transition-all duration-300 ease-out rounded-full"
          style={{ width: (progress * 100) + "%", background: "linear-gradient(90deg,var(--pink),var(--cyan))" }} />
      </div>

      {/* ── Main content area ────────────────────────────────────────── */}
      <div className="flex-1 relative overflow-hidden flex flex-col">

        {/* Loading */}
        {loading && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4">
            <div className="spinner" />
            <p className="text-white/40 text-sm font-semibold">Pulling vibes from this zone...</p>
          </div>
        )}

        {/* Empty */}
        {!loading && vibes.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-4 px-8 text-center">
            <span className="text-6xl">🔇</span>
            <h3 className="font-display text-xl font-bold text-white">Nothing posted yet</h3>
            <p className="text-white/40 text-sm leading-relaxed">
              Be the first to drop a vibe from this zone so others know what's popping
            </p>
          </div>
        )}

        {/* Vibe card — animated in/out */}
        {!loading && vibe && (
          <div
            className="flex-1 flex flex-col px-5 pb-5 gap-4"
            style={{
              opacity:    transitioning ? 0 : 1,
              transform:  transitioning
                ? (direction === "up" ? "translateY(-28px)" : "translateY(28px)")
                : "translateY(0)",
              transition: "opacity 0.22s ease, transform 0.22s ease",
            }}
          >
            {/* Media area — video or waveform */}
            <div className="rounded-3xl overflow-hidden flex-shrink-0"
              style={{
                background: "rgba(255,255,255,0.03)",
                border: "1px solid rgba(255,255,255,0.08)",
                minHeight: 220,
              }}>
              {vibe.mediaUrl && vibe.mediaType === "video" ? (
                <video
                  key={vibe._id + "-v"}
                  src={vibe.mediaUrl}
                  autoPlay playsInline muted loop
                  controls
                  className="w-full object-cover"
                  style={{ maxHeight: 340, minHeight: 220 }}
                />
              ) : vibe.mediaUrl && vibe.mediaType === "audio" ? (
                <div className="flex flex-col items-center justify-center gap-4 p-6" style={{ minHeight: 220 }}>
                  <WaveformVisualizer playing />
                  <audio key={vibe._id + "-a"} src={vibe.mediaUrl} autoPlay controls
                    className="w-full" style={{ height: 36 }} />
                </div>
              ) : (
                /* No media — waveform placeholder */
                <div className="flex flex-col items-center justify-center gap-3 p-6" style={{ minHeight: 220 }}>
                  <WaveformVisualizer playing />
                  <p className="text-white/25 text-xs font-semibold uppercase tracking-wider">Audio captured</p>
                </div>
              )}
            </div>

            {/* Metadata card */}
            <div className="rounded-2xl p-4 flex flex-col gap-3"
              style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {/* Genre pill */}
                  <span className="chip" style={{ color: genre?.color, borderColor: genre?.color + "44" }}>
                    {genre?.emoji} {genre?.name}
                  </span>
                  {/* Media type badge */}
                  <span className="text-[10px] font-semibold px-2 py-1 rounded-full"
                    style={{ background: "rgba(255,255,255,0.06)", color: "rgba(255,255,255,0.4)" }}>
                    {vibe.mediaType === "video" ? "📹" : "🎤"} {vibe.mediaType}
                  </span>
                </div>
                <span className="text-white/30 text-xs">{formatTimeAgo(vibe.createdAt)}</span>
              </div>

              {/* Energy bar */}
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-white/40 text-[10px] font-semibold uppercase tracking-wider">Crowd Energy</span>
                  <span className="text-xs font-bold" style={{ color: energyColor(vibe.energyLevel) }}>
                    {formatEnergyLevel(vibe.energyLevel)}
                  </span>
                </div>
                <div className="w-full rounded-full overflow-hidden" style={{ height: 5, background: "rgba(255,255,255,0.07)" }}>
                  <div className="h-full rounded-full transition-all"
                    style={{
                      width: ((vibe.energyLevel || 0) / 10 * 100) + "%",
                      background: "linear-gradient(90deg," + energyColor(vibe.energyLevel) + "88," + energyColor(vibe.energyLevel) + ")",
                    }} />
                </div>
              </div>

              {/* Venue */}
              {vibe.venue?.name && (
                <div className="flex items-center gap-2">
                  <span className="text-toxic-cyan text-xs">📍</span>
                  <span className="text-toxic-cyan text-xs font-semibold">{vibe.venue.name}</span>
                </div>
              )}
            </div>

            {/* Swipe hint — shown only on first vibe when there are more */}
            {index === 0 && vibes.length > 1 && (
              <div className="flex flex-col items-center gap-1 opacity-50 mt-auto">
                <svg viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth={2} width={18} height={18}>
                  <path d="M12 19V5M5 12l7-7 7 7"/>
                </svg>
                <p className="text-white/50 text-[10px] font-semibold uppercase tracking-widest">Swipe up for next</p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Bottom nav: prev / counter / next ─────────────────────── */}
      {!loading && vibes.length > 1 && (
        <div
          className="flex-shrink-0 flex items-center justify-between px-5 py-4 gap-4"
          style={{
            paddingBottom: "calc(1rem + env(safe-area-inset-bottom,0px))",
            borderTop: "1px solid rgba(255,255,255,0.07)",
            background: "rgba(11,11,15,0.92)",
            backdropFilter: "blur(20px)",
          }}
        >
          <button
            onClick={() => navigate("down")}
            disabled={index === 0}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all"
            style={{
              background: index === 0 ? "rgba(255,255,255,0.04)" : "rgba(255,255,255,0.09)",
              color: index === 0 ? "rgba(255,255,255,0.2)" : "rgba(255,255,255,0.7)",
            }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" width={16} height={16}>
              <path d="M19 12H5M12 19l-7-7 7-7"/>
            </svg>
            Prev
          </button>

          <span className="font-display text-sm font-bold"
            style={{ color: "rgba(255,255,255,0.5)" }}>
            {index + 1} <span style={{ color: "rgba(255,255,255,0.2)" }}>/</span> {vibes.length}
          </span>

          <button
            onClick={() => navigate("up")}
            disabled={index === vibes.length - 1}
            className="flex items-center gap-2 px-5 py-3 rounded-2xl font-bold text-sm transition-all"
            style={{
              background: index === vibes.length - 1
                ? "rgba(255,255,255,0.04)"
                : "linear-gradient(135deg,var(--pink),var(--violet))",
              color: index === vibes.length - 1 ? "rgba(255,255,255,0.2)" : "white",
              boxShadow: index === vibes.length - 1 ? "none" : "var(--shadow-pink)",
            }}
          >
            Next
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" width={16} height={16}>
              <path d="M5 12h14M12 5l7 7-7 7"/>
            </svg>
          </button>
        </div>
      )}
    </div>
  );
};

// ── Waveform visualizer ────────────────────────────────────────────────────
const WaveformVisualizer = ({ playing = true }) => (
  <div className="flex items-center gap-1" style={{ height: 56 }}>
    {[...Array(22)].map((_, i) => {
      const h = Math.round(14 + Math.abs(Math.sin(i * 0.72)) * 34);
      return (
        <div key={i} className="wave-bar flex-shrink-0"
          style={{
            width: 3,
            height: h + "px",
            animationName: playing ? "wave" : "none",
            animationDuration: (0.38 + i * 0.055) + "s",
            animationTimingFunction: "ease-in-out",
            animationIterationCount: "infinite",
            animationDirection: "alternate",
            animationDelay: (i * 0.04) + "s",
            opacity: playing ? 1 : 0.3,
          }} />
      );
    })}
  </div>
);

const energyColor = (level = 0) => {
  if (level >= 8) return "var(--pink)";
  if (level >= 5) return "var(--cyan)";
  if (level >= 3) return "var(--violet)";
  return "rgba(255,255,255,0.3)";
};
