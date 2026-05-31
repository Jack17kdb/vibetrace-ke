/**
 * MapLegend — floating bottom-left legend explaining the three map layers.
 * Dismissible. Only shown on first visit.
 */
import React, { useState, useEffect } from 'react';

const ITEMS = [
  { symbol: 'blob',    color: '#FF2A85', label: 'Vibes',  sub: 'People posting now · fades in 5h'  },
  { symbol: 'glow',   color: '#8A2BE2', label: 'Clubs',  sub: 'Admin venues · brighter = more people' },
  { symbol: 'pin',    color: '#00F2FE', label: 'Lore',   sub: 'Permanent Nairobi history pins' },
];

export const MapLegend = () => {
  const [visible, setVisible] = useState(false);
  const [open, setOpen]       = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem('vt-legend-seen');
    if (!seen) { setVisible(true); setOpen(true); }
    else        { setVisible(true); }
  }, []);

  const dismiss = () => {
    setOpen(false);
    localStorage.setItem('vt-legend-seen', '1');
  };

  if (!visible) return null;

  return (
    <div className="fixed left-4 z-30" style={{ bottom: 'calc(80px + env(safe-area-inset-bottom,0px))' }}>
      {open ? (
        <div className="glass rounded-2xl p-3 flex flex-col gap-2 w-52"
          style={{ border: '1px solid rgba(255,255,255,0.1)' }}>
          <div className="flex items-center justify-between mb-1">
            <span className="text-white/50 text-[10px] font-semibold uppercase tracking-wider">Map Legend</span>
            <button onClick={dismiss} className="text-white/30 text-xs leading-none hover:text-white">✕</button>
          </div>
          {ITEMS.map(item => (
            <div key={item.label} className="flex items-center gap-2.5">
              {/* Symbol */}
              <div className="flex-shrink-0 flex items-center justify-center" style={{ width: 22, height: 22 }}>
                {item.symbol === 'blob' && (
                  <div className="rounded-full" style={{
                    width: 18, height: 18, background: item.color,
                    boxShadow: `0 0 8px ${item.color}88`,
                    opacity: 0.85,
                  }} />
                )}
                {item.symbol === 'glow' && (
                  <div className="rounded-full" style={{
                    width: 14, height: 14, background: item.color,
                    boxShadow: `0 0 0 4px ${item.color}33, 0 0 12px ${item.color}55`,
                    border: '1.5px solid rgba(255,255,255,0.4)',
                  }} />
                )}
                {item.symbol === 'pin' && (
                  <div style={{
                    width: 14, height: 14,
                    borderRadius: '50% 50% 50% 0',
                    transform: 'rotate(-45deg)',
                    background: item.color,
                    boxShadow: `0 0 6px ${item.color}88`,
                  }} />
                )}
              </div>
              <div>
                <p className="text-white text-xs font-bold leading-none">{item.label}</p>
                <p className="text-white/35 text-[9px] mt-0.5 leading-tight">{item.sub}</p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <button onClick={() => setOpen(true)}
          className="glass rounded-full flex items-center justify-center"
          style={{ width: 34, height: 34, border: '1px solid rgba(255,255,255,0.12)' }}>
          <span className="text-white/50 text-sm font-bold">?</span>
        </button>
      )}
    </div>
  );
};
