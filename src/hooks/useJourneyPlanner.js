import { useState, useMemo, useCallback } from 'react';
import { planHeritageJourney } from '../utils/journeyPlanner.js';

/**
 * Manages TfL-style Heritage Journey Planner state, route computation,
 * and click-on-map station picking.
 */
export function useJourneyPlanner({ layout, initialUrl, showToast }) {
  const [isOpen, setIsOpen] = useState(() => Boolean(initialUrl.from || initialUrl.to));
  const [fromId, setFromId] = useState(() => initialUrl.from || null);
  const [toId, setToId] = useState(() => initialUrl.to || null);
  const [pickingTarget, setPickingTarget] = useState(null); // 'from' | 'to' | null

  const active = useMemo(() => {
    if (!fromId || !toId || fromId === toId) return null;
    return planHeritageJourney(layout, fromId, toId);
  }, [layout, fromId, toId]);

  const toggleOpen = useCallback(() => {
    setIsOpen((prev) => !prev);
  }, []);

  const togglePickTarget = useCallback((target) => {
    setPickingTarget((prev) => (prev === target ? null : target));
  }, []);

  const cancelPicking = useCallback(() => {
    setPickingTarget(null);
  }, []);

  const swap = useCallback(() => {
    setFromId(toId);
    setToId(fromId);
  }, [fromId, toId]);

  const clear = useCallback(() => {
    setFromId(null);
    setToId(null);
    setPickingTarget(null);
  }, []);

  const startFrom = useCallback(
    (station) => {
      if (!station) return;
      setFromId(station.id);
      setIsOpen(true);
      showToast(`Journey origin set to ${station.shortName || station.name}`);
    },
    [showToast]
  );

  /**
   * If a click-on-map target ('from' | 'to') is active, assigns the clicked
   * station to that endpoint and returns true so the caller skips normal selection.
   */
  const consumeStationPick = useCallback(
    (station) => {
      if (!station || !pickingTarget) return false;
      if (pickingTarget === 'from') {
        setFromId(station.id);
        showToast(`Journey Origin (A) set to ${station.shortName || station.name}`);
      } else {
        setToId(station.id);
        showToast(`Journey Destination (B) set to ${station.shortName || station.name}`);
      }
      setPickingTarget(null);
      setIsOpen(true);
      return true;
    },
    [pickingTarget, showToast]
  );

  return {
    isOpen,
    fromId,
    toId,
    active,
    pickingTarget,
    toggleOpen,
    setFromId,
    setToId,
    togglePickTarget,
    cancelPicking,
    swap,
    clear,
    startFrom,
    consumeStationPick,
  };
}
