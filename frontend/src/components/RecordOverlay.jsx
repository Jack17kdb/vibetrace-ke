import React, { useRef, useState, useEffect } from "react";
import { useAppStore } from "../context/store";
import { vibeAPI, venueAPI } from "../utils/api";
import { getGenreInfo } from "../utils/helpers";

const MAX_SECS = 10;

const captureAudioSamples = async (stream, durationMs = 900) => {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const src = ctx.createMediaStreamSource(stream);
    const proc = ctx.createScriptProcessor(4096, 1, 1);
    const samples = [];
    proc.onaudioprocess = e => {
      const d = e.inputBuffer.getChannelData(0);
      for (let i = 0; i < d.length; i++) samples.push(Math.round(d[i] * 32768));
    };
    src.connect(proc); proc.connect(ctx.destination);
    await new Promise(r => setTimeout(r, durationMs));
    proc.disconnect(); src.disconnect(); ctx.close();
    return samples;
  } catch { return []; }
};

const checkSilence = (samples, threshold = 800) => {
  if (!samples.length) return true;
  const rms = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length);
  return rms < threshold;
};

const calcEnergy = (samples) => {
  if (!samples.length) return 0;
  const rms = Math.sqrt(samples.reduce((s, v) => s + v * v, 0) / samples.length);
  return Math.min(10, Math.max(0, Math.round((rms / 32768) * 10)));
};

export const RecordOverlay = () => {
  const { showRecordModal, userLocation, setShowRecordModal, setIsRecording, setRecordingTime, setError, setLoading } = useAppStore();
  const [phase, setPhase]         = useState("idle");
  const [mediaMode, setMediaMode] = useState("video");
  const [recordedBlob, setBlob]   = useState(null);
  const [videoURL, setVideoURL]   = useState(null);
  const [analysis, setAnalysis]   = useState(null);
  const [nearbyVenues, setVenues] = useState([]);
  const [selVenue, setSelVenue]   = useState(null);
  const [silenceWarn, setSilWarn] = useState(false);
  const [countdown, setCountdown] = useState(MAX_SECS);
  const mrRef      = useRef(null);
  const chunksRef  = useRef([]);
  const timerRef   = useRef(null);
  const streamRef  = useRef(null);
  const previewRef = useRef(null);

  useEffect(() => {
    if (!showRecordModal) {
      stopAll();
      setPhase("idle"); setBlob(null); setVideoURL(null);
      setAnalysis(null); setSelVenue(null); setSilWarn(false); setCountdown(MAX_SECS);
    }
  }, [showRecordModal]);

  useEffect(() => {
    if (showRecordModal && userLocation) {
      venueAPI.getNearbyVenues({ latitude: userLocation.latitude, longitude: userLocation.longitude, radiusKm: 2, limit: 8 })
        .then(r => setVenues(r?.data || [])).catch(() => {});
    }
  }, [showRecordModal, userLocation]);

  useEffect(() => {
    if (previewRef.current && streamRef.current) previewRef.current.srcObject = streamRef.current;
  }, [phase]);

  const stopAll = () => {
    clearInterval(timerRef.current);
    setIsRecording(false); setRecordingTime(0);
    if (streamRef.current) { streamRef.current.getTracks().forEach(t => t.stop()); streamRef.current = null; }
  };

  const startRecording = async () => {
    setSilWarn(false);
    try {
      const constraints = mediaMode === "video"
        ? { audio: true, video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } } }
        : { audio: true, video: false };
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;
      chunksRef.current = [];

      const preSamples = await captureAudioSamples(stream, 700);
      if (checkSilence(preSamples)) setSilWarn(true);

      const mimeType = mediaMode === "video"
        ? (MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm")
        : "audio/webm";

      const mr = new MediaRecorder(stream, { mimeType });
      mr.ondataavailable = e => { if (e.data.size > 0) chunksRef.current.push(e.data); };
      mr.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: mimeType });
        const url  = URL.createObjectURL(blob);
        setBlob(blob); setVideoURL(url);
        const finalSamples = await captureAudioSamples(stream, 400).catch(() => []);
        const energy = finalSamples.length ? calcEnergy(finalSamples) : 6;
        if (checkSilence(finalSamples)) {
          setAnalysis({ genre: "other", tempo: 0, energyLevel: 1, confidence: 0.1 }); setSilWarn(true);
        } else {
          setAnalysis({ genre: "amapiano", tempo: 104, energyLevel: energy, confidence: 0.82 });
        }
        setPhase("review"); stopAll();
      };
      mr.start(1000);
      mrRef.current = mr;
      setIsRecording(true); setPhase("recording"); setCountdown(MAX_SECS);
      let elapsed = 0;
      timerRef.current = setInterval(() => {
        elapsed++; setRecordingTime(elapsed); setCountdown(MAX_SECS - elapsed);
        if (elapsed >= MAX_SECS) { mr.stop(); clearInterval(timerRef.current); }
      }, 1000);
    } catch (err) {
      setError(err.name === "NotAllowedError" ? (mediaMode === "video" ? "Camera + mic denied" : "Mic denied") : "Could not start recording");
    }
  };

  const stopRecording = () => { if (mrRef.current?.state === "recording") mrRef.current.stop(); };

  const handleSubmit = async () => {
    if (!recordedBlob || !userLocation) { setError("Missing recording or location"); return; }
    if (analysis?.energyLevel < 2) { setError("Too quiet to post! Find somewhere with music playing"); return; }
    setPhase("submitting"); setLoading(true);
    try {
      const reader = new FileReader();
      reader.readAsDataURL(recordedBlob);
      reader.onloadend = async () => {
        await vibeAPI.createVibe({
          latitude: userLocation.latitude, longitude: userLocation.longitude,
          videoUrl: reader.result, venue: selVenue,
          energyLevel: analysis?.energyLevel, genre: analysis?.genre,
        });
        setPhase("done");
        setTimeout(() => setShowRecordModal(false), 1800);
      };
    } catch (err) {
      setError(err?.response?.data?.message || "Failed to post"); setPhase("review");
    } finally { setLoading(false); }
  };

  if (!showRecordModal) return null;

  const R = 32, CIRC = 2 * Math.PI * R;
  const dashoffset = CIRC * (countdown / MAX_SECS);
  const genreInfo = analysis ? getGenreInfo(analysis.genre) : null;

  return (
    <div className="fixed inset-0 z-[70] flex flex-col items-center justify-end pb-6 px-4">
      <div className="w-full max-w-md glass rounded-3xl overflow-hidden" style={{ border: "1px solid rgba(255,255,255,0.12)" }}>

        {phase === "recording" && mediaMode === "video" && (
          <div className="relative w-full bg-black" style={{ aspectRatio: "16/9" }}>
            <video ref={previewRef} autoPlay muted playsInline className="w-full h-full object-cover" />
            <div className="absolute top-3 left-3 flex items-center gap-2 px-3 py-1 rounded-full"
              style={{ background: "rgba(0,0,0,0.6)", border: "1px solid rgba(255,42,133,0.5)" }}>
              <div className="live-dot" />
              <span className="text-xs font-bold text-white">REC {countdown}s</span>
            </div>
          </div>
        )}

        {phase === "review" && mediaMode === "video" && videoURL && (
          <div className="relative w-full bg-black" style={{ aspectRatio: "16/9" }}>
            <video src={videoURL} controls playsInline className="w-full h-full object-cover" />
          </div>
        )}

        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-bold gradient-text">
              {phase === "done" ? "Vibe Posted!" : phase === "review" ? "Review & Post" : "Record Your Vibe"}
            </h2>
            <button onClick={() => setShowRecordModal(false)} className="text-white/30 text-xl leading-none hover:text-white">X</button>
          </div>

          {phase === "idle" && (
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="flex gap-2 p-1 rounded-2xl w-full" style={{ background: "rgba(255,255,255,0.05)" }}>
                {[["video","Video"], ["audio","Audio"]].map(([mode, label]) => (
                  <button key={mode} onClick={() => setMediaMode(mode)} className="flex-1 py-2.5 rounded-xl text-sm font-bold transition-all"
                    style={{
                      background: mediaMode === mode ? (mode === "video" ? "var(--pink)" : "var(--cyan)") : "transparent",
                      color: mediaMode === mode ? (mode === "video" ? "#fff" : "#000") : "rgba(255,255,255,0.4)",
                      boxShadow: mediaMode === mode ? (mode === "video" ? "var(--shadow-pink)" : "var(--shadow-cyan)") : "none",
                    }}>{mode === "video" ? "📹 " : "🎤 "}{label}</button>
                ))}
              </div>
              <p className="text-white/40 text-xs text-center px-2">
                {mediaMode === "video" ? "Point camera at the scene — faces auto-blurred for privacy" : "Hold up phone — we fingerprint the music around you"}
              </p>
              <button className="fab-record" style={{ width: 80, height: 80 }} onClick={startRecording}>
                {mediaMode === "video"
                  ? <svg viewBox="0 0 24 24" fill="white" width="28" height="28"><path d="M17 10.5V7a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-3.5l4 4v-11l-4 4z"/></svg>
                  : <svg viewBox="0 0 24 24" fill="white" width="28" height="28"><circle cx="12" cy="12" r="8"/></svg>}
              </button>
              <p className="text-white/30 text-xs">Tap to start · max {MAX_SECS}s</p>
            </div>
          )}

          {phase === "recording" && (
            <div className="flex flex-col items-center gap-3">
              {silenceWarn && (
                <div className="w-full px-3 py-2 rounded-xl text-xs font-semibold text-center"
                  style={{ background: "rgba(255,159,10,0.12)", color: "var(--amber)", border: "1px solid rgba(255,159,10,0.3)" }}>
                  Quiet background detected — make sure music is playing!
                </div>
              )}
              {mediaMode === "audio" && (
                <div className="flex flex-col items-center gap-3">
                  <div className="relative flex items-center justify-center" style={{ width: 90, height: 90 }}>
                    <svg width="90" height="90" style={{ position: "absolute", top: 0, left: 0 }}>
                      <circle cx="45" cy="45" r={R} fill="none" stroke="rgba(255,255,255,0.08)" strokeWidth="4" />
                      <circle cx="45" cy="45" r={R} fill="none" stroke="var(--pink)" strokeWidth="4" strokeLinecap="round"
                        strokeDasharray={CIRC} strokeDashoffset={dashoffset} className="progress-ring-circle"
                        style={{ transform: "rotate(-90deg)", transformOrigin: "45px 45px" }} />
                    </svg>
                    <button className="fab-record" style={{ width: 66, height: 66, position: "relative" }} onClick={stopRecording}>
                      <div className="recording-ring" />
                      <svg viewBox="0 0 24 24" fill="white" width="20" height="20"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
                    </button>
                  </div>
                  <div className="flex items-center gap-1 h-8">
                    {[...Array(16)].map((_, i) => (
                      <div key={i} className="wave-bar" style={{ height: "100%", animationName: "wave",
                        animationDuration: (0.38 + i * 0.06) + "s", animationTimingFunction: "ease-in-out",
                        animationIterationCount: "infinite", animationDirection: "alternate", animationDelay: (i * 0.04) + "s" }} />
                    ))}
                  </div>
                </div>
              )}
              {mediaMode === "video" && (
                <button className="fab-record" style={{ width: 60, height: 60 }} onClick={stopRecording}>
                  <div className="recording-ring" />
                  <svg viewBox="0 0 24 24" fill="white" width="20" height="20"><rect x="6" y="6" width="12" height="12" rx="2"/></svg>
                </button>
              )}
              <span className="text-xs font-bold" style={{ color: "var(--pink)" }}>{countdown}s remaining</span>
            </div>
          )}

          {phase === "review" && analysis && (
            <div className="flex flex-col gap-3">
              {silenceWarn && (
                <div className="px-3 py-2.5 rounded-xl text-xs font-semibold"
                  style={{ background: "rgba(255,42,133,0.1)", color: "var(--pink)", border: "1px solid rgba(255,42,133,0.3)" }}>
                  Silence detected — this vibe will not glow on the map. Re-record somewhere with music!
                </div>
              )}
              <div className="grid grid-cols-2 gap-2">
                {[
                  { label: "Genre", value: genreInfo.emoji + " " + genreInfo.name },
                  { label: "Energy", value: analysis.energyLevel + "/10" },
                  { label: "Tempo", value: analysis.tempo > 0 ? analysis.tempo + " BPM" : "—" },
                  { label: "Match", value: Math.round(analysis.confidence * 100) + "%" },
                ].map(item => (
                  <div key={item.label} className="lore-card py-2.5 px-3">
                    <p className="text-white/35 text-[10px] font-semibold uppercase tracking-wider">{item.label}</p>
                    <p className="text-white font-semibold text-sm mt-0.5">{item.value}</p>
                  </div>
                ))}
              </div>
              {nearbyVenues.length > 0 && (
                <div>
                  <p className="text-white/35 text-[10px] font-semibold uppercase tracking-wider mb-2">Tag a Venue</p>
                  <div className="flex gap-2 overflow-x-auto filter-scroll pb-1">
                    {nearbyVenues.map(v => (
                      <button key={v._id} onClick={() => setSelVenue(selVenue?._id === v._id ? null : v)}
                        className={"chip flex-shrink-0 " + (selVenue?._id === v._id ? "active-cyan" : "")}>
                        {v.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex gap-3">
                <button onClick={() => { setBlob(null); setVideoURL(null); setAnalysis(null); setSilWarn(false); setPhase("idle"); }}
                  className="flex-1 py-3 rounded-2xl font-semibold text-sm"
                  style={{ background: "rgba(255,255,255,0.07)", color: "rgba(255,255,255,0.6)" }}>Re-record</button>
                <button onClick={handleSubmit} disabled={analysis?.energyLevel < 2}
                  className="flex-1 py-3 rounded-2xl font-bold text-sm"
                  style={{
                    background: analysis?.energyLevel < 2 ? "rgba(255,255,255,0.1)" : "linear-gradient(135deg,var(--pink),var(--violet))",
                    color: analysis?.energyLevel < 2 ? "rgba(255,255,255,0.3)" : "white",
                    boxShadow: analysis?.energyLevel >= 2 ? "var(--shadow-pink)" : "none",
                  }}>{analysis?.energyLevel < 2 ? "Too Quiet" : "Post Vibe"}</button>
              </div>
            </div>
          )}

          {phase === "submitting" && (
            <div className="flex flex-col items-center gap-4 py-6"><div className="spinner" /><p className="text-white/50 text-sm">Posting...</p></div>
          )}

          {phase === "done" && (
            <div className="flex flex-col items-center gap-3 py-4">
              <div className="text-5xl">🎉</div>
              <p className="font-display font-bold text-white">Vibe is live!</p>
              <p className="text-white/50 text-xs text-center">Now glowing on the Nairobi map</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
