/**
 * Shared MapLibre GL JS v6 setup for Vite (dev + GitHub Pages relative `base: './'`).
 * Explicitly wires the bundled worker via Vite's `?url` asset import so the browser
 * always loads `maplibre-gl-worker.mjs` with a valid JavaScript MIME type.
 */

import * as maplibregl from 'maplibre-gl';
import workerAssetUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';

if (typeof window !== 'undefined' && workerAssetUrl) {
  const resolvedWorkerUrl = new URL(workerAssetUrl, window.location.href).href;
  maplibregl.setWorkerUrl(resolvedWorkerUrl);
}

export const MAPLIBRE_STYLES = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json',
};

export function getMapLibreStyle(isDark) {
  return isDark ? MAPLIBRE_STYLES.dark : MAPLIBRE_STYLES.light;
}

export function getMapBbox(map) {
  if (!map) return null;
  const b = map.getBounds();
  return [
    Number(b.getWest().toFixed(5)),
    Number(b.getSouth().toFixed(5)),
    Number(b.getEast().toFixed(5)),
    Number(b.getNorth().toFixed(5)),
  ];
}

export { maplibregl };
