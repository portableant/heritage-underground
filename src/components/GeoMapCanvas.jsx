import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { maplibregl, getMapLibreStyle, getMapBbox } from '../utils/maplibreSetup.js';
import {
  buildLinesGeoJson,
  buildStationsGeoJson,
  setupNhleMapLayers,
} from './map/geoMapLayers.js';
import { StationTooltip } from './map/StationTooltip.jsx';

/**
 * Full-screen MapLibre GL JS Geographic View mode.
 * Lazily loaded when the user toggles from Harry Beck Schematic -> Geographic MapLibre,
 * synced with all filters, theme, Journey Planner, and StationDrawer inspector.
 */
const GeoMapCanvas = forwardRef(function GeoMapCanvas(
  {
    layout,
    enabledLines,
    hideInactiveLines,
    visibleStationIds,
    selectedStation,
    activeJourney,
    isDark,
    isLoadingData,
    onSelectStation,
    onClearSelection,
    onZoomChange,
    onFetchCurrentBounds,
  },
  ref
) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const styleReadyRef = useRef(false);
  const isDarkRef = useRef(isDark);
  const stationsLookupRef = useRef(new Map());
  const [hoveredStation, setHoveredStation] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [styleLoadedCount, setStyleLoadedCount] = useState(0);

  isDarkRef.current = isDark;
  stationsLookupRef.current = new Map(layout.stations.map((s) => [s.id, s]));

  const fitToStations = (stations = layout.stations, animate = true) => {
    const map = mapRef.current;
    if (!map || !stations || stations.length === 0) return;
    const bounds = new maplibregl.LngLatBounds();
    stations.forEach((s) => bounds.extend([s.lng, s.lat]));
    map.fitBounds(bounds, {
      padding: { top: 96, bottom: 96, left: 360, right: 80 },
      maxZoom: 13,
      duration: animate ? 650 : 0,
    });
  };

  useImperativeHandle(ref, () => ({
    zoomIn: () => mapRef.current?.zoomIn({ duration: 240 }),
    zoomOut: () => mapRef.current?.zoomOut({ duration: 240 }),
    fitToNetwork: () => {
      const visible = layout.stations.filter((s) => visibleStationIds.has(s.id));
      fitToStations(visible.length > 0 ? visible : layout.stations, true);
    },
    fitToStations: (stationsSubset) => {
      if (stationsSubset?.length > 0) fitToStations(stationsSubset, true);
    },
    flyToStation: (station) => {
      if (!station || !mapRef.current) return;
      mapRef.current.flyTo({
        center: [station.lng, station.lat],
        zoom: Math.max(mapRef.current.getZoom(), 11.5),
        duration: 750,
      });
    },
    getCurrentBbox: () => getMapBbox(mapRef.current),
  }));

  useEffect(() => {
    if (!containerRef.current) return undefined;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: getMapLibreStyle(isDarkRef.current),
      center: [-1.45, 52.65],
      zoom: 5.8,
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    mapRef.current = map;

    map.on('style.load', () => {
      styleReadyRef.current = true;
      setupNhleMapLayers(map, isDarkRef.current);
      setStyleLoadedCount((c) => c + 1);
    });

    let lastZoomPct = null;
    map.on('zoom', () => {
      const pct = Math.round((map.getZoom() / 6) * 100);
      if (pct !== lastZoomPct) {
        lastZoomPct = pct;
        onZoomChange?.(pct);
      }
    });

    map.on('mouseenter', 'nhle-stations-dots', () => {
      map.getCanvas().style.cursor = 'pointer';
    });
    map.on('mouseleave', 'nhle-stations-dots', () => {
      map.getCanvas().style.cursor = '';
      setHoveredStation(null);
    });
    map.on('mousemove', 'nhle-stations-dots', (e) => {
      const feat = e.features?.[0];
      if (!feat) return;
      const st = stationsLookupRef.current.get(feat.properties.id);
      if (st) {
        setHoveredStation(st);
        setTooltipPos({ x: e.originalEvent.clientX, y: e.originalEvent.clientY });
      }
    });

    map.on('click', (e) => {
      const hits = map.queryRenderedFeatures(e.point, { layers: ['nhle-stations-dots'] });
      if (hits.length > 0) {
        const st = stationsLookupRef.current.get(hits[0].properties.id);
        if (st) {
          onSelectStation?.(st);
          return;
        }
      }
      onClearSelection?.();
    });

    return () => {
      styleReadyRef.current = false;
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const prevDarkRef = useRef(isDark);
  useEffect(() => {
    if (prevDarkRef.current === isDark) return;
    prevDarkRef.current = isDark;
    const map = mapRef.current;
    if (!map) return;
    styleReadyRef.current = false;
    map.setStyle(getMapLibreStyle(isDark));
  }, [isDark]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    map
      .getSource('nhle-lines')
      ?.setData(buildLinesGeoJson(layout, enabledLines, hideInactiveLines, isDark, activeJourney));
    map
      .getSource('nhle-stations')
      ?.setData(
        buildStationsGeoJson(
          layout,
          visibleStationIds,
          hideInactiveLines,
          selectedStation,
          isDark,
          activeJourney
        )
      );
  }, [
    layout,
    enabledLines,
    hideInactiveLines,
    visibleStationIds,
    selectedStation,
    activeJourney,
    isDark,
    styleLoadedCount,
  ]);

  const prevStationCountRef = useRef(0);
  useEffect(() => {
    if (!styleReadyRef.current || layout.stations.length === 0) return;
    if (prevStationCountRef.current !== layout.stations.length) {
      prevStationCountRef.current = layout.stations.length;
      fitToStations(layout.stations, true);
    }
  }, [layout.stations, styleLoadedCount]);

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-tube-cream dark:bg-tube-slate">
      <div ref={containerRef} className="h-full w-full" aria-label="Geographic MapLibre NHLE map" />

      {onFetchCurrentBounds && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            disabled={isLoadingData}
            onClick={() => {
              const bbox = getMapBbox(mapRef.current);
              if (bbox) onFetchCurrentBounds(bbox);
            }}
            className="focus-ring flex items-center gap-2 rounded-full border border-emerald-300/90 bg-white/95 px-4 py-2 text-xs font-bold text-emerald-900 shadow-chrome backdrop-blur-md transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-700/80 dark:bg-tube-panel/95 dark:text-emerald-200 dark:shadow-chromeDark dark:hover:bg-emerald-950/80"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {isLoadingData ? 'Querying Historic England…' : 'Search NHLE in This Map View'}
          </button>
        </div>
      )}

      <StationTooltip station={hoveredStation} position={tooltipPos} isDark={isDark} />
    </div>
  );
});

export default GeoMapCanvas;
