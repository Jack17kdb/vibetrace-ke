/**
 * Audio Analysis Utilities
 * Genre detection, energy scoring, silence guard
 */

// ── Genre detection ───────────────────────────────────────────────────────────

export const analyzeAudioGenre = (audioData) => {
  if (!audioData || audioData.length === 0) {
    return { genre: 'other', confidence: 0, tempo: 0, energyLevel: 0 };
  }

  const energy = calculateEnergyLevel(audioData);
  const bass   = extractBassWeight(audioData);

  // Very rough BPM approximation from zero-crossing rate
  const zcr = countZeroCrossings(audioData) / audioData.length;
  const estimatedBPM = Math.round(zcr * 22050 / 2); // at 22kHz half-nyquist

  // Genre heuristics (real app: replace with YAMNet or similar)
  let genre = 'other';
  if (estimatedBPM >= 88 && estimatedBPM <= 112 && bass >= 6) genre = 'amapiano';
  else if (estimatedBPM >= 118 && estimatedBPM <= 142) genre = 'gengetone';
  else if (estimatedBPM >= 68 && estimatedBPM <= 98 && bass < 5) genre = 'reggae';
  else if (estimatedBPM >= 132 && estimatedBPM <= 158) genre = 'riddim';
  else if (estimatedBPM >= 100 && estimatedBPM <= 128) genre = 'afrobeats';

  return { genre, confidence: 0.72, tempo: estimatedBPM, energyLevel: energy };
};

// ── Silence guard ─────────────────────────────────────────────────────────────

/**
 * Returns true when the audio is too quiet to be a real party scene.
 * Threshold: RMS below 800 on a 16-bit signed scale (approx -32 dBFS)
 */
export const isSilent = (audioData, threshold = 800) => {
  if (!audioData || audioData.length === 0) return true;
  const rms = Math.sqrt(
    audioData.reduce((sum, v) => sum + v * v, 0) / audioData.length
  );
  return rms < threshold;
};

/**
 * Full audio guard — returns { valid, reason } so caller can decide.
 * A vibe is rejected if it's silent, or if energy is below 3/10.
 */
export const guardAudioQuality = (audioData) => {
  if (isSilent(audioData)) {
    return { valid: false, reason: 'Audio is too quiet — no crowd detected' };
  }
  const energy = calculateEnergyLevel(audioData);
  if (energy < 3) {
    return { valid: false, reason: 'Energy too low — post somewhere livelier!' };
  }
  return { valid: true, reason: null };
};

// ── Helpers ───────────────────────────────────────────────────────────────────

export const extractBassWeight = (audioFrequencies) => {
  if (!audioFrequencies || audioFrequencies.length === 0) return 0;
  const bassFreqs = audioFrequencies.slice(0, Math.min(50, audioFrequencies.length));
  const weight    = bassFreqs.reduce((a, b) => a + Math.abs(b), 0) / bassFreqs.length;
  return Math.min(10, Math.round((weight / 32768) * 100));
};

export const calculateEnergyLevel = (audioData) => {
  if (!audioData || audioData.length === 0) return 0;
  const rms = Math.sqrt(
    audioData.reduce((sum, val) => sum + val * val, 0) / audioData.length
  );
  return Math.min(10, Math.max(0, Math.round((rms / 32768) * 10)));
};

export const generateAcousticFingerprint = (audioBuffer) => {
  if (!audioBuffer || audioBuffer.length === 0) return null;
  let hash = 0;
  for (let i = 0; i < Math.min(audioBuffer.length, 1000); i++) {
    hash = ((hash << 5) - hash) + audioBuffer[i];
    hash = hash & hash;
  }
  return Math.abs(hash).toString(16);
};

const countZeroCrossings = (samples) => {
  let count = 0;
  for (let i = 1; i < samples.length; i++) {
    if ((samples[i - 1] >= 0) !== (samples[i] >= 0)) count++;
  }
  return count;
};
