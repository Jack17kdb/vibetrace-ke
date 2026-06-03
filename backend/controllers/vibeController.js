/**
 * Vibe Controller — uses heatEngine for all heat/decay logic
 */
import Vibe         from '../models/Vibe.js';
import Venue        from '../models/Venue.js';
import Device       from '../models/Device.js';
import ActiveClub   from '../models/ActiveClub.js';
import { asyncHandler, AppError } from '../middleware/errorHandler.js';
import {
  analyzeAudioGenre, calculateEnergyLevel,
  generateAcousticFingerprint, guardAudioQuality,
} from '../utils/audioAnalysis.js';
import { extractVenueFromTranscript, reverseGeocodeLocation, detectAreaFromCoordinates } from '../utils/locationUtils.js';
import { processAndUploadMedia, deleteMediaAsset } from '../utils/mediaProcessor.js';
import { aggregateHeatmap, areaTrendScore } from '../utils/heatEngine.js';

const CLUB_RADIUS_DEG = 0.008;

const ALLOWED_MIME = [
  'data:video/webm','data:video/mp4',
  'data:audio/webm','data:audio/ogg','data:audio/mp4',
];
const isAllowedMedia = (d) => ALLOWED_MIME.some(p => d?.startsWith(p));

// ── POST /vibes ────────────────────────────────────────────────────────────
export const createVibe = asyncHandler(async (req, res) => {
  const { latitude, longitude, videoUrl, voiceTranscript, audioData,
          genre: clientGenre, energyLevel: clientEnergy, mediaType = 'audio' } = req.body;
  const { deviceId } = req;

  if (!latitude || !longitude) throw new AppError('Missing location', 400);
  if (!videoUrl)                throw new AppError('Missing media', 400);
  if (!isAllowedMedia(videoUrl)) throw new AppError('Invalid media format', 400);

  // Silence guard
  if (audioData && Array.isArray(audioData)) {
    const guard = guardAudioQuality(audioData);
    if (!guard.valid) return res.status(422).json({ success: false, message: guard.reason });
  }

  // Audio analysis
  const audioAnalysis = (audioData && Array.isArray(audioData))
    ? analyzeAudioGenre(audioData)
    : { genre: clientGenre || 'other', confidence: 0.5, tempo: 0, energyLevel: clientEnergy || 5 };
  const energyLevel = audioData ? calculateEnergyLevel(audioData) : (clientEnergy || 5);
  const fingerprint = audioData ? generateAcousticFingerprint(audioData) : null;

  // Normalise area from GPS
  const lat = parseFloat(latitude), lng = parseFloat(longitude);
  const area = detectAreaFromCoordinates(lat, lng);

  // Venue resolution
  let venue = null;
  if (voiceTranscript) {
    const ex = extractVenueFromTranscript(voiceTranscript);
    if (ex) {
      const v = await Venue.findOne({ name: new RegExp(ex.name, 'i') });
      venue = v ? { name: v.name, id: v._id } : ex;
    }
  }
  if (!venue) {
    try {
      const geo = await reverseGeocodeLocation(lat, lng);
      if (geo?.type === 'venue') venue = { name: geo.name, id: geo.id };
    } catch {}
  }

  // Upload media
  let mediaUrl = null, publicId = null, isBlurred = false, isPubliclyViewable = false;
  try {
    const processed = await processAndUploadMedia(videoUrl, mediaType, deviceId);
    mediaUrl            = processed.url;
    publicId            = processed.publicId;
    isBlurred           = processed.blurred;
    isPubliclyViewable  = mediaType === 'audio' ? true : processed.blurred;
  } catch (uploadErr) {
    console.error('[Vibe] Upload failed:', uploadErr.message);
    if (mediaType === 'video') throw new AppError('Media processing failed', 503);
  }

  // Shadow-ban
  if (req.shadowBanned) {
    return res.status(201).json({ success: true, data: { id: 'shadow' } });
  }

  const vibe = await Vibe.create({
    deviceId, latitude: lat, longitude: lng, area, venue,
    mediaUrl, mediaPublicId: publicId || null, mediaType,
    isBlurred, isPubliclyViewable,
    voiceTranscript: voiceTranscript || '',
    genre: audioAnalysis.genre, tempo: audioAnalysis.tempo,
    energyLevel, crowdDensity: Math.min(10, Math.floor(energyLevel * 1.2)),
    audioFingerprint: fingerprint,
  });

  // Side effects
  await Device.findOneAndUpdate(
    { deviceId },
    { $inc: { vibeCount: 1, totalUploads: 1 }, lastActive: new Date() },
    { upsert: true, new: true }
  );
  if (venue?.id) {
    await Venue.findByIdAndUpdate(venue.id, { $inc: { currentVibeCount: 1, totalVibesAllTime: 1 } });
  }
  await ActiveClub.updateMany(
    { isActive: true,
      latitude:  { $gte: lat - CLUB_RADIUS_DEG, $lte: lat + CLUB_RADIUS_DEG },
      longitude: { $gte: lng - CLUB_RADIUS_DEG, $lte: lng + CLUB_RADIUS_DEG } },
    { $inc: { currentVibeCount: 1, totalVibesAllTime: 1 } }
  );

  req.app.get('io')?.emit('vibe:new', { latitude: lat, longitude: lng, genre: audioAnalysis.genre, energyLevel, area });

  res.status(201).json({
    success: true,
    message: 'Vibe posted',
    data: { id: vibe._id, venue: venue?.name, genre: audioAnalysis.genre,
            energyLevel, area, mediaUrl: isPubliclyViewable ? mediaUrl : null, expiresAt: vibe.expiresAt },
  });
});

// ── GET /vibes/heatmap ─────────────────────────────────────────────────────
export const getHeatmap = asyncHandler(async (req, res) => {
  const { minLat, maxLat, minLng, maxLng, genre, area, timeWindow = 18000 } = req.query;

  const query = {
    isBanned:  false,
    createdAt: { $gte: new Date(Date.now() - Number(timeWindow) * 1000) },
  };

  if (minLat && maxLat && minLng && maxLng) {
    query.latitude  = { $gte: parseFloat(minLat), $lte: parseFloat(maxLat) };
    query.longitude = { $gte: parseFloat(minLng), $lte: parseFloat(maxLng) };
  }
  if (genre) query.genre = genre;
  if (area && area !== 'null') query.area = area;

  const vibes = await Vibe.find(query)
    .select('latitude longitude energyLevel genre area createdAt')
    .lean();

  const heatmapData = aggregateHeatmap(vibes);

  res.json({
    success: true,
    data: heatmapData,
    meta: { vibeCount: vibes.length, timeWindow: Number(timeWindow), generatedAt: new Date() },
  });
});

// ── GET /vibes/nearby ─────────────────────────────────────────────────────
export const getNearbyVibes = asyncHandler(async (req, res) => {
  const { latitude, longitude, radiusKm = 2, limit = 50, genre } = req.query;
  if (!latitude || !longitude) throw new AppError('Location required', 400);

  const d   = (parseFloat(radiusKm) * 1000) / 111320;
  const lat = parseFloat(latitude), lng = parseFloat(longitude);

  const query = {
    latitude:  { $gte: lat - d, $lte: lat + d },
    longitude: { $gte: lng - d, $lte: lng + d },
    isBanned:  false,
  };
  if (genre) query.genre = genre;

  const vibes = await Vibe.find(query)
    .select('latitude longitude genre energyLevel mediaUrl mediaType isPubliclyViewable venue area createdAt')
    .limit(Number(limit))
    .sort({ createdAt: -1 })
    .lean();

  const sanitized = vibes.map(v => ({ ...v, mediaUrl: v.isPubliclyViewable ? v.mediaUrl : null }));
  res.json({ success: true, data: sanitized, count: sanitized.length });
});

// ── GET /vibes/trending ───────────────────────────────────────────────────
export const getTrendingAreas = asyncHandler(async (req, res) => {
  const since = new Date(Date.now() - 5 * 60 * 60 * 1000);
  const vibes = await Vibe.find({ isBanned: false, createdAt: { $gte: since } })
    .select('area energyLevel createdAt')
    .lean();

  const areas = {};
  vibes.forEach(v => {
    if (!areas[v.area]) areas[v.area] = { area: v.area, vibeCount: 0, totalEnergy: 0, newest: v.createdAt };
    areas[v.area].vibeCount++;
    areas[v.area].totalEnergy += v.energyLevel || 5;
    if (new Date(v.createdAt) > new Date(areas[v.area].newest)) areas[v.area].newest = v.createdAt;
  });

  const trending = Object.values(areas)
    .map(a => ({
      ...a,
      avgEnergy:  Math.round(a.totalEnergy / a.vibeCount),
      trendScore: areaTrendScore(a.vibeCount, Math.round(a.totalEnergy / a.vibeCount), a.newest),
    }))
    .sort((a, b) => b.trendScore - a.trendScore)
    .slice(0, 8);

  res.json({ success: true, data: trending });
});

// ── GET /vibes/venue/:venueId ──────────────────────────────────────────────
export const getVenueVibes = asyncHandler(async (req, res) => {
  const { limit = 20, offset = 0 } = req.query;
  const vibes = await Vibe.find({ 'venue.id': req.params.venueId, isBanned: false })
    .select('genre energyLevel crowdDensity mediaUrl mediaType isPubliclyViewable area createdAt')
    .sort({ createdAt: -1 }).limit(Number(limit)).skip(Number(offset)).lean();
  const sanitized = vibes.map(v => ({ ...v, mediaUrl: v.isPubliclyViewable ? v.mediaUrl : null }));
  res.json({ success: true, data: sanitized });
});
