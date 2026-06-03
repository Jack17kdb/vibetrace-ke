import React, { useState, useEffect } from "react";
import { useAppStore } from "../context/store";
import { lorePinAPI } from "../utils/api";
import { formatTimeAgo } from "../utils/helpers";

const CATEGORIES = [
  { id: null, label: "All", emoji: "📍" },
  { id: "legendary-event", label: "Legendary", emoji: "🎉" },
  { id: "street-battle", label: "Battles", emoji: "⚔️" },
  { id: "relationship-drama", label: "Drama", emoji: "💔" },
  { id: "cultural-landmark", label: "Landmarks", emoji: "🏛️" },
];

const getCatColor = (cat) => ({
  "street-battle": "var(--amber)",
  "legendary-event": "var(--pink)",
  "relationship-drama": "var(--pink)",
  "cultural-landmark": "var(--cyan)",
  "character-development": "var(--violet)",
}[cat] || "var(--cyan)");

export const LoreSheet = () => {
  const { activeTab, setActiveTab, selectedLorePin, setSelectedLorePin, lorePins: storeLorePins, setLorePins } = useAppStore();
  const [loading, setLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState(null);
  const [selectedPin, setSelectedPin] = useState(null);

  // Alias store lorePins for local use
  const lorePins = storeLorePins;

  // If a pin was tapped on the map, pre-select it
  React.useEffect(() => {
    if (selectedLorePin) setSelectedPin(selectedLorePin);
  }, [selectedLorePin]);

  const isOpen = activeTab === "lore" || !!selectedLorePin;

  // When a pin is tapped on the map, auto-open the sheet
  const { setActiveTab: setTab } = useAppStore();
  React.useEffect(() => {
    if (selectedLorePin) setTab("lore");
  }, [selectedLorePin]);

  useEffect(() => {
    if (isOpen) fetchLore();
  }, [isOpen, activeCategory]);

  const fetchLore = async () => {
    setLoading(true);
    try {
      const res = activeCategory
        ? await lorePinAPI.getLorePinsByCategory(activeCategory, { limit: 20 })
        : await lorePinAPI.getLorePins({ limit: 20 });
      setLorePins(res?.data || []);  // writes to global store
    } catch {
      setLorePins([]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={"sheet " + (isOpen ? "open" : "")} style={{ maxHeight: "72vh", overflowY: "auto" }}>
      <div className="sheet-handle" />

      <div className="px-5 pb-2 flex items-center justify-between">
        <h2 className="font-display text-lg font-bold gradient-text">Nairobi Lore</h2>
        <button onClick={() => setActiveTab("sherehe")} className="text-white/40 text-lg leading-none">x</button>
      </div>

      <div className="filter-scroll px-5 py-3">
        {CATEGORIES.map(c => (
          <button
            key={String(c.id)}
            onClick={() => setActiveCategory(c.id)}
            className={"chip " + (activeCategory === c.id ? "active-cyan" : "")}
          >
            <span>{c.emoji}</span>
            <span>{c.label}</span>
          </button>
        ))}
      </div>

      <div className="px-5 pb-28 flex flex-col gap-3 mt-1">
        {loading && [...Array(3)].map((_, i) => (
          <div key={i} className="lore-card h-20 animate-pulse" style={{ background: "rgba(255,255,255,0.04)" }} />
        ))}

        {!loading && lorePins.length === 0 && (
          <div className="text-center py-10 text-white/30 text-sm">No lore pins in this area yet.</div>
        )}

        {!loading && lorePins.map(pin => (
          <button
            key={pin._id}
            onClick={() => setSelectedPin(pin)}
            className="lore-card w-full text-left transition-all active:scale-[0.98]"
            style={{ borderLeftWidth: 3, borderLeftColor: getCatColor(pin.category) }}
          >
            <div className="flex items-start gap-3">
              <span className="text-2xl flex-shrink-0 mt-0.5">
                {CATEGORIES.find(c => c.id === pin.category)?.emoji || "📍"}
              </span>
              <div className="flex-1 min-w-0">
                <div className="flex items-start justify-between gap-2">
                  <h4 className="font-display font-bold text-sm text-white truncate">{pin.title}</h4>
                  <span className="text-white/30 text-[10px] flex-shrink-0 mt-0.5">{formatTimeAgo(pin.createdAt)}</span>
                </div>
                <p className="text-white/50 text-xs mt-1 line-clamp-2 leading-relaxed">
                  {pin.isRedacted ? pin.narrativeRedacted : pin.narrative}
                </p>
                <div className="flex items-center gap-3 mt-2">
                  <span className="text-toxic-cyan text-[10px] font-semibold">👍 {pin.votes || 0}</span>
                  {pin.tags?.slice(0,2).map(t => (
                    <span key={t} className="text-nganya-violet text-[10px]">#{t}</span>
                  ))}
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>

      {selectedPin && (
        <LorePinDetail pin={selectedPin} onClose={() => { setSelectedPin(null); setSelectedLorePin(null); }} />
      )}
    </div>
  );
};

const LorePinDetail = ({ pin, onClose }) => {
  const [votes, setVotes] = useState(pin.votes || 0);
  const [voted, setVoted] = useState(false);
  const [flagged, setFlagged] = useState(false);

  const CATS = {
    "street-battle": "⚔️ Street Battle",
    "legendary-event": "🎉 Legendary Event",
    "character-development": "🎭 Character Development",
    "relationship-drama": "💔 Relationship Drama",
    "cultural-landmark": "🏛️ Cultural Landmark",
  };

  const handleVote = async () => {
    if (voted) return;
    try { await lorePinAPI.voteLorePin(pin._id); } catch {}
    setVotes(v => v + 1);
    setVoted(true);
  };

  const handleFlag = async () => {
    if (flagged) return;
    try { await lorePinAPI.flagLorePin(pin._id, "user_reported"); } catch {}
    setFlagged(true);
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-end" onClick={onClose}>
      <div
        className="w-full glass rounded-t-3xl p-5 pb-safe max-h-[85vh] overflow-y-auto"
        style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom,0px))", border: "1px solid rgba(255,255,255,0.1)" }}
        onClick={e => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="flex items-start justify-between mb-4">
          <div>
            <span className="text-xs font-semibold" style={{ color: getCatColor(pin.category) }}>
              {CATS[pin.category] || "📍 Lore"}
            </span>
            <h3 className="font-display text-xl font-bold text-white mt-1">{pin.title}</h3>
          </div>
          <button onClick={onClose} className="text-white/30 text-xl leading-none ml-4">x</button>
        </div>

        <div className="rounded-2xl p-4 mb-4" style={{ background: "rgba(255,255,255,0.04)", border: "1px solid rgba(255,255,255,0.07)" }}>
          <p className="text-white/80 text-sm leading-relaxed">
            {pin.isRedacted ? pin.narrativeRedacted : pin.narrative}
          </p>
          {pin.isRedacted && (
            <p className="text-warn-amber text-[10px] mt-3 font-semibold">ⓘ Names anonymized for privacy</p>
          )}
        </div>

        {pin.venue && (
          <div className="flex items-center gap-2 mb-4 p-3 rounded-xl" style={{ background: "rgba(0,242,254,0.08)", border: "1px solid rgba(0,242,254,0.15)" }}>
            <span className="text-toxic-cyan text-xs">📍</span>
            <span className="text-toxic-cyan text-xs font-semibold">{pin.venue.name}</span>
          </div>
        )}

        {pin.tags?.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-5">
            {pin.tags.map(t => (
              <span key={t} className="chip text-xs" style={{ color: "var(--violet)", borderColor: "rgba(138,43,226,0.3)" }}>
                #{t}
              </span>
            ))}
          </div>
        )}

        <div className="flex gap-3">
          <button
            onClick={handleVote}
            disabled={voted}
            className="flex-1 py-3 rounded-2xl font-bold text-sm transition-all"
            style={{ background: voted ? "rgba(255,42,133,0.3)" : "var(--pink)", color: voted ? "var(--pink)" : "white" }}
          >
            👍 {votes}
          </button>
          <button
            onClick={handleFlag}
            disabled={flagged}
            className="flex-1 py-3 rounded-2xl font-bold text-sm transition-all"
            style={{ background: flagged ? "rgba(255,159,10,0.2)" : "rgba(255,159,10,0.15)", color: "var(--amber)", border: "1px solid rgba(255,159,10,0.3)" }}
          >
            {flagged ? "Flagged" : "🚩 Flag"}
          </button>
        </div>
      </div>
    </div>
  );
};
