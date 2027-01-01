import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Coordinates camera actions (zoom, fit, focus station, focus line) across
 * the Beck SVG schematic, MapLibre geographic view, and split-compare curtain.
 */
export function useMapViewport({ viewMode, layout, panZoom, geoMapRef, reducedMotion }) {
  const [mapZoomPercent, setMapZoomPercent] = useState(100);
  const didInitialFitRef = useRef(false);
  const datasetFitTimerRef = useRef(null);

  // Fit viewport once the initial lazy-loaded dataset populates stations
  useEffect(() => {
    if (didInitialFitRef.current || layout.stations.length === 0) return;
    didInitialFitRef.current = true;
    panZoom.fitToBounds(layout.bounds, false);
  }, [layout.stations.length, layout.bounds, panZoom]);

  useEffect(
    () => () => {
      if (datasetFitTimerRef.current) clearTimeout(datasetFitTimerRef.current);
    },
    []
  );

  const focusStation = useCallback(
    (station, zoomLevel = 2.25) => {
      if (!station) return;
      if (viewMode === 'map') {
        geoMapRef.current?.flyToStation(station);
      } else if (viewMode === 'split') {
        panZoom.zoomToPoint(station.x, station.y, zoomLevel);
        geoMapRef.current?.flyToStation(station);
      } else {
        panZoom.zoomToPoint(station.x, station.y, zoomLevel);
      }
    },
    [viewMode, panZoom, geoMapRef]
  );

  const focusLine = useCallback(
    (lineId, ensureLinesEnabled) => {
      const lineStations = layout.stations.filter((s) => s.activeLineIds.includes(lineId));
      if (lineStations.length === 0) return;

      ensureLinesEnabled?.([lineId]);

      if (viewMode === 'map' || viewMode === 'split') {
        geoMapRef.current?.fitToStations(lineStations);
        if (viewMode === 'map') return;
      }

      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      lineStations.forEach((s) => {
        if (s.x < minX) minX = s.x;
        if (s.y < minY) minY = s.y;
        if (s.x > maxX) maxX = s.x;
        if (s.y > maxY) maxY = s.y;
      });
      panZoom.fitToBounds(
        { minX: minX - 110, minY: minY - 90, maxX: maxX + 110, maxY: maxY + 90 },
        !reducedMotion
      );
    },
    [layout.stations, viewMode, panZoom, geoMapRef, reducedMotion]
  );

  const zoomIn = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.zoomIn();
    if (viewMode !== 'map') panZoom.zoomIn();
  }, [viewMode, panZoom, geoMapRef]);

  const zoomOut = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.zoomOut();
    if (viewMode !== 'map') panZoom.zoomOut();
  }, [viewMode, panZoom, geoMapRef]);

  const fitToNetwork = useCallback(() => {
    if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.fitToNetwork();
    if (viewMode !== 'map') panZoom.fitToBounds(layout.bounds, !reducedMotion);
  }, [viewMode, panZoom, geoMapRef, layout.bounds, reducedMotion]);

  const scheduleFitAfterDatasetLoad = useCallback(() => {
    if (datasetFitTimerRef.current) clearTimeout(datasetFitTimerRef.current);
    datasetFitTimerRef.current = setTimeout(() => {
      if (viewMode === 'map' || viewMode === 'split') geoMapRef.current?.fitToNetwork();
      if (viewMode !== 'map') panZoom.fitToBounds(undefined, !reducedMotion);
    }, 140);
  }, [viewMode, panZoom, geoMapRef, reducedMotion]);

  return {
    zoomPercent: viewMode === 'map' ? mapZoomPercent : panZoom.zoomPercent,
    setMapZoomPercent,
    focusStation,
    focusLine,
    zoomIn,
    zoomOut,
    fitToNetwork,
    scheduleFitAfterDatasetLoad,
  };
}
