import React, { useState, useRef, useEffect } from 'react';
import { useAppStore } from '../context/store';
import { useModalAnimation } from '../hooks';
import { vibeAPI, venueAPI } from '../utils/api';
import { RecordingButton } from './RecordingButton';
import { getGenreInfo } from '../utils/helpers';
import gsap from 'gsap';

export const VibeModal = () => {
  const {
    showRecordModal,
    userLocation,
    setShowRecordModal,
    setLoading,
    setError,
  } = useAppStore();

  const { containerRef, contentRef } = useModalAnimation(showRecordModal);

  const [recordedBlob, setRecordedBlob] = useState(null);
  const [audioAnalysis, setAudioAnalysis] = useState(null);
  const [nearbyVenues, setNearbyVenues] = useState([]);
  const [selectedVenue, setSelectedVenue] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const audioRef = useRef(null);

  // Fetch nearby venues
  useEffect(() => {
    if (showRecordModal && userLocation) {
      fetchNearbyVenues();
    }
  }, [showRecordModal, userLocation]);

  const fetchNearbyVenues = async () => {
    try {
      const response = await venueAPI.getNearbyVenues({
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        radiusKm: 2,
        limit: 10,
      });
      setNearbyVenues(response.data || []);
    } catch (error) {
      console.error('Error fetching venues:', error);
    }
  };

  // Handle recording complete
  const handleRecordingComplete = async (blob) => {
    setRecordedBlob(blob);

    // Analyze audio
    const analysis = await analyzeAudio(blob);
    setAudioAnalysis(analysis);

    // Animate confirmation
    if (contentRef.current) {
      gsap.fromTo(
        contentRef.current,
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.4, ease: 'back.out' }
      );
    }
  };

  // Basic audio analysis (placeholder)
  const analyzeAudio = async (blob) => {
    return {
      genre: 'amapiano',
      tempo: 104,
      energyLevel: 7,
      confidence: 0.85,
    };
  };

  // Submit vibe
  const handleSubmit = async () => {
    if (!recordedBlob || !userLocation) {
      setError('Missing recording or location');
      return;
    }

    setIsSubmitting(true);
    setLoading(true);

    try {
      // Convert blob to base64 for API
      const base64 = await blobToBase64(recordedBlob);

      const vibeData = {
        latitude: userLocation.latitude,
        longitude: userLocation.longitude,
        videoUrl: base64,
        venue: selectedVenue,
        energyLevel: audioAnalysis?.energyLevel,
        genre: audioAnalysis?.genre,
      };

      await vibeAPI.createVibe(vibeData);

      // Success animation
      if (contentRef.current) {
        gsap.to(contentRef.current, {
          scale: 0.9,
          opacity: 0,
          duration: 0.3,
          onComplete: () => {
            setShowRecordModal(false);
            resetForm();
          },
        });
      }
    } catch (error) {
      setError('Failed to submit vibe');
      console.error('Submission error:', error);
    } finally {
      setIsSubmitting(false);
      setLoading(false);
    }
  };

  const resetForm = () => {
    setRecordedBlob(null);
    setAudioAnalysis(null);
    setSelectedVenue(null);
    setUploadProgress(0);
  };

  const blobToBase64 = (blob) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  };

  const handleClose = () => {
    setShowRecordModal(false);
    resetForm();
  };

  return (
    <>
      {/* Backdrop */}
      <div
        ref={containerRef}
        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-40 opacity-0"
        onClick={handleClose}
        style={{ pointerEvents: 'none' }}
      />

      {/* Modal */}
      <div
        ref={contentRef}
        className="fixed inset-0 z-50 flex items-end justify-center pb-6 px-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="glass-panel w-full max-w-lg rounded-2xl p-8 space-y-6">
          {/* Header */}
          <div className="flex justify-between items-center">
            <h2 className="text-2xl font-black text-neon-pink neon-glow-pink">
              Record Your Vibe
            </h2>
            <button
              onClick={handleClose}
              className="text-toxic-cyan hover:text-neon-pink transition-colors"
            >
              ✕
            </button>
          </div>

          {/* Recording Section */}
          {!recordedBlob ? (
            <div className="flex flex-col items-center gap-8">
              <RecordingButton onRecordingComplete={handleRecordingComplete} />
            </div>
          ) : (
            <div className="space-y-6">
              {/* Audio Preview */}
              <div className="glass-panel p-4 rounded-lg">
                <audio
                  ref={audioRef}
                  controls
                  src={URL.createObjectURL(recordedBlob)}
                  className="w-full"
                />
              </div>

              {/* Audio Analysis Results */}
              {audioAnalysis && (
                <div className="grid grid-cols-2 gap-4">
                  <div className="glass-panel p-4 rounded-lg">
                    <p className="text-toxic-cyan text-sm font-semibold mb-1">Genre</p>
                    <p className="text-white text-lg font-bold">
                      {getGenreInfo(audioAnalysis.genre).emoji}
                      {' '}
                      {getGenreInfo(audioAnalysis.genre).name}
                    </p>
                  </div>

                  <div className="glass-panel p-4 rounded-lg">
                    <p className="text-toxic-cyan text-sm font-semibold mb-1">Energy</p>
                    <p className="text-white text-lg font-bold">
                      {audioAnalysis.energyLevel}/10 ⚡
                    </p>
                  </div>

                  <div className="glass-panel p-4 rounded-lg">
                    <p className="text-toxic-cyan text-sm font-semibold mb-1">Tempo</p>
                    <p className="text-white text-lg font-bold">
                      {audioAnalysis.tempo} BPM
                    </p>
                  </div>

                  <div className="glass-panel p-4 rounded-lg">
                    <p className="text-toxic-cyan text-sm font-semibold mb-1">Confidence</p>
                    <p className="text-white text-lg font-bold">
                      {Math.round(audioAnalysis.confidence * 100)}%
                    </p>
                  </div>
                </div>
              )}

              {/* Venue Selection */}
              {nearbyVenues.length > 0 && (
                <div className="space-y-3">
                  <p className="text-toxic-cyan font-semibold">Nearby Venues</p>
                  <div className="max-h-40 overflow-y-auto space-y-2">
                    {nearbyVenues.map((venue) => (
                      <button
                        key={venue._id}
                        onClick={() => setSelectedVenue(venue)}
                        className={`
                          w-full px-4 py-2 rounded-lg text-left transition-all
                          ${
                            selectedVenue?._id === venue._id
                              ? 'bg-neon-pink text-black font-bold'
                              : 'glass-panel hover:bg-white/10'
                          }
                        `}
                      >
                        📍 {venue.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Buttons */}
              <div className="flex gap-3 pt-4">
                <button
                  onClick={() => {
                    setRecordedBlob(null);
                    setAudioAnalysis(null);
                  }}
                  className="btn-ghost flex-1"
                  disabled={isSubmitting}
                >
                  Re-record
                </button>

                <button
                  onClick={handleSubmit}
                  disabled={isSubmitting}
                  className="btn-primary flex-1 disabled:opacity-50"
                >
                  {isSubmitting ? 'Posting...' : 'Post Vibe'}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  );
};
