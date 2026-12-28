import React, { useEffect, useRef, useState, useImperativeHandle, forwardRef } from 'react';
import { maplibregl } from '../utils/maplibreSetup.js';
import { AlertTriangle } from 'lucide-react';
import { getLineColor, LINE_LOOKUP } from '../utils/colours.js';

const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

function buildLinesGeoJson(layout, enabledLines, hideInactiveLines, isDark, activeJourney) {
  const features = [];
  const hasJourney = Boolean(activeJourney && activeJourney.legs?.length > 0);

  layout.lines.forEach((line) => {
    const isEnabled = enabledLines.has(line.id);
    if (!isEnabled && hideInactiveLines) return;
    const coords = (line.stationIds || [])
      .map((sid) => layout.stations.find((s) => s.id === sid))
      .filter(Boolean)
      .map((s) => [s.lng, s.lat]);
    if (coords.length < 2) return;

    const inJourney = hasJourney && activeJourney.lineIds.has(line.id);
    features.push({
      type: 'Feature',
      properties: {
        id: line.id,
        name: line.name,
        color: getLineColor(line.id, isDark),
        opacity: !isEnabled ? 0.14 : hasJourney ? (inJourney ? 0.95 : 0.18) : 0.88,
        width: inJourney ? 5.5 : 3.8,
      },
      geometry: {
        type: 'LineString',
        coordinates: coords,
      },
    });
  });

  // Add highlighted active journey legs on top
  if (hasJourney) {
    activeJourney.legPolylines.forEach((leg, idx) => {
      if (leg.stations.length < 2) return;
      features.push({
        type: 'Feature',
        properties: {
          id: `journey-${idx}`,
          name: 'Planned Journey',
          color: getLineColor(leg.lineId, isDark),
          opacity: 1,
          width: 7,
          isJourney: true,
        },
        geometry: {
          type: 'LineString',
          coordinates: leg.stations.map((s) => [s.lng, s.lat]),
        },
      });
    });
  }

  return { type: 'FeatureCollection', features };
}

function buildStationsGeoJson(
  layout,
  visibleStationIds,
  hideInactiveLines,
  selectedStation,
  isDark,
  activeJourney
) {
  const hasJourney = Boolean(activeJourney && activeJourney.stationIds?.size > 0);
  const features = [];

  layout.stations.forEach((s) => {
    const isVisible = visibleStationIds.has(s.id);
    if (!isVisible && hideInactiveLines) return;
    const inJourney = hasJourney && activeJourney.stationIds.has(s.id);
    const isSelected = selectedStation?.id === s.id;

    features.push({
      type: 'Feature',
      properties: {
        id: s.id,
        name: s.shortName || s.name,
        listEntry: s.listEntry,
        color: getLineColor(s.primaryLineId, isDark),
        isInterchange: s.isInterchange ? 1 : 0,
        atRisk: s.atRisk && isVisible ? 1 : 0,
        isSelected: isSelected ? 1 : 0,
        inJourney: inJourney ? 1 : 0,
        opacity: !isVisible ? 0.18 : hasJourney && !inJourney ? 0.28 : 1,
      },
      geometry: {
        type: 'Point',
        coordinates: [s.lng, s.lat],
      },
    });
  });

  return { type: 'FeatureCollection', features };
}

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
  const stationsLookupRef = useRef(new Map());
  const [hoveredStation, setHoveredStation] = useState(null);
  const [tooltipPos, setTooltipPos] = useState({ x: 0, y: 0 });
  const [styleLoadedCount, setStyleLoadedCount] = useState(0);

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
    flyToStation: (station) => {
      if (!station || !mapRef.current) return;
      mapRef.current.flyTo({
        center: [station.lng, station.lat],
        zoom: Math.max(mapRef.current.getZoom(), 11.5),
        duration: 750,
      });
    },
    getCurrentBbox: () => {
      const map = mapRef.current;
      if (!map) return null;
      const b = map.getBounds();
      return [
        Number(b.getWest().toFixed(5)),
        Number(b.getSouth().toFixed(5)),
        Number(b.getEast().toFixed(5)),
        Number(b.getNorth().toFixed(5)),
      ];
    },
  }));

  // Initialize MapLibre instance
  useEffect(() => {
    if (!containerRef.current) return undefined;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: isDark ? DARK_STYLE : LIGHT_STYLE,
      center: [-1.45, 52.65],
      zoom: 5.8,
      attributionControl: false,
    });
    map.addControl(new maplibregl.AttributionControl({ compact: true }), 'bottom-left');
    mapRef.current = map;

    const setupLayers = () => {
      styleReadyRef.current = true;
      if (!map.getSource('nhle-lines')) {
        map.addSource('nhle-lines', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }
      if (!map.getSource('nhle-stations')) {
        map.addSource('nhle-stations', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
      }

      if (!map.getLayer('nhle-lines-casing')) {
        map.addLayer({
          id: 'nhle-lines-casing',
          type: 'line',
          source: 'nhle-lines',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': isDark ? '#0B1220' : '#FAF8F3',
            'line-width': ['+', ['get', 'width'], 3],
            'line-opacity': ['get', 'opacity'],
          },
        });
      }

      if (!map.getLayer('nhle-lines-stroke')) {
        map.addLayer({
          id: 'nhle-lines-stroke',
          type: 'line',
          source: 'nhle-lines',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': ['get', 'color'],
            'line-width': ['get', 'width'],
            'line-opacity': ['get', 'opacity'],
          },
        });
      }

      // Heritage at Risk pulsing halo
      if (!map.getLayer('nhle-stations-risk')) {
        map.addLayer({
          id: 'nhle-stations-risk',
          type: 'circle',
          source: 'nhle-stations',
          filter: ['==', ['get', 'atRisk'], 1],
          paint: {
            'circle-radius': ['case', ['==', ['get', 'isInterchange'], 1], 14, 11],
            'circle-color': 'rgba(239, 68, 68, 0.22)',
            'circle-stroke-color': '#DC2626',
            'circle-stroke-width': 2,
          },
        });
      }

      // Selected beacon ring
      if (!map.getLayer('nhle-stations-selected')) {
        map.addLayer({
          id: 'nhle-stations-selected',
          type: 'circle',
          source: 'nhle-stations',
          filter: ['==', ['get', 'isSelected'], 1],
          paint: {
            'circle-radius': 16,
            'circle-color': 'rgba(14, 165, 233, 0.16)',
            'circle-stroke-color': isDark ? '#38BDF8' : '#003688',
            'circle-stroke-width': 2.5,
          },
        });
      }

      // Station circles & interchange roundels
      if (!map.getLayer('nhle-stations-dots')) {
        map.addLayer({
          id: 'nhle-stations-dots',
          type: 'circle',
          source: 'nhle-stations',
          paint: {
            'circle-radius': ['case', ['==', ['get', 'isInterchange'], 1], 7.5, 5.5],
            'circle-color': isDark ? '#0B1220' : '#FFFFFF',
            'circle-stroke-color': [
              'case',
              ['==', ['get', 'isInterchange'], 1],
              isDark ? '#F8FAFC' : '#122036',
              ['get', 'color'],
            ],
            'circle-stroke-width': ['case', ['==', ['get', 'isInterchange'], 1], 3, 2.8],
            'circle-opacity': ['get', 'opacity'],
            'circle-stroke-opacity': ['get', 'opacity'],
          },
        });
      }

      // Inner dot for interchanges
      if (!map.getLayer('nhle-stations-core')) {
        map.addLayer({
          id: 'nhle-stations-core',
          type: 'circle',
          source: 'nhle-stations',
          filter: ['==', ['get', 'isInterchange'], 1],
          paint: {
            'circle-radius': 2.6,
            'circle-color': ['get', 'color'],
            'circle-opacity': ['get', 'opacity'],
          },
        });
      }

      // Crisp station labels
      if (!map.getLayer('nhle-stations-labels')) {
        map.addLayer({
          id: 'nhle-stations-labels',
          type: 'symbol',
          source: 'nhle-stations',
          layout: {
            'text-field': ['get', 'name'],
            'text-size': 11.5,
            'text-offset': [0, 1.35],
            'text-anchor': 'top',
            'text-max-width': 12,
          },
          paint: {
            'text-color': isDark ? '#F1F5F9' : '#122036',
            'text-halo-color': isDark ? '#0B1220' : '#FAF8F3',
            'text-halo-width': 2,
            'text-opacity': ['get', 'opacity'],
          },
        });
      }

      setStyleLoadedCount((c) => c + 1);
    };

    map.on('style.load', setupLayers);

    map.on('zoom', () => {
      const z = map.getZoom();
      onZoomChange?.(Math.round((z / 6) * 100));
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

  // Switch basemap style when theme toggles
  const prevDarkRef = useRef(isDark);
  useEffect(() => {
    if (prevDarkRef.current === isDark) return;
    prevDarkRef.current = isDark;
    const map = mapRef.current;
    if (!map) return;
    styleReadyRef.current = false;
    map.setStyle(isDark ? DARK_STYLE : LIGHT_STYLE);
  }, [isDark]);

  // Update GeoJSON sources whenever layout, filters, theme, or journey change
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !styleReadyRef.current) return;
    const lineSrc = map.getSource('nhle-lines');
    const stSrc = map.getSource('nhle-stations');
    if (lineSrc) {
      lineSrc.setData(
        buildLinesGeoJson(layout, enabledLines, hideInactiveLines, isDark, activeJourney)
      );
    }
    if (stSrc) {
      stSrc.setData(
        buildStationsGeoJson(
          layout,
          visibleStationIds,
          hideInactiveLines,
          selectedStation,
          isDark,
          activeJourney
        )
      );
    }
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

  // Fit bounds when dataset changes
  const prevStationCountRef = useRef(0);
  useEffect(() => {
    if (!styleReadyRef.current || layout.stations.length === 0) return;
    if (prevStationCountRef.current !== layout.stations.length) {
      prevStationCountRef.current = layout.stations.length;
      fitToStations(layout.stations, true);
    }
  }, [layout.stations, styleLoadedCount]);

  const tipX = Math.min(
    typeof window !== 'undefined' ? window.innerWidth - 290 : 800,
    Math.max(16, tooltipPos.x + 18)
  );
  const tipY = Math.min(
    typeof window !== 'undefined' ? window.innerHeight - 170 : 600,
    Math.max(72, tooltipPos.y - 24)
  );

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-tube-cream dark:bg-tube-slate">
      <div ref={containerRef} className="h-full w-full" aria-label="Geographic MapLibre NHLE map" />

      {/* Floating "Fetch NHLE in This Map View" button */}
      {onFetchCurrentBounds && (
        <div className="pointer-events-auto fixed bottom-4 left-1/2 z-20 -translate-x-1/2">
          <button
            type="button"
            disabled={isLoadingData}
            onClick={() => {
              const map = mapRef.current;
              if (!map) return;
              const b = map.getBounds();
              onFetchCurrentBounds([
                Number(b.getWest().toFixed(5)),
                Number(b.getSouth().toFixed(5)),
                Number(b.getEast().toFixed(5)),
                Number(b.getNorth().toFixed(5)),
              ]);
            }}
            className="focus-ring flex items-center gap-2 rounded-full border border-emerald-300/90 bg-white/95 px-4 py-2 text-xs font-bold text-emerald-900 shadow-chrome backdrop-blur-md transition hover:bg-emerald-50 disabled:opacity-60 dark:border-emerald-700/80 dark:bg-tube-panel/95 dark:text-emerald-200 dark:shadow-chromeDark dark:hover:bg-emerald-950/80"
          >
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            {isLoadingData ? 'Querying Historic England…' : 'Search NHLE in This Map View'}
          </button>
        </div>
      )}

      {hoveredStation && (
        <div
          role="tooltip"
          style={{ left: `${tipX}px`, top: `${tipY}px` }}
          className="pointer-events-none fixed z-30 w-68 max-w-[275px] rounded-xl border border-slate-200/90 bg-white/95 p-3 shadow-chrome backdrop-blur-md dark:border-slate-700/80 dark:bg-tube-panel/95 dark:shadow-chromeDark"
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-xs font-bold leading-snug text-tube-ink dark:text-slate-100">
                {hoveredStation.name}
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                NHLE #{hoveredStation.listEntry} · {hoveredStation.county}
              </p>
            </div>
            {hoveredStation.atRisk && (
              <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800 dark:bg-amber-950/80 dark:text-amber-300">
                <AlertTriangle className="h-3 w-3" />
                At Risk
              </span>
            )}
          </div>
          <div className="mt-2 flex flex-wrap gap-1">
            {hoveredStation.activeLineIds.map((lid) => {
              const def = LINE_LOOKUP[lid];
              if (!def) return null;
              return (
                <span
                  key={lid}
                  className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-semibold"
                  style={{
                    backgroundColor: `${getLineColor(lid, isDark)}20`,
                    color: getLineColor(lid, isDark),
                  }}
                >
                  <span
                    className="h-2 w-2 rounded-full"
                    style={{ backgroundColor: getLineColor(lid, isDark) }}
                  />
                  {def.shortName}
                </span>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
});

export default GeoMapCanvas;
