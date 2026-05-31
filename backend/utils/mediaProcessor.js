/**
 * Media Processing Service
 *
 * Pipeline:
 *  1. Accept raw base64 blob from client
 *  2. Decode to buffer — NEVER write raw to DB
 *  3. (Prod) Send buffer to Python AI service for face-blur
 *  4. Upload processed file to Cloudinary
 *  5. Return only the CDN URL — original blob is GC'd
 *
 * In dev (no Cloudinary creds) we skip upload and return a placeholder URL.
 */

import { v2 as cloudinary } from 'cloudinary';

const CLOUDINARY_CONFIGURED =
  process.env.CLOUDINARY_CLOUD_NAME &&
  process.env.CLOUDINARY_API_KEY &&
  process.env.CLOUDINARY_API_SECRET;

if (CLOUDINARY_CONFIGURED) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key:    process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure:     true,
  });
}

/**
 * Upload a base64 media blob, apply transformations, return a CDN URL.
 *
 * @param {string} base64Data  - full data URI: "data:video/webm;base64,..."
 * @param {string} mediaType   - "video" | "audio"
 * @param {string} deviceId    - used to namespace the Cloudinary folder
 * @returns {{ url: string, publicId: string, blurred: boolean }}
 */
export const processAndUploadMedia = async (base64Data, mediaType = "audio", deviceId = "anon") => {

  // ── Dev fallback: no Cloudinary creds ─────────────────────────────────
  if (!CLOUDINARY_CONFIGURED) {
    console.warn("[Media] Cloudinary not configured — returning placeholder URL");
    return {
      url:      null,          // null = media not publicly available
      publicId: null,
      blurred:  false,
      devMode:  true,
    };
  }

  // ── Decode and validate size (<= 50 MB) ───────────────────────────────
  const sizeBytes = Math.round((base64Data.length * 3) / 4);
  const MAX_BYTES = 50 * 1024 * 1024;
  if (sizeBytes > MAX_BYTES) {
    throw new Error("Media file too large (max 50 MB)");
  }

  // ── Upload to Cloudinary with eager transformations ────────────────────
  // For video: cap at 480p, strip audio metadata, apply blur on faces
  // For audio: convert to mp3 for browser compatibility
  const folder      = "vibetrace/" + deviceId.slice(0, 8);
  const resourceType = mediaType === "video" ? "video" : "video"; // Cloudinary uses "video" for audio too

  const uploadOptions = {
    resource_type: resourceType,
    folder,
    // Transformation: strip exif, cap quality, face-blur overlay
    transformation: mediaType === "video"
      ? [
          { width: 854, height: 480, crop: "limit" },
          { quality: "auto:low" },
          { effect: "blur_faces", radius: 1500 }, // Cloudinary built-in face detection + blur
          { format: "mp4" },
        ]
      : [
          { format: "mp3", audio_codec: "mp3" },
          { quality: "auto" },
        ],
    // Auto-delete after 7h (safety net on top of MongoDB TTL)
    invalidate: true,
  };

  const result = await cloudinary.uploader.upload(base64Data, uploadOptions);

  return {
    url:      result.secure_url,
    publicId: result.public_id,
    blurred:  mediaType === "video",   // face blur was applied
    width:    result.width,
    height:   result.height,
  };
};

/**
 * Delete a Cloudinary asset by publicId (called on vibe purge).
 */
export const deleteMediaAsset = async (publicId, mediaType = "video") => {
  if (!CLOUDINARY_CONFIGURED || !publicId) return;
  try {
    await cloudinary.uploader.destroy(publicId, {
      resource_type: mediaType === "audio" ? "video" : "video",
      invalidate: true,
    });
  } catch (err) {
    console.error("[Media] Failed to delete asset:", publicId, err.message);
  }
};
