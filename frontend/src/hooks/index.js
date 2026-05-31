import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../context/store';
import { watchLocation, stopWatchingLocation, getCurrentLocation } from '../utils/helpers';
import gsap from 'gsap';

/**
 * Hook for tracking user location
 */
export const useLocationTracking = () => {
  const [location, setLocation] = useState(null);
  const [error, setError]       = useState(null);
  const [loading, setLoading]   = useState(true);
  const [hasCentered, setHasCentered] = useState(false);
  const watchIdRef = useRef(null);
  const setUserLocation = useAppStore((state) => state.setUserLocation);
  const setMapBounds    = useAppStore((state) => state.setMapBounds);

  useEffect(() => {
    getCurrentLocation()
      .then((loc) => {
        setLocation(loc);
        setUserLocation(loc);

        // On first fix: push tight bounds so heatmap fetches within ~25km radius
        const DEG = 0.225; // ~25 km
        if (!hasCentered) {
          setMapBounds({
            minLat: loc.latitude  - DEG,
            maxLat: loc.latitude  + DEG,
            minLng: loc.longitude - DEG,
            maxLng: loc.longitude + DEG,
          });
          setHasCentered(true);
        }
        setLoading(false);
      })
      .catch((err) => {
        setError(err.message);
        setLoading(false);
      });

    watchIdRef.current = watchLocation(
      (newLoc) => { setLocation(newLoc); setUserLocation(newLoc); },
      (err)    => { setError(err.message); }
    );

    return () => {
      if (watchIdRef.current) stopWatchingLocation(watchIdRef.current);
    };
  }, [setUserLocation, setMapBounds]);

  return { location, error, loading };
};

/**
 * Hook for GSAP animations
 */
export const useGSAPAnimation = (targets, animation) => {
  const targetRef = useRef(null);

  useEffect(() => {
    if (targetRef.current && animation) {
      animation(targetRef.current);
    }
  }, [animation]);

  return targetRef;
};

/**
 * Hook for pulsing glow animation
 */
export const usePulseAnimation = (ref, color = 'pink', speed = 2) => {
  useEffect(() => {
    if (ref?.current) {
      gsap.to(ref.current, {
        opacity: 0.5,
        duration: speed / 2,
        repeat: -1,
        yoyo: true,
        ease: 'sine.inOut',
      });
    }
  }, [ref, color, speed]);
};

/**
 * Hook for hover animation
 */
export const useHoverAnimation = () => {
  const ref = useRef(null);

  const handleHover = () => {
    if (ref.current) {
      gsap.to(ref.current, {
        scale: 1.05,
        duration: 0.3,
        ease: 'power2.out',
      });
    }
  };

  const handleHoverOut = () => {
    if (ref.current) {
      gsap.to(ref.current, {
        scale: 1,
        duration: 0.3,
        ease: 'power2.out',
      });
    }
  };

  return { ref, handleHover, handleHoverOut };
};

/**
 * Hook for modal animations
 */
export const useModalAnimation = (isOpen) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);

  useEffect(() => {
    if (!containerRef.current || !contentRef.current) return;

    if (isOpen) {
      // Animate in
      gsap.to(containerRef.current, {
        opacity: 1,
        duration: 0.3,
        pointerEvents: 'auto',
      });

      gsap.from(contentRef.current, {
        scale: 0.9,
        opacity: 0,
        y: 50,
        duration: 0.4,
        ease: 'back.out',
      });
    } else {
      // Animate out
      gsap.to(containerRef.current, {
        opacity: 0,
        duration: 0.3,
        pointerEvents: 'none',
      });

      gsap.to(contentRef.current, {
        scale: 0.9,
        opacity: 0,
        y: 50,
        duration: 0.3,
      });
    }
  }, [isOpen]);

  return { containerRef, contentRef };
};

/**
 * Hook for scroll animations
 */
export const useScrollAnimation = (threshold = 0.5) => {
  const ref = useRef(null);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setIsVisible(true);
          observer.unobserve(entry.target);
        }
      },
      { threshold }
    );

    if (ref.current) {
      observer.observe(ref.current);
    }

    return () => observer.disconnect();
  }, [threshold]);

  useEffect(() => {
    if (isVisible && ref.current) {
      gsap.from(ref.current, {
        opacity: 0,
        y: 50,
        duration: 0.6,
        ease: 'power3.out',
      });
    }
  }, [isVisible]);

  return ref;
};

/**
 * Hook for counters/numbers animation
 */
export const useCounterAnimation = (target, duration = 1) => {
  const ref = useRef(null);

  useEffect(() => {
    if (ref.current && typeof target === 'number') {
      gsap.to(ref.current, {
        innerHTML: target,
        duration,
        snap: { innerHTML: 1 },
        ease: 'power2.out',
      });
    }
  }, [target, duration]);

  return ref;
};

/**
 * Hook for keyboard shortcuts
 */
export const useKeyboardShortcut = (key, callback) => {
  useEffect(() => {
    const handleKeyPress = (e) => {
      if (e.key.toLowerCase() === key.toLowerCase()) {
        callback(e);
      }
    };

    window.addEventListener('keydown', handleKeyPress);
    return () => window.removeEventListener('keydown', handleKeyPress);
  }, [key, callback]);
};

/**
 * Hook for window resize
 */
export const useWindowResize = (callback) => {
  useEffect(() => {
    window.addEventListener('resize', callback);
    return () => window.removeEventListener('resize', callback);
  }, [callback]);
};
