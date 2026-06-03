import React, { useEffect, useRef, useState, useCallback } from 'react';
import { MapContainer, TileLayer, CircleMarker, Marker, Tooltip, useMapEvents, useMap } from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../context/store';
import { useLocationTracking } from '../hooks';
import { vibeAPI, clubAPI, lorePinAPI } from '../utils/api';
import { getGenreInfo } from '../utils/helpers';

const LORE_CAT = {
  'legendary-event':      { color: '#FF2A85', emoji: '🎉' },
  'street-battle':        { color: '#FF9F0A', emoji: '⚔️'  },
  'relationship-drama':   { color: '#FF2A85', emoji: '💔' },
  'cultural-landmark':    { color: '#00F2FE', emoji: '🏛️' },
  'character-development':{ color: '#8A2BE2', emoji: '🎭' },
};
const LORE_DEFAULT = { color: '#00F2FE', emoji: '📍' };

const makeLoreIcon = (cat) => {
  const { color, emoji } = LORE_CAT[cat] || LORE_DEFAULT;
  return L.divIcon({
    className: '', iconSize: [36, 44], iconAnchor: [18, 44],
    html: `<div style="position:relative;width:36px;height:44px;display:flex;flex-direction:column;align-items:center;"><div style="width:34px;height:34px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${color};box-shadow:0 0 10px ${color}99,0 0 24px ${color}55;border:2px solid rgba(255,255,255,0.25);display:flex;align-items:center;justify-content:center;"><span style="transform:rotate(45deg);font-size:14px;line-height:1;">${emoji}</span></div><div style="width:2px;height:10px;background:linear-gradient(to bottom,${color},transparent);border-radius:0 0 2px 2px;margin-top:-1px;"></div></div>`,
  });
};

const USER_ICON = L.divIcon({
  className: '', iconSize: [38, 38], iconAnchor: [19, 19],
  html: `<div style="width:38px;height:38px;border-radius:50%;background:linear-gradient(135deg,#00F2FE,#FF2A85);display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 3px rgba(0,242,254,0.4),0 0 24px rgba(0,242,254,0.55);position:relative;"><svg viewBox="0 0 24 24" fill="white" width="18" height="18"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg><div style="position:absolute;inset:-7px;border-radius:50%;border:2px solid rgba(0,242,254,0.35);animation:user-ping 2.2s ease-out infinite;pointer-events:none;"></div></div>`,
});

function FlyToUser({ location, hasFlewRef }) {
  const map = useMap();
  useEffect(() => {
    if (!location || hasFlewRef.current) return;
    hasFlewRef.current = true;
    map.flyTo([location.latitude, location.longitude], 14, { duration: 1.8, easeLinearity: 0.4 });
  }, [location, map, hasFlewRef]);
  return null;
}

// Watches store.mapBounds — when area filter chip is pressed, flies map to that area
function FlyToArea({ storeBounds, localBoundsRef }) {
  const map = useMap();
  useEffect(() => {
    if (!storeBounds) return;
    const lb = localBoundsRef.current;
    // If bounds came from a map drag they match localBoundsRef — skip
    const isSameDrag = lb &&
      Math.abs(lb.minLat - storeBounds.minLat) < 0.0005 &&
      Math.abs(lb.maxLat - storeBounds.maxLat) < 0.0005;
    if (isSameDrag) return;
    const sw = L.latLng(storeBounds.minLat, storeBounds.minLng);
    const ne = L.latLng(storeBounds.maxLat, storeBounds.maxLng);
    map.flyToBounds(L.latLngBounds(sw, ne), { padding: [24, 24], duration: 1.2, maxZoom: 15 });
  }, [storeBounds, map, localBoundsRef]);
  return null;
}

function MapBoundsWatcher({ onBoundsChange }) {
  useMapEvents({
    moveend: (e) => {
      const b = e.target.getBounds();
      onBoundsChange({ minLat: b.getSouth(), maxLat: b.getNorth(), minLng: b.getWest(), maxLng: b.getEast() });
    },
  });
  return null;
}

const decayFactor = (createdAt) => {
  const ageHrs = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
  if (ageHrs >= 5) return 0;
  if (ageHrs <= 3) return 1;
  return 1 - (ageHrs - 3) / 2;
};

export const InteractiveMap = () => {
  const {
    heatmapData, filters,
    mapBounds: storeBounds,          // ← area filter writes here
    setHeatmapData, setMapBounds,
    clubs, setClubs,
    lorePins, setLorePins,
    setSelectedVenue, setSelectedCluster, setSelectedLorePin, setLoading,
  } = useAppStore();

  const { location }   = useLocationTracking();
  const hasFlewRef     = useRef(false);
  const localBoundsRef = useRef(null); // tracks drag-origin bounds

  // localBounds drives fetches; initialise from store
  const [localBounds, setLocalBounds] = useState(
    storeBounds || { minLat: -1.35, maxLat: -1.2, minLng: 36.7, maxLng: 36.95 }
  );

  // When store bounds change from area-filter, update local bounds so fetches use them
  const prevStoreBoundsRef = useRef(null);
  useEffect(() => {
    if (!storeBounds) return;
    const prev = prevStoreBoundsRef.current;
    const changed = !prev ||
      Math.abs(prev.minLat - storeBounds.minLat) > 0.0005 ||
      Math.abs(prev.minLng - storeBounds.minLng) > 0.0005;
    if (changed) {
      prevStoreBoundsRef.current = storeBounds;
      // Only adopt if this is NOT a drag update (drag updates localBoundsRef first)
      const lb = localBoundsRef.current;
      const isDrag = lb &&
        Math.abs(lb.minLat - storeBounds.minLat) < 0.0005 &&
        Math.abs(lb.maxLat - storeBounds.maxLat) < 0.0005;
      if (!isDrag) setLocalBounds(storeBounds);
    }
  }, [storeBounds]);

  const fetchHeatmap = useCallback(async () => {
    try {
      setLoading(true);
      const res = await vibeAPI.getHeatmap({
        ...localBounds,
        ...(filters.genre ? { genre: filters.genre } : {}),
        ...(filters.area  ? { area:  filters.area  } : {}),
        timeWindow: 18000,
      });
      setHeatmapData(res?.data || []);
    } catch {} finally { setLoading(false); }
  }, [localBounds, filters.genre, filters.area, setHeatmapData, setLoading]);

  const fetchClubs = useCallback(async () => {
    try { const r = await clubAPI.getClubs(localBounds); setClubs(r?.data || []); }
    catch { setClubs([]); }
  }, [localBounds]);

  const fetchLorePins = useCallback(async () => {
    try { const r = await lorePinAPI.getPinsByBounds(localBounds); setLorePins(r?.data || []); }
    catch { setLorePins([]); }
  }, [localBounds]);

  useEffect(() => {
    fetchHeatmap(); fetchClubs(); fetchLorePins();
    const id = setInterval(() => { fetchHeatmap(); fetchClubs(); }, 30_000);
    return () => clearInterval(id);
  }, [fetchHeatmap, fetchClubs, fetchLorePins]);

  const debounceRef = useRef(null);

  // Drag/zoom handler — debounced to avoid fetch storms on fast pan/zoom
  const handleBoundsChange = useCallback((bounds) => {
    localBoundsRef.current = bounds;
    setLocalBounds(bounds);
    setMapBounds(bounds);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setLocalBounds(bounds);
    }, 350);
  }, [setMapBounds]);

  const center = location ? [location.latitude, location.longitude] : [-1.286, 36.817];

  return (
    <MapContainer center={center} zoom={12} className="fixed inset-0 w-full h-full"
      style={{ zIndex: 0 }} zoomControl={false} attributionControl={false}>

      <TileLayer url="https://tile.openstreetmap.org/{z}/{x}/{y}.png" maxZoom={20} opacity={0.30} />
      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png" subdomains="abcd" maxZoom={20} opacity={0.76} />
      <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png" subdomains="abcd" maxZoom={20} opacity={0.68} />

      <MapBoundsWatcher onBoundsChange={handleBoundsChange} />
      <FlyToUser location={location} hasFlewRef={hasFlewRef} />
      <FlyToArea storeBounds={storeBounds} localBoundsRef={localBoundsRef} />

      {location && (
        <Marker position={[location.latitude, location.longitude]}
          icon={USER_ICON} interactive={false} zIndexOffset={1000} />
      )}

      {/* LAYER A: VIBE HEAT BLOBS */}
      {heatmapData.map((cluster, idx) => {
        const info  = getGenreInfo(cluster.dominantGenre);
        const decay = decayFactor(cluster.oldestCreatedAt || Date.now());
        if (decay <= 0) return null;
        const r = Math.max(10, Math.min(58, (cluster.heatIntensity || 10) / 1.6));
        return (
          <React.Fragment key={'heat-' + idx}>
            <CircleMarker center={[cluster.centerLat, cluster.centerLng]} radius={r * 2.3}
              fillColor={info.color} color="transparent" weight={0} fillOpacity={0.07 * decay} interactive={false} />
            <CircleMarker center={[cluster.centerLat, cluster.centerLng]} radius={r * 1.5}
              fillColor={info.color} color={info.color} weight={0.8} opacity={0.22 * decay} fillOpacity={0.13 * decay} interactive={false} />
            <CircleMarker center={[cluster.centerLat, cluster.centerLng]} radius={r}
              fillColor={info.color} color={info.color} weight={decay < 0.4 ? 0.5 : 1.5}
              opacity={decay} fillOpacity={0.58 * decay}
              eventHandlers={{ click: () => setSelectedCluster({ lat: cluster.centerLat, lng: cluster.centerLng, genre: cluster.dominantGenre, vibeCount: cluster.vibeCount, energy: cluster.averageEnergy, bounds: localBounds }) }}>
              <Tooltip direction="top" offset={[0, -(r + 4)]} opacity={0.92} className="leaflet-tooltip-dark">
                <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
                  {info.emoji} {cluster.vibeCount} {cluster.vibeCount === 1 ? 'vibe' : 'vibes'}{decay < 0.6 ? ' · fading' : ''}
                </span>
              </Tooltip>
            </CircleMarker>
          </React.Fragment>
        );
      })}

      {/* LAYER B: CLUB GLOWS */}
      {clubs.map((club) => {
        const i = Math.max(1, club.glowIntensity || 1);
        const r = 8 + i * 1.8;
        const color = i >= 7 ? '#FF2A85' : i >= 4 ? '#A855F7' : '#8A2BE2';
        return (
          <React.Fragment key={'club-' + club._id}>
            <CircleMarker center={[club.latitude, club.longitude]} radius={r * 3.2}
              fillColor={color} color="transparent" weight={0} fillOpacity={0.04 + i * 0.02} interactive={false} />
            <CircleMarker center={[club.latitude, club.longitude]} radius={r * 1.8}
              fillColor={color} color={color} weight={0.8} opacity={0.3} fillOpacity={(0.04 + i * 0.02) * 2.5} interactive={false} />
            <CircleMarker center={[club.latitude, club.longitude]} radius={r}
              fillColor={color} color="rgba(255,255,255,0.6)" weight={1.5} opacity={1} fillOpacity={0.18 + i * 0.06}
              eventHandlers={{ click: () => setSelectedVenue(club) }}>
              <Tooltip direction="top" offset={[0, -(r + 4)]} opacity={0.92} className="leaflet-tooltip-dark">
                <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
                  🪩 {club.name}{i >= 6 ? ' · 🔥' : i >= 4 ? ' · ⚡' : ''}
                </span>
              </Tooltip>
            </CircleMarker>
          </React.Fragment>
        );
      })}

      {/* LAYER C: LORE PINS */}
      {lorePins.map((pin) => (
        <Marker key={'lore-' + pin._id}
          position={[pin.latitude, pin.longitude]}
          icon={makeLoreIcon(pin.category)}
          zIndexOffset={500}
          eventHandlers={{ click: () => setSelectedLorePin(pin) }}>
          <Tooltip direction="top" offset={[0, -44]} opacity={0.92} className="leaflet-tooltip-dark">
            <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
              {(LORE_CAT[pin.category] || LORE_DEFAULT).emoji} {pin.title?.slice(0, 28)}{pin.title?.length > 28 ? '…' : ''}
            </span>
          </Tooltip>
        </Marker>
      ))}
    </MapContainer>
  );
};
