import React, { useState, useEffect } from "react";
import { useAppStore } from "../context/store";
import { clubAPI } from "../utils/api";

const CATEGORY_EMOJI = {
  nightclub: "🪩", bar: "🍻", lounge: "🛋️",
  restaurant: "🍽️", "event-space": "🎪", rooftop: "🌆",
};

const GlowBar = ({ intensity }) => {
  // intensity 1-10; visual width 10%-100%
  const pct = Math.round(Math.min(10, Math.max(1, intensity)) * 10);
  const color = intensity >= 7 ? "var(--pink)" : intensity >= 4 ? "var(--cyan)" : "rgba(0,242,254,0.35)";
  return (
    <div className="flex items-center gap-2 mt-2">
      <div className="flex-1 rounded-full overflow-hidden" style={{ height: 4, background: "rgba(255,255,255,0.08)" }}>
        <div
          className="h-full rounded-full transition-all duration-700"
          style={{ width: pct + "%", background: color, boxShadow: "0 0 8px " + color }}
        />
      </div>
      <span className="text-[10px] font-bold tabular-nums" style={{ color, minWidth: 26 }}>{pct}%</span>
    </div>
  );
};

export const ClubsSheet = () => {
  const { activeTab, setActiveTab, mapBounds, clubs: storeClubs, setClubs } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);

  const isOpen = activeTab === "clubs";

  // Sort clubs by glow intensity for display
  const clubs = [...storeClubs].sort((a, b) => b.glowIntensity - a.glowIntensity);

  useEffect(() => {
    if (!isOpen) return;
    // Only refetch if store is empty (InteractiveMap hasn't loaded yet)
    if (storeClubs.length > 0) return;
    setLoading(true);
    clubAPI.getClubs(mapBounds || {})
      .then(r => setClubs(r?.data || []))
      .catch(() => setClubs([]))
      .finally(() => setLoading(false));
  }, [isOpen, mapBounds, storeClubs.length, setClubs]);

  return (
    <div className={"sheet " + (isOpen ? "open" : "")} style={{ maxHeight: "72vh", overflowY: "auto" }}>
      <div className="sheet-handle" />

      <div className="px-5 pb-2 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold" style={{ background: "linear-gradient(135deg,var(--cyan),var(--violet))", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>
          Active Clubs
        </h2>
        <button onClick={() => setActiveTab("sherehe")} className="text-white/30 text-xl leading-none">✕</button>
      </div>

      <p className="px-5 text-white/30 text-xs mb-3">
        Glow intensity reflects real-time crowd energy — brighter = more vibes right now
      </p>

      <div className="px-5 pb-28 flex flex-col gap-3">
        {loading && [...Array(4)].map((_, i) => (
          <div key={i} className="lore-card h-24 animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />
        ))}

        {!loading && clubs.length === 0 && (
          <div className="text-center py-10 text-white/30 text-sm">No clubs added yet. Check back soon!</div>
        )}

        {!loading && clubs.map(club => (
          <button
            key={club._id}
            onClick={() => setSelected(club)}
            className="lore-card w-full text-left transition-all active:scale-[0.98]"
            style={{
              borderLeftWidth: 3,
              borderLeftColor: club.glowIntensity >= 7 ? "var(--pink)" : club.glowIntensity >= 4 ? "var(--cyan)" : "rgba(0,242,254,0.25)",
            }}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl flex-shrink-0 mt-0.5">{CATEGORY_EMOJI[club.category] || "🎶"}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-white truncate">{club.name}</h4>
                  <span className="text-white/30 text-[10px] flex-shrink-0 capitalize">{club.area}</span>
                </div>
                {club.description && (
                  <p className="text-white/50 text-xs mt-0.5 line-clamp-1">{club.description}</p>
                )}
                {club.genres?.length > 0 && (
                  <div className="flex gap-1 mt-1 flex-wrap">
                    {club.genres.slice(0, 3).map(g => (
                      <span key={g} className="text-[9px] px-2 py-0.5 rounded-full font-semibold"
                        style={{ background: "rgba(0,242,254,0.1)", color: "var(--cyan)", border: "1px solid rgba(0,242,254,0.2)" }}>
                        {g}
                      </span>
                    ))}
                  </div>
                )}
                <GlowBar intensity={club.glowIntensity} />
              </div>
            </div>
          </button>
        ))}
      </div>

      {selected && <ClubDetailModal club={selected} onClose={() => setSelected(null)} />}
    </div>
  );
};

const ClubDetailModal = ({ club, onClose }) => {
  const intensity = club.glowIntensity || 1;
  const glowColor = intensity >= 7 ? "var(--pink)" : intensity >= 4 ? "var(--cyan)" : "rgba(0,242,254,0.4)";

  return (
    <div className="fixed inset-0 z-[80] flex items-end" onClick={onClose}>
      <div
        className="w-full rounded-t-3xl p-5 max-h-[82vh] overflow-y-auto"
        style={{
          background: "var(--obsidian)",
          border: "1px solid rgba(255,255,255,0.1)",
          paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom,0px))",
          boxShadow: "0 -8px 40px " + glowColor.replace("var(--pink)", "rgba(255,42,133,0.25)").replace("var(--cyan)", "rgba(0,242,254,0.2)"),
        }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sheet-handle" />

        {/* Live glow ring on name */}
        <div className="flex items-start justify-between mb-4">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className="text-2xl">{CATEGORY_EMOJI[club.category] || "🎶"}</span>
              <div className="live-badge" style={{ borderColor: glowColor.includes("pink") ? "rgba(255,42,133,0.4)" : "rgba(0,242,254,0.4)", color: glowColor.includes("pink") ? "var(--pink)" : "var(--cyan)" }}>
                <div className="live-dot" style={{ background: glowColor.includes("pink") ? "var(--pink)" : "var(--cyan)" }} />
                {club.currentVibeCount || 0} VIBES
              </div>
            </div>
            <h3 className="font-display text-2xl font-bold text-white">{club.name}</h3>
            <p className="text-white/40 text-xs capitalize mt-0.5">{club.category} · {club.area}</p>
          </div>
          <button onClick={onClose} className="text-white/30 text-xl leading-none ml-4">✕</button>
        </div>

        {/* Glow meter */}
        <div className="rounded-2xl p-4 mb-4" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider mb-1">Crowd Glow</p>
          <GlowBar intensity={intensity} />
          <p className="text-white/30 text-[10px] mt-2">
            {intensity >= 7 ? "🔥 This place is POPPING right now" :
             intensity >= 4 ? "⚡ Getting warmed up" :
             "😴 Quiet — be the first to post a vibe here!"}
          </p>
        </div>

        {/* Info grid */}
        <div className="grid grid-cols-2 gap-3 mb-4">
          {club.openTime && (
            <div className="lore-card">
              <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider">Opens</p>
              <p className="text-white font-bold text-sm mt-1">{club.openTime}</p>
            </div>
          )}
          {club.coverCharge != null && (
            <div className="lore-card">
              <p className="text-white/40 text-[10px] font-semibold uppercase tracking-wider">Cover</p>
              <p className="text-white font-bold text-sm mt-1">
                {club.coverCharge === 0 ? "Free Entry" : "KES " + club.coverCharge}
              </p>
            </div>
          )}
        </div>

        {club.description && (
          <p className="text-white/60 text-sm leading-relaxed mb-4">{club.description}</p>
        )}

        {/* Genres */}
        {club.genres?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-4">
            {club.genres.map(g => (
              <span key={g} className="chip" style={{ color: "var(--violet)", borderColor: "rgba(138,43,226,0.3)" }}>
                🎵 {g}
              </span>
            ))}
          </div>
        )}

        {/* CTAs */}
        <div className="flex gap-3">
          {club.instagram && (
            <a href={"https://instagram.com/" + club.instagram} target="_blank" rel="noopener noreferrer"
              className="flex-1 py-3 rounded-2xl font-bold text-sm text-center"
              style={{ background: "rgba(138,43,226,0.15)", color: "var(--violet)", border: "1px solid rgba(138,43,226,0.25)" }}>
              Instagram
            </a>
          )}
          <button className="flex-1 py-3 rounded-2xl font-bold text-sm text-white"
            style={{ background: "linear-gradient(135deg,var(--cyan),var(--violet))", color: "#000" }}>
            📍 Navigate
          </button>
        </div>
      </div>
    </div>
  );
};
