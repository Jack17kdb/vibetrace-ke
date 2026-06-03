import React, { useState, useEffect } from "react";
import { venueAPI } from "../utils/api";
import { getGenreInfo, formatTimeAgo } from "../utils/helpers";

export const VenueSheet = ({ venue, onClose }) => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [showAnalytics, setShowAnalytics] = useState(false);

  useEffect(() => {
    if (!venue?._id) return;
    setLoading(true);
    venueAPI.getVenueDetail(venue._id)
      .then(r => setData(r?.data || r))
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, [venue?._id]);

  return (
    <div
      className="sheet open"
      style={{ maxHeight: "78vh", overflowY: "auto" }}
    >
      <div className="sheet-handle" />

      {loading && (
        <div className="px-5 pb-10 space-y-4">
          <div className="h-7 w-48 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.07)" }} />
          <div className="h-4 w-32 rounded-xl animate-pulse" style={{ background: "rgba(255,255,255,0.05)" }} />
          <div className="h-20 rounded-2xl animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />
        </div>
      )}

      {!loading && data && (
        <div className="px-5 pb-32 flex flex-col gap-4">
          <div className="flex items-start justify-between">
            <div>
              <h2 className="font-display text-2xl font-bold text-white">{data.name}</h2>
              <p className="text-toxic-cyan text-xs font-semibold uppercase tracking-wider mt-1">
                {data.category || "Venue"}
              </p>
            </div>
            <button onClick={onClose} className="text-white/30 text-xl leading-none mt-1">x</button>
          </div>

          <div className="flex items-center gap-3">
            <div className="live-badge">
              <div className="live-dot" />
              LIVE NOW
            </div>
            <span className="font-display text-2xl font-bold text-neon-pink">{data.currentVibeCount || 0}</span>
            <span className="text-white/40 text-xs">active vibes</span>
          </div>

          {data.averageRating && (
            <div className="flex items-center gap-2 p-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <span className="text-xl">⭐</span>
              <div>
                <p className="text-white font-bold text-sm">{Number(data.averageRating).toFixed(1)} / 5</p>
                <p className="text-white/40 text-[10px]">{data.reviewCount || 0} reviews</p>
              </div>
            </div>
          )}

          {data.operatingHours?.monday && (
            <div className="flex items-center justify-between p-3 rounded-2xl" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
              <span className="text-white/40 text-xs font-semibold uppercase tracking-wider">Hours (Mon)</span>
              <span className="text-white text-sm font-semibold">
                {data.operatingHours.monday.open} – {data.operatingHours.monday.close}
              </span>
            </div>
          )}

          {data.genres?.length > 0 && (
            <div>
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">Genres</p>
              <div className="flex flex-wrap gap-2">
                {data.genres.map(g => {
                  const info = getGenreInfo(g);
                  return (
                    <span key={g} className="chip" style={{ color: info.color, borderColor: info.color + "44" }}>
                      {info.emoji} {info.name}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {data.recentVibes?.length > 0 && (
            <div>
              <p className="text-white/30 text-[10px] font-semibold uppercase tracking-wider mb-2">Recent Vibes</p>
              <div className="flex flex-col gap-2">
                {data.recentVibes.slice(0,4).map((v, i) => {
                  const info = getGenreInfo(v.genre);
                  return (
                    <div key={i} className="flex items-center justify-between p-3 rounded-xl" style={{ background: "rgba(255,255,255,0.03)" }}>
                      <span className="text-sm">{info.emoji} <span className="text-white/70 text-xs">{info.name}</span></span>
                      <span className="text-white/30 text-[10px]">{formatTimeAgo(v.createdAt)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {data.isPremium && (
            <div>
              <button
                onClick={() => setShowAnalytics(!showAnalytics)}
                className="w-full py-3 rounded-2xl text-sm font-semibold transition-all"
                style={{ background: showAnalytics ? "rgba(0,242,254,0.15)" : "rgba(0,242,254,0.08)", color: "var(--cyan)", border: "1px solid rgba(0,242,254,0.2)" }}
              >
                {showAnalytics ? "Hide Analytics" : "View Analytics"}
              </button>

              {showAnalytics && data.analytics && (
                <div className="mt-3 p-4 rounded-2xl flex flex-col gap-3" style={{ background: "rgba(255,255,255,0.03)", border: "1px solid rgba(255,255,255,0.06)" }}>
                  {[
                    ["Avg Crowd Density", (data.analytics.averageCrowdDensity?.toFixed(1) || "—") + "/10", "var(--pink)"],
                    ["Peak Hour", (data.analytics.peakHour || "—") + ":00", "var(--cyan)"],
                    ["Est. Attendance", data.analytics.estimatedAttendance || "~250", "var(--violet)"],
                  ].map(([label, val, color]) => (
                    <div key={label} className="flex justify-between items-center">
                      <span className="text-white/40 text-xs">{label}</span>
                      <span className="font-display font-bold text-sm" style={{ color }}>{val}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="mt-3 p-3 rounded-2xl" style={{ background: "linear-gradient(135deg,rgba(255,42,133,0.12),rgba(255,159,10,0.12))", border: "1px solid rgba(255,159,10,0.25)" }}>
                <p className="text-warn-amber text-[10px] font-bold">BOOSTED VENUE</p>
                <p className="text-white/50 text-[10px] mt-0.5">Premium analytics enabled</p>
              </div>
            </div>
          )}

          <div className="flex gap-3 mt-2">
            {data.phone && (
              <a href={"tel:" + data.phone} className="flex-1 py-3 rounded-2xl font-bold text-sm text-center transition-all" style={{ background: "linear-gradient(135deg,var(--pink),var(--violet))", color: "white" }}>
                Call
              </a>
            )}
            {data.instagram && (
              <a href={"https://instagram.com/" + data.instagram} target="_blank" rel="noopener noreferrer" className="flex-1 py-3 rounded-2xl font-bold text-sm text-center" style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.7)" }}>
                Instagram
              </a>
            )}
            <button className="flex-1 py-3 rounded-2xl font-bold text-sm" style={{ background: "rgba(0,242,254,0.1)", color: "var(--cyan)", border: "1px solid rgba(0,242,254,0.2)" }}>
              Navigate
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
