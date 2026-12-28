import React, { useEffect, useRef, useState } from 'react';
import { maplibregl } from '../utils/maplibreSetup.js';
import { getLineColor } from '../utils/colours.js';
import { fetchStationStatutoryPolygon } from '../utils/historicEnglandApi.js';

const LIGHT_STYLE = 'https://tiles.openfreemap.org/styles/positron';
const DARK_STYLE = 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json';

/**
 * Compact MapLibre GL JS Geographic Locator embedded inside StationDrawer.
 * Centers on the station's real WGS84 coordinates and overlays Historic England's
 * live statutory polygon boundary when available.
 */
export default function StationMiniMap({ station, isDark }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markerRef = useRef(null);
  const [polygonStatus, setPolygonStatus] = useState('idle'); // 'idle' | 'loading' | 'loaded' | 'none'

  useEffect(() => {
    if (!containerRef.current || !station) return undefined;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: isDark ? DARK_STYLE : LIGHT_STYLE,
      center: [station.lng, station.lat],
      zoom: 13.5,
      attributionControl: false,
      interactive: true,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    mapRef.current = map;

    const color = getLineColor(station.primaryLineId, isDark);
    const el = document.createElement('div');
    el.style.width = '14px';
    el.style.height = '14px';
    el.style.borderRadius = '9999px';
    el.style.background = isDark ? '#0B1220' : '#FFFFFF';
    el.style.border = `3.5px solid ${color}`;
    el.style.boxShadow = '0 2px 6px rgba(0,0,0,0.35)';

    markerRef.current = new maplibregl.Marker({ element: el })
      .setLngLat([station.lng, station.lat])
      .addTo(map);

    const controller = new AbortController();

    map.on('style.load', async () => {
      if (!map.getSource('statutory-boundary')) {
        map.addSource('statutory-boundary', {
          type: 'geojson',
          data: { type: 'FeatureCollection', features: [] },
        });
        map.addLayer({
          id: 'statutory-boundary-fill',
          type: 'fill',
          source: 'statutory-boundary',
          paint: {
            'fill-color': color,
            'fill-opacity': 0.24,
          },
        });
        map.addLayer({
          id: 'statutory-boundary-line',
          type: 'line',
          source: 'statutory-boundary',
          paint: {
            'line-color': color,
            'line-width': 2.2,
          },
        });
      }

      setPolygonStatus('loading');
      try {
        const fc = await fetchStationStatutoryPolygon(station.listEntry, controller.signal);
        if (controller.signal.aborted) return;

        if (fc && fc.features && fc.features.length > 0) {
          const src = map.getSource('statutory-boundary');
          if (src) src.setData(fc);
          setPolygonStatus('loaded');

          // Compute polygon bounding box so the full statutory footprint is framed
          const bounds = new maplibregl.LngLatBounds();
          const extendCoords = (arr) => {
            if (!Array.isArray(arr)) return;
            if (typeof arr[0] === 'number' && typeof arr[1] === 'number') {
              bounds.extend([arr[0], arr[1]]);
            } else {
              arr.forEach(extendCoords);
            }
          };
          fc.features.forEach((f) => extendCoords(f.geometry?.coordinates));
          if (!bounds.isEmpty()) {
            map.fitBounds(bounds, { padding: 26, maxZoom: 15.5, duration: 500 });
          }
        } else {
          setPolygonStatus('none');
        }
      } catch {
        if (!controller.signal.aborted) setPolygonStatus('none');
      }
    });

    return () => {
      controller.abort();
      markerRef.current?.remove();
      map.remove();
      mapRef.current = null;
    };
  }, [station?.id, isDark]);

  return (
    <div className="overflow-hidden rounded-xl border border-slate-200/80 dark:border-slate-800">
      <div className="relative h-36 w-full bg-slate-100 dark:bg-slate-900">
        <div ref={containerRef} className="h-full w-full" />
        <div className="pointer-events-none absolute bottom-1.5 left-1.5 rounded-md bg-white/90 px-2 py-0.5 text-[10px] font-semibold text-slate-700 shadow-sm backdrop-blur-sm dark:bg-slate-900/90 dark:text-slate-200">
          {polygonStatus === 'loaded'
            ? 'Official NHLE Statutory Boundary'
            : polygonStatus === 'loading'
              ? 'Loading statutory footprint…'
              : `${station.lat.toFixed(4)}°N, ${Math.abs(station.lng).toFixed(4)}°${station.lng < 0 ? 'W' : 'E'}`}
        </div>
      </div>
    </div>
  );
}
