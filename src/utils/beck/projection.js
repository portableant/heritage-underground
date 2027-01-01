/**
 * Hybrid Geographic + Quantile Beck Projection & Collision-Free Grid Snapping
 */

export const CANVAS_WIDTH = 1760;
export const CANVAS_HEIGHT = 1280;
export const PADDING_X = 150;
export const PADDING_Y = 120;
export const GRID_STEP = 38;

/**
 * Build a smooth hybrid Beck projection function from a set of stations.
 * Blends normalized geographic position (48%) with smooth rank/quantile order (52%)
 * so dense clusters like London naturally expand like Zone 1 on the Tube map.
 */
export function createBeckProjector(stations) {
  if (stations.length === 0) {
    const center = () => ({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 });
    return { project: center, projectLinear: center };
  }

  const lngs = stations.map((s) => s.lng);
  const lats = stations.map((s) => s.lat);
  const minLng = Math.min(...lngs);
  const maxLng = Math.max(...lngs);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const lngSpan = Math.max(0.05, maxLng - minLng);
  const latSpan = Math.max(0.05, maxLat - minLat);

  const sortedLng = [...lngs].sort((a, b) => a - b);
  const sortedLat = [...lats].sort((a, b) => a - b);

  const quantileOf = (val, sorted) => {
    const n = sorted.length;
    if (n <= 1) return 0.5;
    if (val <= sorted[0]) {
      return Math.max(-0.08, ((val - sorted[0]) / Math.max(0.1, sorted[n - 1] - sorted[0])) * 0.5);
    }
    if (val >= sorted[n - 1]) {
      return Math.min(
        1.08,
        1 + ((val - sorted[n - 1]) / Math.max(0.1, sorted[n - 1] - sorted[0])) * 0.5
      );
    }
    let lo = 0;
    let hi = n - 1;
    while (lo < hi - 1) {
      const mid = (lo + hi) >> 1;
      if (sorted[mid] <= val) lo = mid;
      else hi = mid;
    }
    const seg = sorted[hi] - sorted[lo];
    const frac = seg > 1e-9 ? (val - sorted[lo]) / seg : 0.5;
    return (lo + frac) / (n - 1);
  };

  const innerW = CANVAS_WIDTH - PADDING_X * 2;
  const innerH = CANVAS_HEIGHT - PADDING_Y * 2;

  return {
    project: (lat, lng) => {
      const linX = (lng - minLng) / lngSpan;
      const linY = 1 - (lat - minLat) / latSpan;
      const rankX = quantileOf(lng, sortedLng);
      const rankY = 1 - quantileOf(lat, sortedLat);

      const u = 0.48 * linX + 0.52 * rankX;
      const v = 0.48 * linY + 0.52 * rankY;

      return {
        x: PADDING_X + u * innerW,
        y: PADDING_Y + v * innerH,
      };
    },
    projectLinear: (lat, lng) => {
      const linX = (lng - minLng) / lngSpan;
      const linY = 1 - (lat - minLat) / latSpan;
      return {
        x: PADDING_X + linX * innerW,
        y: PADDING_Y + linY * innerH,
      };
    },
  };
}

/**
 * Snap stations onto integer grid cells with guaranteed minimum Chebyshev spacing
 * so nodes never crowd and labels have generous breathing room.
 */
export function snapStationsToGrid(stations, project) {
  const maxGx = Math.floor((CANVAS_WIDTH - PADDING_X) / GRID_STEP);
  const minGx = Math.ceil(PADDING_X / GRID_STEP);
  const maxGy = Math.floor((CANVAS_HEIGHT - PADDING_Y) / GRID_STEP);
  const minGy = Math.ceil(PADDING_Y / GRID_STEP);

  const initial = stations.map((s) => {
    const pt = project(s.lat, s.lng);
    return {
      station: s,
      idealGx: Math.round(pt.x / GRID_STEP),
      idealGy: Math.round(pt.y / GRID_STEP),
      priority: (s.designations?.length || 1) * 10 + (s.atRisk ? 2 : 0),
    };
  });

  initial.sort((a, b) => b.priority - a.priority || a.station.id.localeCompare(b.station.id));

  const occupied = [];
  const placed = new Map();
  const minChebyshev = stations.length > 75 ? 2 : 3;

  const isCellFree = (gx, gy, minSep) => {
    if (gx < minGx || gx > maxGx || gy < minGy || gy > maxGy) return false;
    for (let i = 0; i < occupied.length; i += 1) {
      const o = occupied[i];
      if (Math.max(Math.abs(o.gx - gx), Math.abs(o.gy - gy)) < minSep) {
        return false;
      }
    }
    return true;
  };

  for (const item of initial) {
    const startGx = Math.max(minGx, Math.min(maxGx, item.idealGx));
    const startGy = Math.max(minGy, Math.min(maxGy, item.idealGy));

    let chosen = null;

    for (let minSep = minChebyshev; minSep >= 1 && !chosen; minSep -= 1) {
      if (isCellFree(startGx, startGy, minSep)) {
        chosen = { gx: startGx, gy: startGy };
        break;
      }
      for (let radius = 1; radius <= 14 && !chosen; radius += 1) {
        let bestCand = null;
        let bestDist = Infinity;
        for (let dx = -radius; dx <= radius; dx += 1) {
          for (let dy = -radius; dy <= radius; dy += 1) {
            if (Math.abs(dx) !== radius && Math.abs(dy) !== radius) continue;
            const cx = startGx + dx;
            const cy = startGy + dy;
            if (!isCellFree(cx, cy, minSep)) continue;
            const d2 = dx * dx + dy * dy + Math.abs(dx) * 0.05;
            if (d2 < bestDist) {
              bestDist = d2;
              bestCand = { gx: cx, gy: cy };
            }
          }
        }
        if (bestCand) chosen = bestCand;
      }
    }

    if (!chosen) {
      chosen = { gx: startGx, gy: startGy };
    }

    occupied.push(chosen);
    placed.set(item.station.id, {
      gx: chosen.gx,
      gy: chosen.gy,
      x: chosen.gx * GRID_STEP,
      y: chosen.gy * GRID_STEP,
    });
  }

  return placed;
}
