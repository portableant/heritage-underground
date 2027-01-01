/**
 * Hybrid Geographic + Quantile Beck Projection & Order-Preserving Grid Snapping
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
 * Snap stations onto integer grid cells while preserving relative geographic
 * North/South and East/West ordering, keeping displacements tight to projected
 * coordinates, and maintaining comfortable Chebyshev clearance for labels.
 */
export function snapStationsToGrid(stations, project) {
  const placed = new Map();
  if (!stations || stations.length === 0) return placed;

  const maxGx = Math.floor((CANVAS_WIDTH - PADDING_X) / GRID_STEP);
  const minGx = Math.ceil(PADDING_X / GRID_STEP);
  const maxGy = Math.floor((CANVAS_HEIGHT - PADDING_Y) / GRID_STEP);
  const minGy = Math.ceil(PADDING_Y / GRID_STEP);

  const lats = stations.map((s) => s.lat);
  const lngs = stations.map((s) => s.lng);
  const latSpan = Math.max(1e-4, Math.max(...lats) - Math.min(...lats));
  const lngSpan = Math.max(1e-4, Math.max(...lngs) - Math.min(...lngs));
  const latEps = latSpan * 0.002;
  const lngEps = lngSpan * 0.002;

  const items = stations.map((s) => {
    const pt = project(s.lat, s.lng);
    const idealX = Math.max(minGx, Math.min(maxGx, pt.x / GRID_STEP));
    const idealY = Math.max(minGy, Math.min(maxGy, pt.y / GRID_STEP));
    return {
      station: s,
      lat: s.lat,
      lng: s.lng,
      idealX,
      idealY,
      idealGx: Math.round(idealX),
      idealGy: Math.round(idealY),
      priority: (s.designations?.length || 1) * 10 + (s.atRisk ? 2 : 0),
    };
  });

  // Interchanges and higher-priority hubs anchor first; deterministic ID tie-break
  items.sort((a, b) => b.priority - a.priority || a.station.id.localeCompare(b.station.id));

  const preferredSep = stations.length > 75 ? 2 : 3;
  const placedList = [];

  /**
   * Unified cell score balancing:
   * - tight displacement from continuous Beck projection,
   * - strict penalties against N/S and E/W geographic inversions,
   * - soft preference for 3-cell breathing room (relaxing smoothly to 2 cells in dense clusters
   *   like London instead of ejecting stations far across the map).
   */
  const evalCandidate = (item, cx, cy, others, skipIdx = -1) => {
    if (cx < minGx || cx > maxGx || cy < minGy || cy > maxGy) return Infinity;

    let minCheb = Infinity;
    let invCost = 0;

    for (let i = 0; i < others.length; i += 1) {
      if (i === skipIdx) continue;
      const o = others[i];
      const cheb = Math.max(Math.abs(o.gx - cx), Math.abs(o.gy - cy));
      if (cheb === 0) return Infinity;
      if (cheb < minCheb) minCheb = cheb;

      const dLat = item.lat - o.item.lat;
      if (dLat > latEps && cy > o.gy) {
        invCost += (24 + 140 * (dLat / latSpan)) * (cy - o.gy);
      } else if (dLat < -latEps && cy < o.gy) {
        invCost += (24 + 140 * (-dLat / latSpan)) * (o.gy - cy);
      }

      const dLng = item.lng - o.item.lng;
      if (dLng > lngEps && cx < o.gx) {
        invCost += (24 + 140 * (dLng / lngSpan)) * (o.gx - cx);
      } else if (dLng < -lngEps && cx > o.gx) {
        invCost += (24 + 140 * (-dLng / lngSpan)) * (cx - o.gx);
      }
    }

    const dx = cx - item.idealX;
    const dy = cy - item.idealY;
    const dispCost = (dx * dx + dy * dy) * 2.2;

    let sepPenalty = 0;
    if (minCheb < 2) {
      sepPenalty = 240;
    } else if (preferredSep >= 3 && minCheb < 3) {
      sepPenalty = 9;
    }

    return dispCost + invCost + sepPenalty;
  };

  // 1. Greedy order-aware placement
  const initialWindow = 8;
  for (const item of items) {
    let bestGx = item.idealGx;
    let bestGy = item.idealGy;
    let bestCost = Infinity;

    for (let dx = -initialWindow; dx <= initialWindow; dx += 1) {
      for (let dy = -initialWindow; dy <= initialWindow; dy += 1) {
        const cx = item.idealGx + dx;
        const cy = item.idealGy + dy;
        const cost = evalCandidate(item, cx, cy, placedList);
        if (cost < bestCost) {
          bestCost = cost;
          bestGx = cx;
          bestGy = cy;
        }
      }
    }

    // Expanding-ring fallback for extremely dense clusters where the local box is full
    if (!Number.isFinite(bestCost)) {
      const maxRing = Math.max(maxGx - minGx, maxGy - minGy);
      for (let r = initialWindow + 1; r <= maxRing && !Number.isFinite(bestCost); r += 1) {
        for (let dx = -r; dx <= r; dx += 1) {
          for (let dy = -r; dy <= r; dy += 1) {
            if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue;
            const cx = item.idealGx + dx;
            const cy = item.idealGy + dy;
            const cost = evalCandidate(item, cx, cy, placedList);
            if (cost < bestCost) {
              bestCost = cost;
              bestGx = cx;
              bestGy = cy;
            }
          }
        }
      }
    }

    placedList.push({ item, gx: bestGx, gy: bestGy });
  }

  // 2. Local coordinate-descent & nearby swap refinement passes
  for (let pass = 0; pass < 3; pass += 1) {
    let moved = false;

    for (let i = 0; i < placedList.length; i += 1) {
      const entry = placedList[i];
      let bestGx = entry.gx;
      let bestGy = entry.gy;
      let bestCost = evalCandidate(entry.item, entry.gx, entry.gy, placedList, i);

      for (let dx = -4; dx <= 4; dx += 1) {
        for (let dy = -4; dy <= 4; dy += 1) {
          const cx = entry.item.idealGx + dx;
          const cy = entry.item.idealGy + dy;
          if (cx === entry.gx && cy === entry.gy) continue;
          const cost = evalCandidate(entry.item, cx, cy, placedList, i);
          if (cost + 1e-6 < bestCost) {
            bestCost = cost;
            bestGx = cx;
            bestGy = cy;
          }
        }
      }

      if (bestGx !== entry.gx || bestGy !== entry.gy) {
        entry.gx = bestGx;
        entry.gy = bestGy;
        moved = true;
      }
    }

    for (let i = 0; i < placedList.length; i += 1) {
      for (let j = i + 1; j < placedList.length; j += 1) {
        const a = placedList[i];
        const b = placedList[j];
        if (Math.abs(a.gx - b.gx) > 6 || Math.abs(a.gy - b.gy) > 6) continue;

        const before =
          evalCandidate(a.item, a.gx, a.gy, placedList, i) +
          evalCandidate(b.item, b.gx, b.gy, placedList, j);

        const prevAx = a.gx;
        const prevAy = a.gy;
        a.gx = b.gx;
        a.gy = b.gy;
        b.gx = prevAx;
        b.gy = prevAy;

        const after =
          evalCandidate(a.item, a.gx, a.gy, placedList, i) +
          evalCandidate(b.item, b.gx, b.gy, placedList, j);

        if (after + 1e-6 < before) {
          moved = true;
        } else {
          b.gx = a.gx;
          b.gy = a.gy;
          a.gx = prevAx;
          a.gy = prevAy;
        }
      }
    }

    if (!moved) break;
  }

  for (const entry of placedList) {
    placed.set(entry.item.station.id, {
      gx: entry.gx,
      gy: entry.gy,
      x: entry.gx * GRID_STEP,
      y: entry.gy * GRID_STEP,
    });
  }

  return placed;
}
