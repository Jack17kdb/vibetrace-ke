import React, { useState, useEffect } from 'react';
import { useAppStore } from '../context/store';
import { lorePinAPI } from '../utils/api';
import { formatTimeAgo } from '../utils/helpers';
import gsap from 'gsap';

export const LorePinPanel = ({ lorePin, onClose }) => {
  const [votes, setVotes] = useState(lorePin?.votes || 0);
  const [hasVoted, setHasVoted] = useState(false);
  const [isFlagged, setIsFlagged] = useState(false);
  const panelRef = React.useRef(null);

  // Animate panel in
  useEffect(() => {
    if (panelRef.current) {
      gsap.from(panelRef.current, {
        x: 400,
        opacity: 0,
        duration: 0.4,
        ease: 'power2.out',
      });
    }
  }, [lorePin]);

  const handleVote = async () => {
    try {
      await lorePinAPI.voteLorePin(lorePin._id);
      setVotes((prev) => prev + 1);
      setHasVoted(true);

      // Animate vote counter
      if (panelRef.current) {
        gsap.fromTo(
          '.vote-count',
          { scale: 1 },
          { scale: 1.2, duration: 0.3, yoyo: true, repeat: 1 }
        );
      }
    } catch (error) {
      console.error('Vote error:', error);
    }
  };

  const handleFlag = async () => {
    try {
      await lorePinAPI.flagLorePin(lorePin._id, 'user_reported');
      setIsFlagged(true);
    } catch (error) {
      console.error('Flag error:', error);
    }
  };

  const getCategoryIcon = (category) => {
    const icons = {
      'street-battle': '⚔️',
      'legendary-event': '🎉',
      'character-development': '🎭',
      'relationship-drama': '💔',
      'cultural-landmark': '🏛️',
    };
    return icons[category] || '📍';
  };

  const getCategoryColor = (category) => {
    const colors = {
      'street-battle': 'border-warning-amber',
      'legendary-event': 'border-neon-pink',
      'character-development': 'border-nganya-violet',
      'relationship-drama': 'border-neon-pink',
      'cultural-landmark': 'border-toxic-cyan',
    };
    return colors[category] || 'border-toxic-cyan';
  };

  return (
    <div
      ref={panelRef}
      className={`
        absolute right-6 bottom-6 glass-panel rounded-2xl p-6 
        max-w-md border-2 ${getCategoryColor(lorePin.category)}
        shadow-2xl
      `}
    >
      {/* Close button */}
      <button
        onClick={onClose}
        className="absolute top-4 right-4 text-toxic-cyan hover:text-neon-pink transition-colors"
      >
        ✕
      </button>

      {/* Category and timestamp */}
      <div className="flex items-center gap-2 mb-3">
        <span className="text-2xl">{getCategoryIcon(lorePin.category)}</span>
        <div className="flex-1">
          <p className="text-toxic-cyan text-xs font-semibold uppercase">
            {lorePin.category.replace('-', ' ')}
          </p>
          <p className="text-white/60 text-xs">{formatTimeAgo(lorePin.createdAt)}</p>
        </div>
      </div>

      {/* Title */}
      <h3 className="text-lg font-black text-neon-pink neon-glow-pink mb-3">
        {lorePin.title}
      </h3>

      {/* Narrative */}
      <div className="bg-black/30 rounded-lg p-4 mb-4 max-h-48 overflow-y-auto">
        <p className="text-white/80 text-sm leading-relaxed">
          {lorePin.isRedacted ? lorePin.narrativeRedacted : lorePin.narrative}
        </p>
        {lorePin.isRedacted && (
          <p className="text-warning-amber text-xs mt-2 italic">
            ⓘ Names and personal info have been anonymized
          </p>
        )}
      </div>

      {/* Location info */}
      {lorePin.venue && (
        <div className="glass-panel p-3 rounded-lg mb-4">
          <p className="text-toxic-cyan text-xs font-semibold mb-1">Location</p>
          <p className="text-white font-bold">{lorePin.venue.name}</p>
        </div>
      )}

      {/* Tags */}
      {lorePin.tags && lorePin.tags.length > 0 && (
        <div className="flex flex-wrap gap-2 mb-4">
          {lorePin.tags.map((tag) => (
            <span
              key={tag}
              className="text-xs px-2 py-1 bg-nganya-violet/30 text-toxic-cyan rounded-full"
            >
              #{tag}
            </span>
          ))}
        </div>
      )}

      {/* Actions */}
      <div className="flex gap-3">
        <button
          onClick={handleVote}
          disabled={hasVoted}
          className={`
            flex-1 px-4 py-2 rounded-lg font-semibold transition-all
            ${
              hasVoted
                ? 'bg-neon-pink/50 text-black'
                : 'bg-neon-pink text-black hover:scale-105'
            }
          `}
        >
          <span className="vote-count">{votes}</span> 👍
        </button>

        <button
          onClick={handleFlag}
          disabled={isFlagged}
          className={`
            flex-1 px-4 py-2 rounded-lg font-semibold transition-all
            ${
              isFlagged
                ? 'bg-warning-amber/50 text-black'
                : 'bg-warning-amber text-black hover:scale-105'
            }
          `}
        >
          {isFlagged ? '🚩 Flagged' : '🚩 Flag'}
        </button>
      </div>

      {/* Media */}
      {lorePin.mediaUrls && lorePin.mediaUrls.length > 0 && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          {lorePin.mediaUrls.map((url, idx) => (
            <img
              key={idx}
              src={url}
              alt={`Media ${idx + 1}`}
              className="rounded-lg object-cover w-full h-24 cursor-pointer hover:opacity-80"
            />
          ))}
        </div>
      )}
    </div>
  );
};

/**
 * Lore Pin List Component
 */
export const LorePinList = ({ category, limit = 10 }) => {
  const [lorePins, setLorePins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedPin, setSelectedPin] = useState(null);

  useEffect(() => {
    fetchLorePins();
  }, [category]);

  const fetchLorePins = async () => {
    try {
      setLoading(true);
      const response = await lorePinAPI.getLorePinsByCategory(category || 'all', {
        limit,
      });
      setLorePins(response.data || []);
    } catch (error) {
      console.error('Error fetching lore pins:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-3">
        {[...Array(3)].map((_, i) => (
          <div key={i} className="glass-panel p-4 rounded-lg animate-pulse" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {lorePins.map((pin) => (
        <button
          key={pin._id}
          onClick={() => setSelectedPin(pin)}
          className="glass-panel-hover w-full p-4 rounded-lg text-left"
        >
          <div className="flex gap-3">
            <span className="text-2xl flex-shrink-0">📍</span>
            <div className="flex-1 min-w-0">
              <h4 className="text-neon-pink font-bold truncate">{pin.title}</h4>
              <p className="text-white/60 text-sm truncate">{pin.narrative}</p>
              <div className="flex gap-2 mt-2">
                <span className="text-toxic-cyan text-xs">👍 {pin.votes}</span>
                <span className="text-white/40 text-xs">
                  {formatTimeAgo(pin.createdAt)}
                </span>
              </div>
            </div>
          </div>
        </button>
      ))}

      {selectedPin && (
        <LorePinPanel
          lorePin={selectedPin}
          onClose={() => setSelectedPin(null)}
        />
      )}
    </div>
  );
};
