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

export { maplibregl };
