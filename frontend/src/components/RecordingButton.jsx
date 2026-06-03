import React, { useRef, useEffect, useState } from 'react';
import { useAppStore } from '../context/store';
import gsap from 'gsap';

export const RecordingButton = ({ onRecordingComplete }) => {
  const {
    isRecording,
    recordingTime,
    setIsRecording,
    setRecordingTime,
    setShowRecordModal,
  } = useAppStore();

  const buttonRef = useRef(null);
  const ringRef = useRef(null);
  const waveformRef = useRef(null);
  const [mediaRecorder, setMediaRecorder] = useState(null);
  const recordedChunks = useRef([]);

  const MAX_RECORDING_TIME = 10; // seconds

  // Start recording
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: true,
      });

      const recorder = new MediaRecorder(stream);
      recordedChunks.current = [];

      recorder.ondataavailable = (e) => {
        recordedChunks.current.push(e.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(recordedChunks.current, { type: 'audio/webm' });
        onRecordingComplete?.(blob);
        stream.getTracks().forEach(track => track.stop());
      };

      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);

      // Animate button
      animateRecordingStart();

      // Start timer
      startRecordingTimer();
    } catch (error) {
      console.error('Recording error:', error);
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorder) {
      mediaRecorder.stop();
      setIsRecording(false);
      setRecordingTime(0);
      animateRecordingStop();
    }
  };

  // Recording timer
  const startRecordingTimer = () => {
    let elapsed = 0;

    const timer = setInterval(() => {
      elapsed += 1;
      setRecordingTime(elapsed);

      if (elapsed >= MAX_RECORDING_TIME) {
        clearInterval(timer);
        stopRecording();
      }
    }, 1000);
  };

  // Button animations
  const animateRecordingStart = () => {
    if (buttonRef.current) {
      // Pulse the button
      gsap.to(buttonRef.current, {
        scale: 1.1,
        duration: 0.3,
        ease: 'power2.out',
      });

      // Animate expanding ring
      gsap.fromTo(
        ringRef.current,
        { r: 50, opacity: 1 },
        {
          r: 120,
          opacity: 0,
          duration: 1.5,
          repeat: -1,
          ease: 'power2.out',
        }
      );
    }
  };

  const animateRecordingStop = () => {
    if (buttonRef.current) {
      gsap.to(buttonRef.current, {
        scale: 1,
        duration: 0.3,
        ease: 'power2.out',
      });
    }

    gsap.killTweensOf(ringRef.current);
  };

  // Waveform animation
  useEffect(() => {
    if (isRecording && waveformRef.current) {
      const bars = waveformRef.current.querySelectorAll('.wave-bar');

      bars.forEach((bar, idx) => {
        gsap.to(bar, {
          height: () => Math.random() * 30 + 10,
          duration: 0.1,
          repeat: -1,
          repeatRefresh: true,
          delay: idx * 0.05,
        });
      });
    }
  }, [isRecording]);

  return (
    <div className="flex flex-col items-center gap-4">
      {/* Recording Timer */}
      {isRecording && (
        <div className="glass-panel px-6 py-3 rounded-full animate-pulse-glow">
          <span className="text-neon-pink font-bold text-lg">
            {recordingTime}s / {MAX_RECORDING_TIME}s
          </span>
        </div>
      )}

      {/* Waveform Visualizer */}
      {isRecording && (
        <div
          ref={waveformRef}
          className="flex items-end gap-1 h-12"
        >
          {[...Array(12)].map((_, i) => (
            <div
              key={i}
              className="wave-bar w-1 bg-gradient-to-t from-neon-pink to-toxic-cyan rounded-full"
              style={{ height: '10px' }}
            />
          ))}
        </div>
      )}

      {/* Record Button */}
      <button
        ref={buttonRef}
        onClick={isRecording ? stopRecording : startRecording}
        className={`
          relative w-24 h-24 rounded-full
          flex items-center justify-center
          font-bold text-lg
          transition-all duration-300
          ${
            isRecording
              ? 'bg-gradient-to-br from-red-600 to-red-800'
              : 'bg-gradient-to-br from-neon-pink to-nganya-violet hover:scale-105'
          }
          shadow-lg hover:shadow-neon-pink
        `}
      >
        {/* Expanding ring animation */}
        {isRecording && (
          <svg className="absolute inset-0 w-full h-full">
            <circle
              ref={ringRef}
              cx="48"
              cy="48"
              r="50"
              fill="none"
              stroke="rgba(255, 42, 133, 0.5)"
              strokeWidth="2"
            />
          </svg>
        )}

        {/* Button icon */}
        <div className="relative z-10">
          {isRecording ? (
            <svg
              className="w-6 h-6 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <rect x="6" y="4" width="3" height="16" />
              <rect x="15" y="4" width="3" height="16" />
            </svg>
          ) : (
            <svg
              className="w-8 h-8 text-white"
              fill="currentColor"
              viewBox="0 0 24 24"
            >
              <circle cx="12" cy="12" r="8" />
            </svg>
          )}
        </div>
      </button>

      {/* Info text */}
      <p className="text-sm text-toxic-cyan text-center">
        {isRecording
          ? 'Release to post your vibe'
          : 'Hold to record (max 10s)'}
      </p>
    </div>
  );
};
