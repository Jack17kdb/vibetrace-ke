/**
 * heatEngine.js  — single source of truth for all glow/heat calculations
 *
 * Used by:
 *  - vibeController  (heatmap aggregation)
 *  - clubRoutes      (glowIntensity on active clubs)
 *  - cleanupJob      (decay check before hard-delete)
 */

const FULL_GLOW_HRS = 3;   // 0-3h → full intensity
const DEAD_HRS      = 5;   // 5h+  → gone

/**
 * Linear decay factor.
 * Returns 1.0 at 0-3h, linearly drops to 0.0 at 5h.
 */
export const decayFactor = (createdAt) => {
  const ageHrs = (Date.now() - new Date(createdAt).getTime()) / 3_600_000;
  if (ageHrs >= DEAD_HRS)        return 0;
  if (ageHrs <= FULL_GLOW_HRS)   return 1;
  return 1 - (ageHrs - FULL_GLOW_HRS) / (DEAD_HRS - FULL_GLOW_HRS);
};

/**
 * Heat intensity for a cluster of vibes.
 * Factors: count, average energy, recency decay.
 * Returns 0-100.
 */
export const clusterHeatIntensity = (vibes) => {
  if (!vibes.length) return 0;
  const totalVibes  = vibes.length;
  const avgEnergy   = vibes.reduce((s, v) => s + (v.energyLevel || 5), 0) / totalVibes;
  const avgDecay    = vibes.reduce((s, v) => s + decayFactor(v.createdAt), 0) / totalVibes;
  // Weighted score: count has highest weight, then energy, then recency
  const raw = (totalVibes * 4) + (avgEnergy * 3) + (avgDecay * 100 * 2);
  return Math.min(100, Math.round(raw));
};

/**
 * Glow intensity for admin-managed clubs.
 * Base set by admin (1-5), boosted by real vibe activity.
 * Returns 1-10.
 */
export const clubGlowIntensity = (adminGlowBase, currentVibeCount) => {
  const base  = Math.max(1, Math.min(5, adminGlowBase || 2));
  const boost = Math.log1p(currentVibeCount || 0) * 1.5;
  return Math.min(10, parseFloat((base + boost).toFixed(2)));
};

/**
 * Area-level heat score for trending endpoint.
 * Returns 0-100.
 */
export const areaTrendScore = (vibeCount, avgEnergy, newestCreatedAt) => {
  const recency = decayFactor(newestCreatedAt);
  return Math.min(100, Math.round((vibeCount * 3 + avgEnergy * 4) * recency));
};

/**
 * Aggregate raw vibe documents into map clusters.
 * @param {Array} vibes  — lean Vibe documents
 * @param {number} gridDeg — grid cell size in degrees (~1.1km at equator)
 */
export const aggregateHeatmap = (vibes, gridDeg = 0.01) => {
  const cells = {};

  vibes.forEach(v => {
    const gx = Math.floor(v.latitude  / gridDeg) * gridDeg;
    const gy = Math.floor(v.longitude / gridDeg) * gridDeg;
    const k  = `${gx.toFixed(4)},${gy.toFixed(4)}`;

    if (!cells[k]) {
      cells[k] = {
        centerLat: parseFloat(gx.toFixed(5)),
        centerLng: parseFloat(gy.toFixed(5)),
        vibeCount:       0,
        totalEnergy:     0,
        genres:          {},
        oldestCreatedAt: v.createdAt,
        newestCreatedAt: v.createdAt,
        area:            v.area || 'other',
      };
    }

    const c = cells[k];
    c.vibeCount++;
    c.totalEnergy += v.energyLevel || 5;
    c.genres[v.genre] = (c.genres[v.genre] || 0) + 1;
    if (new Date(v.createdAt) < new Date(c.oldestCreatedAt)) c.oldestCreatedAt = v.createdAt;
    if (new Date(v.createdAt) > new Date(c.newestCreatedAt)) c.newestCreatedAt = v.createdAt;
  });

  return Object.values(cells)
    .map(c => {
      const avgEnergy    = Math.round(c.totalEnergy / c.vibeCount);
      const dominantGenre= Object.entries(c.genres).sort((a, b) => b[1] - a[1])[0]?.[0] || 'other';
      const heat         = clusterHeatIntensity(
        Array(c.vibeCount).fill({ energyLevel: avgEnergy, createdAt: c.newestCreatedAt })
      );
      const decay        = decayFactor(c.oldestCreatedAt);
      return {
        centerLat:       c.centerLat,
        centerLng:       c.centerLng,
        vibeCount:       c.vibeCount,
        averageEnergy:   avgEnergy,
        dominantGenre,
        heatIntensity:   heat,
        decay,                         // 0.0-1.0 — frontend uses for glow opacity
        area:            c.area,
        oldestCreatedAt: c.oldestCreatedAt,
        newestCreatedAt: c.newestCreatedAt,
      };
    })
    .filter(c => c.decay > 0)          // strip fully dead clusters server-side
    .sort((a, b) => b.heatIntensity - a.heatIntensity);
};
