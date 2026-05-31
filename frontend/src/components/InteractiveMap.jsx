/**
 * InteractiveMap — three distinct visual layers
 *
 * 1. LORE PINS   — fixed teardrop map markers (cyan/amber/pink by category)
 *                  Permanent history. Never decay. Tap → LoreSheet opens.
 *
 * 2. CLUB GLOWS  — layered CircleMarker halos (violet/pink by intensity)
 *                  Admin-managed. Glow scales with real vibe activity.
 *                  Tap → VenueSheet / ClubsSheet opens.
 *
 * 3. VIBE HEAT   — diffuse heat blobs (colour by genre)
 *                  User-posted. Decay 3h→5h then disappear.
 *                  Tap → VibeSwiper opens.
 */
import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  MapContainer, TileLayer, CircleMarker,
  Marker, Tooltip, useMapEvents, useMap,
} from 'react-leaflet';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useAppStore } from '../context/store';
import { useLocationTracking } from '../hooks';
import { vibeAPI, clubAPI, lorePinAPI } from '../utils/api';
import { getGenreInfo } from '../utils/helpers';

// ── Category config for lore pins ─────────────────────────────────────────
const LORE_CATEGORIES = {
  'legendary-event':      { color: '#FF2A85', emoji: '🎉', label: 'Legendary' },
  'street-battle':        { color: '#FF9F0A', emoji: '⚔️',  label: 'Battle'   },
  'relationship-drama':   { color: '#FF2A85', emoji: '💔', label: 'Drama'    },
  'cultural-landmark':    { color: '#00F2FE', emoji: '🏛️', label: 'Landmark' },
  'character-development':{ color: '#8A2BE2', emoji: '🎭', label: 'Story'    },
};
const LORE_DEFAULT = { color: '#00F2FE', emoji: '📍', label: 'Lore' };

// Build a lore pin SVG marker icon
const makeLoreIcon = (cat) => {
  const { color, emoji } = LORE_CATEGORIES[cat] || LORE_DEFAULT;
  return L.divIcon({
    className: '',
    iconSize:  [36, 44],
    iconAnchor:[18, 44],   // tip of the teardrop
    popupAnchor:[0, -44],
    html: `
      <div style="position:relative;width:36px;height:44px;display:flex;flex-direction:column;align-items:center;">
        <!-- teardrop body -->
        <div style="
          width:34px;height:34px;border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);
          background:${color};
          box-shadow:0 0 10px ${color}99,0 0 24px ${color}55;
          border:2px solid rgba(255,255,255,0.25);
          display:flex;align-items:center;justify-content:center;
        ">
          <span style="transform:rotate(45deg);font-size:14px;line-height:1;">${emoji}</span>
        </div>
        <!-- needle tip -->
        <div style="
          width:2px;height:10px;
          background:linear-gradient(to bottom,${color},transparent);
          border-radius:0 0 2px 2px;
          margin-top:-1px;
        "></div>
      </div>`,
  });
};

// ── User location icon ─────────────────────────────────────────────────────
const USER_ICON = L.divIcon({
  className: '',
  iconSize:  [38, 38],
  iconAnchor:[19, 19],
  html: `
    <div style="
      width:38px;height:38px;border-radius:50%;
      background:linear-gradient(135deg,#00F2FE,#FF2A85);
      display:flex;align-items:center;justify-content:center;
      box-shadow:0 0 0 3px rgba(0,242,254,0.4),0 0 24px rgba(0,242,254,0.55);
      position:relative;
    ">
      <svg viewBox="0 0 24 24" fill="white" width="18" height="18">
        <path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/>
      </svg>
      <div style="
        position:absolute;inset:-7px;border-radius:50%;
        border:2px solid rgba(0,242,254,0.35);
        animation:user-ping 2.2s ease-out infinite;
        pointer-events:none;
      "></div>
    </div>`,
});

// ── Fly to user on first GPS fix ──────────────────────────────────────────
function FlyToUser({ location, hasFlewRef }) {
  const map = useMap();
  useEffect(() => {
    if (!location || hasFlewRef.current) return;
    hasFlewRef.current = true;
    map.flyTo([location.latitude, location.longitude], 14, { duration: 1.8, easeLinearity: 0.4 });
  }, [location, map, hasFlewRef]);
  return null;
}

// ── Bounds watcher ────────────────────────────────────────────────────────
function MapBoundsWatcher({ onBoundsChange }) {
  useMapEvents({
    moveend: (e) => {
      const b = e.target.getBounds();
      onBoundsChange({
        minLat: b.getSouth(), maxLat: b.getNorth(),
        minLng: b.getWest(), maxLng: b.getEast(),
      });
    },
  });
  return null;
}

// ── Decay factor (3h full → 5h dead) ─────────────────────────────────────
const decayFactor = (createdAt) => {
  const ageHrs = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
  if (ageHrs >= 5) return 0;
  if (ageHrs <= 3) return 1;
  return 1 - (ageHrs - 3) / 2;
};

// ── Main component ────────────────────────────────────────────────────────
export const InteractiveMap = () => {
  const {
    heatmapData, filters, setHeatmapData, setMapBounds,
    setSelectedVenue, setSelectedCluster, setSelectedLorePin, setLoading,
  } = useAppStore();

  const { location } = useLocationTracking();
  const hasFlewRef   = useRef(false);

  const [localBounds, setLocalBounds] = useState({
    minLat: -1.35, maxLat: -1.2, minLng: 36.7, maxLng: 36.95,
  });
  const [clubs,     setClubs]     = useState([]);
  const [lorePins,  setLorePins]  = useState([]);

  // ── Data fetchers ────────────────────────────────────────────────────────
  const fetchHeatmap = useCallback(async () => {
    try {
      setLoading(true);
      const res = await vibeAPI.getHeatmap({
        ...localBounds,
        genre:      filters.genre,
        area:       filters.area,
        timeWindow: 18000,
      });
      setHeatmapData(res?.data || []);
    } catch {}
    finally { setLoading(false); }
  }, [localBounds, filters, setHeatmapData, setLoading]);

  const fetchClubs = useCallback(async () => {
    try { const res = await clubAPI.getClubs(localBounds); setClubs(res?.data || []); }
    catch { setClubs([]); }
  }, [localBounds]);

  const fetchLorePins = useCallback(async () => {
    try { const res = await lorePinAPI.getPinsByBounds(localBounds); setLorePins(res?.data || []); }
    catch { setLorePins([]); }
  }, [localBounds]);

  useEffect(() => {
    fetchHeatmap(); fetchClubs(); fetchLorePins();
    const id = setInterval(() => { fetchHeatmap(); fetchClubs(); }, 30_000);
    // Lore pins are permanent — no need to poll them
    return () => clearInterval(id);
  }, [fetchHeatmap, fetchClubs, fetchLorePins]);

  const handleBoundsChange = useCallback((bounds) => {
    setLocalBounds(bounds); setMapBounds(bounds);
  }, [setMapBounds]);

  const center = location ? [location.latitude, location.longitude] : [-1.286, 36.817];

  return (
    <MapContainer
      center={center} zoom={12}
      className="fixed inset-0 w-full h-full"
      style={{ zIndex: 0 }}
      zoomControl={false} attributionControl={false}
    >
      {/* ── Tile stack ────────────────────────────────────────────────── */}
      {/* OSM roads — faint so streets show as subtle grey lines */}
      <TileLayer
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        maxZoom={20} opacity={0.30}
      />
      {/* CartoDB dark base — desaturates and darkens */}
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_nolabels/{z}/{x}/{y}{r}.png"
        subdomains="abcd" maxZoom={20} opacity={0.76}
      />
      {/* Street name labels only */}
      <TileLayer
        url="https://{s}.basemaps.cartocdn.com/dark_only_labels/{z}/{x}/{y}{r}.png"
        subdomains="abcd" maxZoom={20} opacity={0.68}
      />

      <MapBoundsWatcher onBoundsChange={handleBoundsChange} />
      <FlyToUser location={location} hasFlewRef={hasFlewRef} />

      {/* ── User location ─────────────────────────────────────────────── */}
      {location && (
        <Marker
          position={[location.latitude, location.longitude]}
          icon={USER_ICON}
          interactive={false}
          zIndexOffset={1000}
        />
      )}

      {/* ══════════════════════════════════════════════════════════════
          LAYER A: VIBE HEAT BLOBS
          Diffuse coloured clusters. Genre-coloured. Decay 3h→5h.
          Tap → VibeSwiper opens with contextual feed for that zone.
          ══════════════════════════════════════════════════════════════ */}
      {heatmapData.map((cluster, idx) => {
        const info  = getGenreInfo(cluster.dominantGenre);
        const decay = decayFactor(cluster.oldestCreatedAt || Date.now());
        if (decay <= 0) return null;

        const radius = Math.max(10, Math.min(58, (cluster.heatIntensity || 10) / 1.6));

        return (
          <React.Fragment key={'heat-' + idx}>
            {/* Outer atmospheric halo */}
            <CircleMarker
              center={[cluster.centerLat, cluster.centerLng]}
              radius={radius * 2.3}
              fillColor={info.color} color="transparent"
              weight={0} fillOpacity={0.07 * decay}
              interactive={false}
            />
            {/* Mid diffuse ring */}
            <CircleMarker
              center={[cluster.centerLat, cluster.centerLng]}
              radius={radius * 1.5}
              fillColor={info.color} color={info.color}
              weight={0.8} opacity={0.22 * decay} fillOpacity={0.13 * decay}
              interactive={false}
            />
            {/* Tappable core blob */}
            <CircleMarker
              center={[cluster.centerLat, cluster.centerLng]}
              radius={radius}
              fillColor={info.color} color={info.color}
              weight={decay < 0.4 ? 0.5 : 1.5}
              opacity={decay} fillOpacity={0.58 * decay}
              eventHandlers={{
                click: () => setSelectedCluster({
                  lat:       cluster.centerLat,
                  lng:       cluster.centerLng,
                  genre:     cluster.dominantGenre,
                  vibeCount: cluster.vibeCount,
                  energy:    cluster.averageEnergy,
                  bounds:    localBounds,
                }),
              }}
            >
              <Tooltip
                direction="top" offset={[0, -(radius + 4)]}
                opacity={0.92} className="leaflet-tooltip-dark"
              >
                <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
                  {info.emoji} {cluster.vibeCount} {cluster.vibeCount === 1 ? 'vibe' : 'vibes'}
                  {decay < 0.6 ? ' · fading' : ''}
                </span>
              </Tooltip>
            </CircleMarker>
          </React.Fragment>
        );
      })}

      {/* ══════════════════════════════════════════════════════════════
          LAYER B: CLUB GLOWS
          Violet/pink halo rings. Admin-managed venues.
          Glow intensity = adminBase + log(vibeCount).
          Low glow when empty — builds up as people post from here.
          Tap → VenueSheet (ClubsSheet detail).
          ══════════════════════════════════════════════════════════════ */}
      {clubs.map((club) => {
        const i     = Math.max(1, club.glowIntensity || 1);
        const r     = 8 + i * 1.8;
        // Colour: low glow = dim violet, high glow = bright pink
        const color = i >= 7 ? '#FF2A85' : i >= 4 ? '#A855F7' : '#8A2BE2';
        const glowOp  = 0.04 + i * 0.020;
        const coreOp  = 0.18 + i * 0.060;

        return (
          <React.Fragment key={'club-' + club._id}>
            {/* Wide soft halo — the "glow" */}
            <CircleMarker
              center={[club.latitude, club.longitude]}
              radius={r * 3.2}
              fillColor={color} color="transparent"
              weight={0} fillOpacity={glowOp}
              interactive={false}
            />
            {/* Mid ring — slightly brighter */}
            <CircleMarker
              center={[club.latitude, club.longitude]}
              radius={r * 1.8}
              fillColor={color} color={color}
              weight={0.8} opacity={0.3} fillOpacity={glowOp * 2.5}
              interactive={false}
            />
            {/* Core — tappable dot with white border */}
            <CircleMarker
              center={[club.latitude, club.longitude]}
              radius={r}
              fillColor={color} color="rgba(255,255,255,0.6)"
              weight={1.5} opacity={1} fillOpacity={coreOp}
              eventHandlers={{ click: () => setSelectedVenue(club) }}
            >
              <Tooltip
                direction="top" offset={[0, -(r + 4)]}
                opacity={0.92} className="leaflet-tooltip-dark"
              >
                <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
                  🪩 {club.name}
                  {i >= 6 ? ' · 🔥' : i >= 4 ? ' · ⚡' : ' · just opened'}
                </span>
              </Tooltip>
            </CircleMarker>
          </React.Fragment>
        );
      })}

      {/* ══════════════════════════════════════════════════════════════
          LAYER C: LORE PINS
          Fixed teardrop markers. Permanent historical records.
          Category-coloured. Never decay.
          Tap → opens LoreSheet scrolled to that pin.
          ══════════════════════════════════════════════════════════════ */}
      {lorePins.map((pin) => {
        const cat  = LORE_CATEGORIES[pin.category] || LORE_DEFAULT;
        const icon = makeLoreIcon(pin.category);

        return (
          <Marker
            key={'lore-' + pin._id}
            position={[pin.latitude, pin.longitude]}
            icon={icon}
            zIndexOffset={500}
            eventHandlers={{
              click: () => setSelectedLorePin(pin),
            }}
          >
            <Tooltip
              direction="top" offset={[0, -44]}
              opacity={0.92} className="leaflet-tooltip-dark"
            >
              <span style={{ fontFamily: 'Syne,sans-serif', fontWeight: 700, fontSize: 11 }}>
                {cat.emoji} {pin.title?.slice(0, 28)}{pin.title?.length > 28 ? '…' : ''}
              </span>
            </Tooltip>
          </Marker>
        );
      })}
    </MapContainer>
  );
};
