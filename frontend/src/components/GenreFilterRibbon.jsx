/**
 * FilterRibbon — Genre chips (row 1) + Nairobi area chips (row 2)
 * Both rows scroll horizontally. Selecting an area re-fetches the heatmap
 * filtered to that neighbourhood's bounding box.
 */
import React, { useState } from "react";
import { useAppStore } from "../context/store";

const GENRES = [
  { id: null,        label: "All",       emoji: "🌍" },
  { id: "amapiano",  label: "Amapiano",  emoji: "🎹" },
  { id: "gengetone", label: "Gengetone", emoji: "🥁" },
  { id: "afrobeats", label: "Afrobeats", emoji: "🎤" },
  { id: "reggae",    label: "Reggae",    emoji: "🎸" },
  { id: "riddim",    label: "Riddim",    emoji: "🎵" },
];

// Nairobi areas with approximate bounding boxes
// [minLat, maxLat, minLng, maxLng]
const AREAS = [
  { id: null,         label: "Everywhere",  emoji: "🗺️",  bounds: null },
  { id: "westlands",  label: "Westlands",   emoji: "🏙️",  bounds: [-1.278, -1.255, 36.790, 36.820] },
  { id: "cbd",        label: "CBD",         emoji: "🏢",  bounds: [-1.295, -1.270, 36.810, 36.840] },
  { id: "kilimani",   label: "Kilimani",    emoji: "🌳",  bounds: [-1.300, -1.275, 36.770, 36.800] },
  { id: "parklands",  label: "Parklands",   emoji: "🌿",  bounds: [-1.275, -1.250, 36.810, 36.840] },
  { id: "roysambu",   label: "Roysambu",    emoji: "🔥",  bounds: [-1.240, -1.210, 36.840, 36.880] },
  { id: "lavington",  label: "Lavington",   emoji: "💎",  bounds: [-1.295, -1.265, 36.755, 36.790] },
  { id: "karen",      label: "Karen",       emoji: "🏡",  bounds: [-1.360, -1.310, 36.680, 36.740] },
  { id: "gigiri",     label: "Gigiri",      emoji: "🌺",  bounds: [-1.245, -1.215, 36.790, 36.830] },
  { id: "thika-rd",   label: "Thika Rd",    emoji: "🛣️",  bounds: [-1.255, -1.200, 36.845, 36.900] },
];

export const GenreFilterRibbon = () => {
  const { filters, setGenreFilter, setAreaFilter, setMapBounds } = useAppStore();

  const handleArea = (area) => {
    setAreaFilter(area.id);
    // Also push the bounding box into the store so the map re-queries
    if (area.bounds) {
      setMapBounds({
        minLat: area.bounds[0], maxLat: area.bounds[1],
        minLng: area.bounds[2], maxLng: area.bounds[3],
      });
    }
  };

  return (
    <div
      className="fixed top-0 left-0 right-0 z-30 flex flex-col filter-ribbon-backdrop"
      style={{ paddingTop: "env(safe-area-inset-top, 10px)" }}
    >
      {/* Row 1 — Genre filter */}
      <div className="filter-scroll px-4 pt-2 pb-1 gap-2">
        {GENRES.map((g) => (
          <button
            key={String(g.id)}
            onClick={() => setGenreFilter(g.id)}
            className={"chip " + (filters.genre === g.id ? "active-pink" : "")}
          >
            <span>{g.emoji}</span>
            <span>{g.label}</span>
          </button>
        ))}
      </div>

      {/* Row 2 — Area / location filter */}
      <div className="filter-scroll px-4 pt-1 pb-2 gap-2">
        {AREAS.map((a) => (
          <button
            key={String(a.id)}
            onClick={() => handleArea(a)}
            className={"chip " + (filters.area === a.id ? "active-cyan" : "")}
          >
            <span>{a.emoji}</span>
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
