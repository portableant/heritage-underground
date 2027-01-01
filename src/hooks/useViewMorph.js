import { useState, useRef, useCallback, useEffect } from 'react';

/**
 * Manages Beck Schematic <-> MapLibre Geographic view switching with a smooth
 * rAF station morph animation (instantly switches when `prefers-reduced-motion` is enabled).
 */
export function useViewMorph(initialView = 'beck', reducedMotion = false) {
  const [viewMode, setViewMode] = useState(initialView);
  const [morphProgress, setMorphProgress] = useState(0);
  const morphRafRef = useRef(null);

  const cancelMorph = useCallback(() => {
    if (morphRafRef.current) {
      cancelAnimationFrame(morphRafRef.current);
      morphRafRef.current = null;
    }
  }, []);

  const handleViewModeChange = useCallback(
    (targetView) => {
      if (targetView === viewMode) return;
      cancelMorph();

      if (reducedMotion || targetView === 'split' || viewMode === 'split') {
        setViewMode(targetView);
        setMorphProgress(0);
        return;
      }

      if (targetView === 'map') {
        const start = performance.now();
        const duration = 340;
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          setMorphProgress(ease);
          if (t < 1) {
            morphRafRef.current = requestAnimationFrame(step);
          } else {
            morphRafRef.current = null;
            setViewMode('map');
            setMorphProgress(0);
          }
        };
        morphRafRef.current = requestAnimationFrame(step);
      } else {
        setViewMode('beck');
        setMorphProgress(1);
        const start = performance.now();
        const duration = 380;
        const step = (now) => {
          const t = Math.min(1, (now - start) / duration);
          const ease = 1 - Math.pow(1 - t, 3);
          setMorphProgress(1 - ease);
          if (t < 1) {
            morphRafRef.current = requestAnimationFrame(step);
          } else {
            morphRafRef.current = null;
            setMorphProgress(0);
          }
        };
        morphRafRef.current = requestAnimationFrame(step);
      }
    },
    [viewMode, reducedMotion, cancelMorph]
  );

  useEffect(() => cancelMorph, [cancelMorph]);

  return { viewMode, morphProgress, handleViewModeChange };
}
