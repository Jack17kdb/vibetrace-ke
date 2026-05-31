/**
 * PWAInstallModal
 * Detects the browser's beforeinstallprompt event and shows a
 * branded bottom sheet prompting the user to add VibeTrace to their home screen.
 * - Shows once per session (dismissed = gone until next visit)
 * - Detects iOS separately (no beforeinstallprompt on Safari)
 * - Never shown again after the user installs
 */
import React, { useState, useEffect, useRef } from 'react';

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream;

const isInStandaloneMode = () =>
  window.matchMedia('(display-mode: standalone)').matches ||
  window.navigator.standalone === true;

export const PWAInstallModal = () => {
  const [show, setShow]       = useState(false);
  const [isIos, setIsIos]     = useState(false);
  const [installing, setInst] = useState(false);
  const deferredPrompt        = useRef(null);

  useEffect(() => {
    // Already installed — never show
    if (isInStandaloneMode()) return;

    // iOS — show manual instructions after 3s
    if (isIOS()) {
      const dismissed = sessionStorage.getItem('vt-pwa-dismissed');
      if (!dismissed) setTimeout(() => { setIsIos(true); setShow(true); }, 3000);
      return;
    }

    // Android / Chrome — wait for native prompt
    const handler = (e) => {
      e.preventDefault();
      deferredPrompt.current = e;
      const dismissed = sessionStorage.getItem('vt-pwa-dismissed');
      if (!dismissed) setTimeout(() => setShow(true), 2500);
    };
    window.addEventListener('beforeinstallprompt', handler);

    // Already installed event
    window.addEventListener('appinstalled', () => setShow(false));

    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (isIos) { dismiss(); return; }
    if (!deferredPrompt.current) return;
    setInst(true);
    try {
      deferredPrompt.current.prompt();
      const { outcome } = await deferredPrompt.current.userChoice;
      if (outcome === 'accepted') {
        setShow(false);
        deferredPrompt.current = null;
      }
    } catch {}
    setInst(false);
  };

  const dismiss = () => {
    setShow(false);
    sessionStorage.setItem('vt-pwa-dismissed', '1');
  };

  if (!show) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[95]"
        style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(6px)' }}
        onClick={dismiss}
      />

      {/* Modal sheet */}
      <div
        className="fixed left-0 right-0 z-[96] mx-auto max-w-sm px-4"
        style={{ bottom: 'calc(24px + env(safe-area-inset-bottom,0px))' }}
      >
        <div
          className="rounded-3xl p-6 flex flex-col gap-4"
          style={{
            background: 'linear-gradient(145deg, #111117 0%, #16161E 100%)',
            border: '1px solid rgba(255,255,255,0.12)',
            boxShadow: '0 24px 80px rgba(0,0,0,0.7), 0 0 0 1px rgba(255,42,133,0.15)',
          }}
        >
          {/* App icon + name */}
          <div className="flex items-center gap-4">
            <div
              className="flex-shrink-0 flex items-center justify-center rounded-2xl"
              style={{
                width: 60, height: 60,
                background: 'linear-gradient(135deg,#FF2A85,#8A2BE2)',
                boxShadow: '0 0 24px rgba(255,42,133,0.5)',
              }}
            >
              {/* Mini logo */}
              <svg viewBox="0 0 40 40" width="36" height="36">
                <circle cx="20" cy="20" r="16" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1.5"/>
                <circle cx="20" cy="20" r="10" fill="none" stroke="rgba(0,242,254,0.6)" strokeWidth="1.5"/>
                <circle cx="20" cy="20" r="5" fill="#00F2FE"/>
              </svg>
            </div>
            <div>
              <h3 className="font-display text-xl font-bold text-white">VibeTrace KE</h3>
              <p className="text-white/40 text-xs mt-0.5">vibetrace.ke</p>
            </div>
            <button onClick={dismiss} className="ml-auto text-white/25 hover:text-white text-xl leading-none">✕</button>
          </div>

          {/* Value prop */}
          <p className="text-white/65 text-sm leading-relaxed">
            Add to your home screen for instant access to Nairobi's live party map — no browser bar, no loading screens, full-screen vibes.
          </p>

          {/* Feature chips */}
          <div className="flex flex-wrap gap-2">
            {['🗺️ Live map', '📍 Offline ready', '🔔 Instant access', '⚡ Faster'].map(f => (
              <span key={f} className="chip text-xs" style={{ color: 'rgba(255,255,255,0.6)' }}>{f}</span>
            ))}
          </div>

          {/* iOS instructions */}
          {isIos && (
            <div
              className="rounded-2xl p-3 text-xs text-white/60 leading-relaxed"
              style={{ background: 'rgba(0,242,254,0.07)', border: '1px solid rgba(0,242,254,0.2)' }}
            >
              Tap <span className="font-bold text-toxic-cyan">Share</span> at the bottom of Safari, then
              tap <span className="font-bold text-toxic-cyan">"Add to Home Screen"</span> and hit <span className="font-bold text-toxic-cyan">Add</span>.
            </div>
          )}

          {/* Action buttons */}
          <div className="flex gap-3 mt-1">
            <button
              onClick={dismiss}
              className="flex-1 py-3 rounded-2xl font-semibold text-sm"
              style={{ background: 'rgba(255,255,255,0.07)', color: 'rgba(255,255,255,0.55)' }}
            >
              Not now
            </button>
            <button
              onClick={handleInstall}
              disabled={installing}
              className="flex-1 py-3 rounded-2xl font-bold text-sm text-white"
              style={{
                background: 'linear-gradient(135deg,var(--pink),var(--violet))',
                boxShadow: 'var(--shadow-pink)',
                opacity: installing ? 0.7 : 1,
              }}
            >
              {isIos ? 'Got it 👍' : installing ? 'Installing…' : 'Add to Home Screen'}
            </button>
          </div>
        </div>
      </div>
    </>
  );
};
