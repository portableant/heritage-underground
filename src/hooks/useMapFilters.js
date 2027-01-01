import { useState, useMemo, useCallback } from 'react';
import { getLinesForMode, PERIOD_LINES } from '../utils/colours.js';

/**
 * Encapsulates schematic layout mode, line toggles, timeline scrubber state,
 * area/risk/interchange filters, visible station derivation, and live stats.
 */
export function useMapFilters(initialUrl, stations) {
  const [mode, setMode] = useState(() => initialUrl.mode || 'designation');
  const [timelineEraIndex, setTimelineEraIndex] = useState(PERIOD_LINES.length - 1);
  const [timelinePlaying, setTimelinePlaying] = useState(false);

  const [enabledLines, setEnabledLines] = useState(
    () => new Set(getLinesForMode(initialUrl.mode || 'designation').map((l) => l.id))
  );
  const [hideInactiveLines, setHideInactiveLines] = useState(false);
  const [atRiskOnly, setAtRiskOnly] = useState(() => Boolean(initialUrl.risk));
  const [interchangesOnly, setInterchangesOnly] = useState(() => Boolean(initialUrl.hubs));
  const [selectedArea, setSelectedArea] = useState(() => initialUrl.area || 'all');

  const handleModeChange = useCallback((nextMode) => {
    setMode(nextMode);
    setTimelinePlaying(false);
    setTimelineEraIndex(PERIOD_LINES.length - 1);
    setEnabledLines(new Set(getLinesForMode(nextMode).map((l) => l.id)));
  }, []);

  const handleTimelineEraChange = useCallback((nextOrUpdater) => {
    setTimelineEraIndex((prev) => {
      const nextIdx =
        typeof nextOrUpdater === 'function' ? nextOrUpdater(prev) : nextOrUpdater;
      setEnabledLines(new Set(PERIOD_LINES.slice(0, nextIdx + 1).map((p) => p.id)));
      return nextIdx;
    });
  }, []);

  const toggleLine = useCallback((lineId) => {
    setTimelinePlaying(false);
    setEnabledLines((prev) => {
      const next = new Set(prev);
      if (next.has(lineId)) next.delete(lineId);
      else next.add(lineId);
      return next;
    });
  }, []);

  const soloLine = useCallback((lineId) => {
    setTimelinePlaying(false);
    setEnabledLines(new Set([lineId]));
  }, []);

  const enableAllLines = useCallback(() => {
    setTimelinePlaying(false);
    setTimelineEraIndex(PERIOD_LINES.length - 1);
    setEnabledLines(new Set(getLinesForMode(mode).map((l) => l.id)));
  }, [mode]);

  const disableAllLines = useCallback(() => {
    setTimelinePlaying(false);
    setEnabledLines(new Set());
  }, []);

  const ensureLinesEnabled = useCallback((lineIds) => {
    if (!lineIds || lineIds.length === 0) return;
    setEnabledLines((prev) => {
      if (lineIds.some((lid) => prev.has(lid))) return prev;
      const next = new Set(prev);
      lineIds.forEach((lid) => next.add(lid));
      return next;
    });
  }, []);

  const resetFilters = useCallback(() => {
    setSelectedArea('all');
    setAtRiskOnly(false);
    setInterchangesOnly(false);
    setTimelinePlaying(false);
    setTimelineEraIndex(PERIOD_LINES.length - 1);
    setEnabledLines(new Set(getLinesForMode(mode).map((l) => l.id)));
  }, [mode]);

  const visibleStationIds = useMemo(() => {
    const set = new Set();
    stations.forEach((s) => {
      if (!s.activeLineIds.some((lid) => enabledLines.has(lid))) return;
      if (atRiskOnly && !s.atRisk) return;
      if (interchangesOnly && !s.isInterchange) return;
      if (selectedArea !== 'all') {
        const [kind, value] = selectedArea.split(':');
        if (kind === 'region' && s.region !== value) return;
        if (kind === 'county' && s.county !== value) return;
        if (kind === 'district' && s.district !== value) return;
      }
      set.add(s.id);
    });
    return set;
  }, [stations, enabledLines, atRiskOnly, interchangesOnly, selectedArea]);

  const stats = useMemo(() => {
    let interchanges = 0;
    let atRisk = 0;
    stations.forEach((s) => {
      if (!visibleStationIds.has(s.id)) return;
      if (s.isInterchange) interchanges += 1;
      if (s.atRisk) atRisk += 1;
    });
    return {
      visibleStations: visibleStationIds.size,
      totalStations: stations.length,
      interchanges,
      atRisk,
    };
  }, [stations, visibleStationIds]);

  return {
    mode,
    timelineEraIndex,
    timelinePlaying,
    setTimelinePlaying,
    enabledLines,
    hideInactiveLines,
    setHideInactiveLines,
    atRiskOnly,
    setAtRiskOnly,
    interchangesOnly,
    setInterchangesOnly,
    selectedArea,
    setSelectedArea,
    visibleStationIds,
    stats,
    handleModeChange,
    handleTimelineEraChange,
    toggleLine,
    soloLine,
    enableAllLines,
    disableAllLines,
    ensureLinesEnabled,
    resetFilters,
  };
}
