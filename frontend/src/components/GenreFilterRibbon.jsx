import React from 'react';
import { useAppStore } from '../context/store';

const GENRES = [
  { id: null,        label: 'All',       emoji: '🌍' },
  { id: 'amapiano',  label: 'Amapiano',  emoji: '🎹' },
  { id: 'gengetone', label: 'Gengetone', emoji: '🥁' },
  { id: 'afrobeats', label: 'Afrobeats', emoji: '🎤' },
  { id: 'reggae',    label: 'Reggae',    emoji: '🎸' },
  { id: 'riddim',    label: 'Riddim',    emoji: '🎵' },
];

// Nairobi areas — bounds: [minLat, maxLat, minLng, maxLng]
const AREAS = [
  { id: null,        label: 'Everywhere', emoji: '🗺️', bounds: null },
  { id: 'westlands', label: 'Westlands',  emoji: '🏙️', bounds: [-1.278, -1.250, 36.785, 36.825] },
  { id: 'cbd',       label: 'CBD',        emoji: '🏢', bounds: [-1.298, -1.268, 36.808, 36.845] },
  { id: 'kilimani',  label: 'Kilimani',   emoji: '🌳', bounds: [-1.305, -1.272, 36.762, 36.800] },
  { id: 'parklands', label: 'Parklands',  emoji: '🌿', bounds: [-1.278, -1.248, 36.808, 36.845] },
  { id: 'roysambu',  label: 'Roysambu',   emoji: '🔥', bounds: [-1.248, -1.205, 36.838, 36.885] },
  { id: 'lavington', label: 'Lavington',  emoji: '💎', bounds: [-1.298, -1.262, 36.748, 36.792] },
  { id: 'karen',     label: 'Karen',      emoji: '🏡', bounds: [-1.365, -1.308, 36.675, 36.748] },
  { id: 'gigiri',    label: 'Gigiri',     emoji: '🌺', bounds: [-1.248, -1.212, 36.788, 36.832] },
  { id: 'thika-rd',  label: 'Thika Rd',   emoji: '🛣️', bounds: [-1.258, -1.198, 36.842, 36.902] },
];

export const GenreFilterRibbon = () => {
  const { filters, setGenreFilter, setAreaFilter, setMapBounds, userLocation } = useAppStore();

  const handleArea = (area) => {
    setAreaFilter(area.id);

    if (area.bounds) {
      // Push the area bounding box into the store — InteractiveMap watches this
      // and calls map.flyToBounds(), which visually pans + zooms to the area
      setMapBounds({
        minLat: area.bounds[0],
        maxLat: area.bounds[1],
        minLng: area.bounds[2],
        maxLng: area.bounds[3],
      });
    } else {
      // "Everywhere" — reset to ~25km radius around user location
      if (userLocation) {
        const DEG = 0.225;
        setMapBounds({
          minLat: userLocation.latitude  - DEG,
          maxLat: userLocation.latitude  + DEG,
          minLng: userLocation.longitude - DEG,
          maxLng: userLocation.longitude + DEG,
        });
      }
    }
  };

  return (
    <div
      className="fixed top-0 left-0 right-0 z-30 flex flex-col filter-ribbon-backdrop"
      style={{ paddingTop: 'env(safe-area-inset-top, 10px)' }}
    >
      {/* Row 1 — Genre */}
      <div className="filter-scroll px-4 pt-2 pb-1 gap-2">
        {GENRES.map((g) => (
          <button
            key={String(g.id)}
            onClick={() => setGenreFilter(g.id)}
            className={'chip ' + (filters.genre === g.id ? 'active-pink' : '')}
          >
            <span>{g.emoji}</span>
            <span>{g.label}</span>
          </button>
        ))}
      </div>

      {/* Row 2 — Area */}
      <div className="filter-scroll px-4 pt-1 pb-2 gap-2">
        {AREAS.map((a) => (
          <button
            key={String(a.id)}
            onClick={() => handleArea(a)}
            className={'chip ' + (filters.area === a.id ? 'active-cyan' : '')}
          >
            <span>{a.emoji}</span>
            <span>{a.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
};
