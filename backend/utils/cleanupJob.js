/**
 * TTL Cleanup Job  — runs every 15 min
 * 3h → marks isFading=true
 * 5h → deletes Cloudinary asset, nulls mediaUrl, then hard-deletes doc
 */
import Vibe from '../models/Vibe.js';
import { deleteMediaAsset } from './mediaProcessor.js';

const THREE_HRS = 3 * 60 * 60 * 1000;
const FIVE_HRS  = 5 * 60 * 60 * 1000;

export const startCleanupJob = () => {
  console.log('[Cleanup] TTL job started — runs every 15 min');
  _run();
  setInterval(_run, 15 * 60 * 1000);
};

const _run = async () => {
  const now = Date.now();
  try {
    // Mark fading
    await Vibe.updateMany(
      { createdAt: { $lte: new Date(now - THREE_HRS) }, isFading: { $ne: true } },
      { $set: { isFading: true } }
    );

    // Delete Cloudinary assets for expired vibes
    const expired = await Vibe.find({
      createdAt:     { $lte: new Date(now - FIVE_HRS) },
      mediaPublicId: { $exists: true, $ne: null },
      mediaDeleted:  { $ne: true },
    }).select('mediaPublicId mediaType').lean();

    if (expired.length) {
      console.log(`[Cleanup] Purging media for ${expired.length} expired vibes`);
      await Promise.allSettled(
        expired.map(async v => {
          await deleteMediaAsset(v.mediaPublicId, v.mediaType);
          await Vibe.findByIdAndUpdate(v._id, {
            $set:   { mediaDeleted: true, mediaUrl: null },
            $unset: { mediaPublicId: '' },
          });
        })
      );
    }

    // Hard-delete expired docs (belt+suspenders over MongoDB TTL index)
    const { deletedCount } = await Vibe.deleteMany({
      createdAt:    { $lte: new Date(now - FIVE_HRS) },
      mediaDeleted: true,
    });
    if (deletedCount) console.log(`[Cleanup] Hard-deleted ${deletedCount} vibes`);

  } catch (err) {
    console.error('[Cleanup] Error:', err.message);
  }
};
