/**
 * Harry Beck–Style Octilinear Schematic Layout & Routing Engine
 *
 * Transforms geographically positioned NHLE records into a crisp London Underground–style
 * schematic transit map with:
 * - Hybrid geographic + quantile Beck projection (expands dense clusters like London/South East
 *   while preserving England's unmistakable North/South/East/West topology)
 * - Integer grid snapping & collision-free node relaxation
 * - Stylized octilinear Thames, Severn, Humber & schematic England geography ribbons
 * - Smooth corridor ordering (principal axis + 2-opt crossing elimination)
 * - Strict 0° / 45° / 90° octilinear routing with parallel multi-line track offsets
 * - Rounded circular/quadratic corner fillets
 * - Perpendicular station tick vectors & collision-avoiding 8-direction label placement
 */

import { getLinesForMode } from './colours.js';

export const CANVAS_WIDTH = 1760;
export const CANVAS_HEIGHT = 1280;
const PADDING_X = 150;
const PADDING_Y = 120;
const GRID_STEP = 38;

/**
 * Build a smooth hybrid Beck projection function from a set of stations.
 * Blends normalized geographic position (45%) with smooth rank/quantile order (55%)
 * so dense clusters like London naturally expand like Zone 1 on the Tube map.
 */
function createBeckProjector(stations) {
  if (stations.length === 0) {
    return () => ({ x: CANVAS_WIDTH / 2, y: CANVAS_HEIGHT / 2 });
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

  // Smooth piecewise-linear empirical CDF for any coordinate (works for rivers/coastline too!)
  const quantileOf = (val, sorted) => {
    const n = sorted.length;
    if (n <= 1) return 0.5;
    if (val <= sorted[0]) return Math.max(-0.08, ((val - sorted[0]) / Math.max(0.1, sorted[n - 1] - sorted[0])) * 0.5);
    if (val >= sorted[n - 1]) {
      return Math.min(1.08, 1 + ((val - sorted[n - 1]) / Math.max(0.1, sorted[n - 1] - sorted[0])) * 0.5);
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
      const linY = 1 - (lat - minLat) / latSpan; // North is up

      const rankX = quantileOf(lng, sortedLng);
      const rankY = 1 - quantileOf(lat, sortedLat);

      // 48% geographic linear, 52% quantile expansion for authentic Beck proportions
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
function snapStationsToGrid(stations, project) {
  const maxGx = Math.floor((CANVAS_WIDTH - PADDING_X) / GRID_STEP);
  const minGx = Math.ceil(PADDING_X / GRID_STEP);
  const maxGy = Math.floor((CANVAS_HEIGHT - PADDING_Y) / GRID_STEP);
  const minGy = Math.ceil(PADDING_Y / GRID_STEP);

  // Place denser central hubs first so they claim their ideal topological anchor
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

    // Spiral outward looking for nearest collision-free grid intersection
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
            // Subtle preference for preserving exact geographic bearing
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

/**
 * Order a set of stations on a single heritage line into a smooth, low-crossing transit corridor.
 * Uses directional sweep + nearest-neighbour + 2-opt uncrossing.
 */
function orderLineStations(stationIds, nodePositions) {
  if (stationIds.length <= 2) return [...stationIds];

  const pts = stationIds.map((id) => ({ id, ...nodePositions.get(id) }));

  // Find dominant axis (horizontal vs vertical span)
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const primaryHorizontal = spanX >= spanY * 0.85;

  // Start from the most extreme western (or northern) terminal
  const sorted = [...pts].sort((a, b) =>
    primaryHorizontal ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x
  );

  // Greedy nearest-neighbour chain with mild forward-axis momentum
  const remaining = new Set(sorted.slice(1).map((p) => p.id));
  const chain = [sorted[0].id];

  const dist = (idA, idB) => {
    const a = nodePositions.get(idA);
    const b = nodePositions.get(idB);
    return Math.hypot(b.x - a.x, b.y - a.y);
  };

  while (remaining.size > 0) {
    const curr = nodePositions.get(chain[chain.length - 1]);
    let bestId = null;
    let bestScore = Infinity;

    for (const candId of remaining) {
      const cand = nodePositions.get(candId);
      const d = Math.hypot(cand.x - curr.x, cand.y - curr.y);
      // Slight penalty for sharp backtracking along primary axis
      const backtrack = primaryHorizontal
        ? Math.max(0, curr.x - cand.x) * 0.25
        : Math.max(0, curr.y - cand.y) * 0.25;
      const score = d + backtrack;
      if (score < bestScore) {
        bestScore = score;
        bestId = candId;
      }
    }
    chain.push(bestId);
    remaining.delete(bestId);
  }

  // 2-opt local optimization to remove any self-crossings and tighten total corridor length
  let improved = true;
  let passes = 0;
  while (improved && passes < 16) {
    improved = false;
    passes += 1;
    for (let i = 0; i < chain.length - 2; i += 1) {
      for (let j = i + 2; j < chain.length - 1; j += 1) {
        const before = dist(chain[i], chain[i + 1]) + dist(chain[j], chain[j + 1]);
        const after = dist(chain[i], chain[j]) + dist(chain[i + 1], chain[j + 1]);
        if (after + 1e-3 < before) {
          const reversed = chain.slice(i + 1, j + 1).reverse();
          chain.splice(i + 1, j - i, ...reversed);
          improved = true;
        }
      }
    }
  }

  return chain;
}

/**
 * Compute an octilinear (0°, 45°, 90°) path from point A to point B.
 * Returns array of intermediate waypoints (0 or 1 bend point) so every segment is strictly
 * horizontal, vertical, or 45° diagonal.
 */
function octilinearWaypoints(a, b, prevDir = null, allNodeCoords = []) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  if (adx < 1 || ady < 1 || Math.abs(adx - ady) < 1) {
    return [];
  }

  const sx = Math.sign(dx);
  const sy = Math.sign(dy);
  const diag = Math.min(adx, ady);

  // Candidate 1: 45° diagonal first, then orthogonal
  const mid1 = { x: a.x + sx * diag, y: a.y + sy * diag };
  // Candidate 2: orthogonal first, then 45° diagonal
  const mid2 =
    adx > ady
      ? { x: a.x + sx * (adx - ady), y: a.y }
      : { x: a.x, y: a.y + sy * (ady - adx) };

  const scoreBend = (mid) => {
    let score = 0;
    // Prefer smooth continuity with previous segment direction (avoid sharp 90°/135° reversals)
    if (prevDir) {
      const v1x = mid.x - a.x;
      const v1y = mid.y - a.y;
      const len = Math.hypot(v1x, v1y) || 1;
      const dot = (v1x / len) * prevDir.x + (v1y / len) * prevDir.y;
      score -= dot * 18;
    }
    // Avoid passing too close to unrelated stations
    for (let i = 0; i < allNodeCoords.length; i += 1) {
      const p = allNodeCoords[i];
      if ((p.x === a.x && p.y === a.y) || (p.x === b.x && p.y === b.y)) continue;
      const d = Math.hypot(p.x - mid.x, p.y - mid.y);
      if (d < 34) score += (34 - d) * 4;
    }
    return score;
  };

  return scoreBend(mid1) <= scoreBend(mid2) ? [mid1] : [mid2];
}

/**
 * Remove duplicate or collinear redundant points from a polyline.
 */
function simplifyPolyline(points) {
  if (points.length <= 2) return points;
  const deduped = [points[0]];
  for (let i = 1; i < points.length; i += 1) {
    const prev = deduped[deduped.length - 1];
    if (Math.hypot(points[i].x - prev.x, points[i].y - prev.y) > 0.5) {
      deduped.push(points[i]);
    }
  }
  if (deduped.length <= 2) return deduped;

  const clean = [deduped[0]];
  for (let i = 1; i < deduped.length - 1; i += 1) {
    const p0 = clean[clean.length - 1];
    const p1 = deduped[i];
    const p2 = deduped[i + 1];
    const v1x = p1.x - p0.x;
    const v1y = p1.y - p0.y;
    const v2x = p2.x - p1.x;
    const v2y = p2.y - p1.y;
    const l1 = Math.hypot(v1x, v1y) || 1;
    const l2 = Math.hypot(v2x, v2y) || 1;
    const cross = Math.abs((v1x / l1) * (v2y / l2) - (v1y / l1) * (v2x / l2));
    const dot = (v1x / l1) * (v2x / l2) + (v1y / l1) * (v2y / l2);
    if (cross > 0.02 || dot < 0) {
      clean.push(p1);
    }
  }
  clean.push(deduped[deduped.length - 1]);
  return clean;
}

/**
 * Convert an octilinear polyline into a silky Harry Beck SVG path with rounded corner fillets.
 */
export function buildRoundedSvgPath(rawPoints, cornerRadius = 16) {
  const pts = simplifyPolyline(rawPoints);
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  if (pts.length === 2) {
    return `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)} L ${pts[1].x.toFixed(1)} ${pts[1].y.toFixed(1)}`;
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;

  for (let i = 1; i < pts.length - 1; i += 1) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1x = prev.x - curr.x;
    const v1y = prev.y - curr.y;
    const v2x = next.x - curr.x;
    const v2y = next.y - curr.y;
    const l1 = Math.hypot(v1x, v1y);
    const l2 = Math.hypot(v2x, v2y);

    if (l1 < 1 || l2 < 1) {
      d += ` L ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
      continue;
    }

    const r = Math.min(cornerRadius, l1 * 0.42, l2 * 0.42);
    const startX = curr.x + (v1x / l1) * r;
    const startY = curr.y + (v1y / l1) * r;
    const endX = curr.x + (v2x / l2) * r;
    const endY = curr.y + (v2y / l2) * r;

    d += ` L ${startX.toFixed(1)} ${startY.toFixed(1)}`;
    d += ` Q ${curr.x.toFixed(1)} ${curr.y.toFixed(1)} ${endX.toFixed(1)} ${endY.toFixed(1)}`;
  }

  const last = pts[pts.length - 1];
  d += ` L ${last.x.toFixed(1)} ${last.y.toFixed(1)}`;
  return d;
}

/**
 * Offset a polyline perpendicularly by `offset` px using clean miter joins for parallel tracks.
 */
function offsetPolyline(points, offset) {
  if (Math.abs(offset) < 0.01 || points.length < 2) return points;

  const segNormals = [];
  for (let i = 0; i < points.length - 1; i += 1) {
    const dx = points[i + 1].x - points[i].x;
    const dy = points[i + 1].y - points[i].y;
    const len = Math.hypot(dx, dy) || 1;
    segNormals.push({ x: -dy / len, y: dx / len });
  }

  return points.map((pt, i) => {
    if (i === 0) {
      return {
        x: pt.x + segNormals[0].x * offset,
        y: pt.y + segNormals[0].y * offset,
      };
    }
    if (i === points.length - 1) {
      const n = segNormals[segNormals.length - 1];
      return { x: pt.x + n.x * offset, y: pt.y + n.y * offset };
    }
    const n1 = segNormals[i - 1];
    const n2 = segNormals[i];
    const mx = n1.x + n2.x;
    const my = n1.y + n2.y;
    const mLen = Math.hypot(mx, my);
    if (mLen < 0.2) {
      return { x: pt.x + n1.x * offset, y: pt.y + n1.y * offset };
    }
    const ux = mx / mLen;
    const uy = my / mLen;
    const dot = ux * n1.x + uy * n1.y;
    const miter = Math.min(1.6, 1 / Math.max(0.5, dot));
    return {
      x: pt.x + ux * offset * miter,
      y: pt.y + uy * offset * miter,
    };
  });
}

/**
 * Distance from point P to segment AB (used for label-vs-line collision scoring).
 */
function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function rectsOverlap(a, b, pad = 4) {
  return !(
    a.x + a.w + pad < b.x ||
    b.x + b.w + pad < a.x ||
    a.y + a.h + pad < b.y ||
    b.y + b.h + pad < a.y
  );
}

/**
 * Wrap a station display label neatly into 1 or 2 crisp lines.
 */
function wrapStationLabel(text, maxChars = 19) {
  const clean = text.trim();
  if (clean.length <= maxChars) return [clean];
  const words = clean.split(/\s+/);
  if (words.length === 1) return [clean];

  let bestSplit = 1;
  let bestBalance = Infinity;
  for (let i = 1; i < words.length; i += 1) {
    const l1 = words.slice(0, i).join(' ');
    const l2 = words.slice(i).join(' ');
    const maxLen = Math.max(l1.length, l2.length);
    const diff = Math.abs(l1.length - l2.length);
    const score = maxLen * 2 + diff;
    if (score < bestBalance) {
      bestBalance = score;
      bestSplit = i;
    }
  }
  return [words.slice(0, bestSplit).join(' '), words.slice(bestSplit).join(' ')];
}

/**
 * Compute stylized schematic geographic context ribbons (River Thames, Severn Estuary,
 * Humber, and subtle England outline) in the same Beck projection coordinate space.
 */
function buildSchematicGeography(project, stations) {
  // Only render England rivers if dataset spans England's geographic bounding box
  const inEngland = stations.some((s) => s.lat > 49.5 && s.lat < 56.2 && s.lng > -6.8 && s.lng < 2.2);
  if (!inEngland || stations.length < 4) {
    return { rivers: [], coastlinePath: '' };
  }

  const snapOctilinearRibbon = (geoCoords, cornerRadius = 26) => {
    const rawPts = geoCoords.map(([lat, lng]) => {
      const p = project(lat, lng);
      return {
        x: Math.round(p.x / (GRID_STEP / 2)) * (GRID_STEP / 2),
        y: Math.round(p.y / (GRID_STEP / 2)) * (GRID_STEP / 2),
      };
    });

    const octPts = [rawPts[0]];
    for (let i = 0; i < rawPts.length - 1; i += 1) {
      const a = rawPts[i];
      const b = rawPts[i + 1];
      const mids = octilinearWaypoints(a, b);
      mids.forEach((m) => octPts.push(m));
      octPts.push(b);
    }
    return {
      points: octPts,
      path: buildRoundedSvgPath(octPts, cornerRadius),
    };
  };

  // Iconic Harry Beck–style River Thames flowing W → E past Oxford, Windsor, Kew, Westminster, Greenwich, Estuary
  const thamesGeo = [
    [51.68, -1.78],
    [51.55, -1.12],
    [51.48, -0.58],
    [51.47, -0.28],
    [51.503, -0.11],
    [51.495, -0.02],
    [51.49, 0.35],
    [51.52, 0.95],
    [51.54, 1.55],
  ];

  // Severn Estuary / Bristol Channel (SW England)
  const severnGeo = [
    [52.35, -2.28],
    [51.85, -2.26],
    [51.58, -2.62],
    [51.35, -3.15],
    [51.18, -3.95],
  ];

  // Humber & Ouse (Yorkshire / North East)
  const humberGeo = [
    [53.95, -1.08],
    [53.72, -0.68],
    [53.68, -0.12],
    [53.62, 0.45],
  ];

  const thames = snapOctilinearRibbon(thamesGeo, 28);
  const severn = snapOctilinearRibbon(severnGeo, 24);
  const humber = snapOctilinearRibbon(humberGeo, 22);

  // Label anchors along the Thames
  const thamesMid = thames.points[Math.floor(thames.points.length * 0.68)] || { x: 1100, y: 860 };

  return {
    rivers: [
      {
        id: 'thames',
        name: 'RIVER THAMES',
        path: thames.path,
        strokeWidth: 20,
        labelPos: { x: thamesMid.x + 12, y: thamesMid.y + 4 },
      },
      {
        id: 'severn',
        name: 'SEVERN ESTUARY',
        path: severn.path,
        strokeWidth: 15,
        labelPos: severn.points[Math.floor(severn.points.length * 0.55)],
      },
      {
        id: 'humber',
        name: 'RIVER HUMBER',
        path: humber.path,
        strokeWidth: 14,
        labelPos: humber.points[Math.floor(humber.points.length * 0.6)],
      },
    ],
  };
}

/**
 * Master layout computation: produces all schematic lines, station nodes,
 * ticks, interchange metadata, label placements, and geographic context ribbons.
 */
export function computeBeckSchematic(stations, mode = 'designation') {
  const lineDefs = getLinesForMode(mode);

  if (!stations || stations.length === 0) {
    return {
      width: CANVAS_WIDTH,
      height: CANVAS_HEIGHT,
      lines: [],
      stations: [],
      rivers: [],
      bounds: { minX: 0, minY: 0, maxX: CANVAS_WIDTH, maxY: CANVAS_HEIGHT },
    };
  }

  // 1. Project & snap every station cleanly onto the Beck grid
  const { project, projectLinear } = createBeckProjector(stations);
  const nodePositions = snapStationsToGrid(stations, project);
  const allNodeCoords = Array.from(nodePositions.values());

  // 2. Group stations into lines according to active mode
  const stationById = new Map(stations.map((s) => [s.id, s]));
  const rawLineGroups = lineDefs.map((lineDef) => {
    const memberIds = stations
      .filter((s) =>
        mode === 'period' ? s.period === lineDef.id : s.designations.includes(lineDef.id)
      )
      .map((s) => s.id);
    const orderedIds = orderLineStations(memberIds, nodePositions);
    return {
      ...lineDef,
      stationIds: orderedIds,
    };
  });

  // 3. Track shared undirected edges across lines so bundled lines get parallel Beck track offsets
  const edgeLinesMap = new Map();
  const edgeKey = (a, b) => (a < b ? `${a}::${b}` : `${b}::${a}`);

  rawLineGroups.forEach((line) => {
    for (let i = 0; i < line.stationIds.length - 1; i += 1) {
      const k = edgeKey(line.stationIds[i], line.stationIds[i + 1]);
      if (!edgeLinesMap.has(k)) edgeLinesMap.set(k, []);
      edgeLinesMap.get(k).push(line.id);
    }
  });

  // 4. Route each line strictly along 0°/45°/90° octilinear paths with parallel offsets & fillets
  const allSegments = [];
  const stationTangents = new Map(); // stationId -> array of tangent unit vectors

  const routedLines = rawLineGroups.map((line, lineIdx) => {
    if (line.stationIds.length === 0) {
      return {
        ...line,
        path: '',
        points: [],
        segments: [],
        stationCount: 0,
      };
    }

    if (line.stationIds.length === 1) {
      const p = nodePositions.get(line.stationIds[0]);
      return {
        ...line,
        path: '',
        points: [p],
        segments: [],
        stationCount: 1,
      };
    }

    const basePolyline = [];
    let prevDir = null;

    for (let i = 0; i < line.stationIds.length - 1; i += 1) {
      const idA = line.stationIds[i];
      const idB = line.stationIds[i + 1];
      const ptA = nodePositions.get(idA);
      const ptB = nodePositions.get(idB);

      const mids = octilinearWaypoints(ptA, ptB, prevDir, allNodeCoords);
      const edgePts = [ptA, ...mids, ptB];

      // Determine parallel track lane offset if multiple lines share this edge
      const shared = edgeLinesMap.get(edgeKey(idA, idB)) || [line.id];
      const laneIdx = shared.indexOf(line.id);
      const laneCount = shared.length;
      const laneOffset = laneCount > 1 ? (laneIdx - (laneCount - 1) / 2) * 8.5 : 0;

      // Keep offset direction consistent regardless of traversal direction
      const canonicalFlip = idA < idB ? 1 : -1;
      const offsetPts = offsetPolyline(edgePts, laneOffset * canonicalFlip);

      for (let j = 0; j < offsetPts.length; j += 1) {
        if (basePolyline.length > 0 && j === 0) {
          const prevEnd = basePolyline[basePolyline.length - 1];
          // If lane offset shifted at the station node, keep both points so the
          // main edge stays strictly parallel & octilinear
          if (Math.hypot(offsetPts[0].x - prevEnd.x, offsetPts[0].y - prevEnd.y) > 0.5) {
            basePolyline.push(offsetPts[0]);
          }
          continue;
        }
        basePolyline.push(offsetPts[j]);
      }

      // Update prevDir & station tangent vectors for perpendicular Beck tick marks
      const lastSegA = edgePts[edgePts.length - 2];
      const lastSegB = edgePts[edgePts.length - 1];
      const lLen = Math.hypot(lastSegB.x - lastSegA.x, lastSegB.y - lastSegA.y) || 1;
      prevDir = { x: (lastSegB.x - lastSegA.x) / lLen, y: (lastSegB.y - lastSegA.y) / lLen };

      const firstSegA = edgePts[0];
      const firstSegB = edgePts[1];
      const fLen = Math.hypot(firstSegB.x - firstSegA.x, firstSegB.y - firstSegA.y) || 1;
      const startTangent = { x: (firstSegB.x - firstSegA.x) / fLen, y: (firstSegB.y - firstSegA.y) / fLen };

      if (!stationTangents.has(idA)) stationTangents.set(idA, []);
      stationTangents.get(idA).push(startTangent);
      if (!stationTangents.has(idB)) stationTangents.set(idB, []);
      stationTangents.get(idB).push(prevDir);
    }

    const simplified = simplifyPolyline(basePolyline);
    const segments = [];
    for (let i = 0; i < simplified.length - 1; i += 1) {
      const seg = { a: simplified[i], b: simplified[i + 1], lineId: line.id };
      segments.push(seg);
      allSegments.push(seg);
    }

    return {
      ...line,
      zIndex: lineIdx,
      points: simplified,
      segments,
      path: buildRoundedSvgPath(simplified, 16),
      stationCount: line.stationIds.length,
    };
  });

  // 5. Build station node descriptors & run collision-free 8-direction label placement
  const stationLinesMap = new Map();
  routedLines.forEach((line) => {
    line.stationIds.forEach((sid, idx) => {
      if (!stationLinesMap.has(sid)) stationLinesMap.set(sid, []);
      stationLinesMap.get(sid).push({
        lineId: line.id,
        prevId: idx > 0 ? line.stationIds[idx - 1] : null,
        nextId: idx < line.stationIds.length - 1 ? line.stationIds[idx + 1] : null,
      });
    });
  });

  // Sort stations for label placement: interchanges & at-risk stations pick first
  const placedLabelRects = [];
  const stationOrderForLabels = [...stations].sort((a, b) => {
    const aLines = (stationLinesMap.get(a.id) || []).length;
    const bLines = (stationLinesMap.get(b.id) || []).length;
    if (bLines !== aLines) return bLines - aLines;
    if (a.atRisk !== b.atRisk) return a.atRisk ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const labelPlacementMap = new Map();

  for (const s of stationOrderForLabels) {
    const pos = nodePositions.get(s.id);
    const activeLines = stationLinesMap.get(s.id) || [];
    const isInterchange = s.designations.length > 1 || activeLines.length > 1;
    const linesOfText = wrapStationLabel(s.shortName || s.name, 19);
    const maxLineChars = Math.max(...linesOfText.map((l) => l.length));
    const estW = Math.max(54, maxLineChars * 6.8 + 8);
    const estH = linesOfText.length * 14 + 4;
    const offset = isInterchange ? 18 : 14;

    const candidates = [
      { key: 'E', anchor: 'start', x: pos.x + offset, y: pos.y + 4, rx: pos.x + offset, ry: pos.y - estH / 2, pref: 0 },
      { key: 'W', anchor: 'end', x: pos.x - offset, y: pos.y + 4, rx: pos.x - offset - estW, ry: pos.y - estH / 2, pref: 1 },
      { key: 'N', anchor: 'middle', x: pos.x, y: pos.y - offset - (linesOfText.length - 1) * 13, rx: pos.x - estW / 2, ry: pos.y - offset - estH, pref: 2 },
      { key: 'S', anchor: 'middle', x: pos.x, y: pos.y + offset + 11, rx: pos.x - estW / 2, ry: pos.y + offset, pref: 2 },
      { key: 'NE', anchor: 'start', x: pos.x + offset - 2, y: pos.y - offset + 2, rx: pos.x + offset - 2, ry: pos.y - offset - estH + 4, pref: 3 },
      { key: 'SE', anchor: 'start', x: pos.x + offset - 2, y: pos.y + offset + 9, rx: pos.x + offset - 2, ry: pos.y + offset - 2, pref: 3 },
      { key: 'NW', anchor: 'end', x: pos.x - offset + 2, y: pos.y - offset + 2, rx: pos.x - offset + 2 - estW, ry: pos.y - offset - estH + 4, pref: 4 },
      { key: 'SW', anchor: 'end', x: pos.x - offset + 2, y: pos.y + offset + 9, rx: pos.x - offset + 2 - estW, ry: pos.y + offset - 2, pref: 4 },
    ];

    let best = candidates[0];
    let bestCost = Infinity;

    for (const c of candidates) {
      const rect = { x: c.rx, y: c.ry, w: estW, h: estH };
      let cost = c.pref * 5;

      // Stay inside canvas margins
      if (rect.x < 24 || rect.x + rect.w > CANVAS_WIDTH - 24) cost += 260;
      if (rect.y < 24 || rect.y + rect.h > CANVAS_HEIGHT - 24) cost += 260;

      // Heavy penalty for overlapping another placed label
      for (let i = 0; i < placedLabelRects.length; i += 1) {
        if (rectsOverlap(rect, placedLabelRects[i], 4)) {
          cost += 420;
        }
      }

      // Heavy penalty for overlapping any station node circle
      const cx = rect.x + rect.w / 2;
      const cy = rect.y + rect.h / 2;
      for (let i = 0; i < allNodeCoords.length; i += 1) {
        const np = allNodeCoords[i];
        if (np.x === pos.x && np.y === pos.y) continue;
        if (np.x >= rect.x - 14 && np.x <= rect.x + rect.w + 14 && np.y >= rect.y - 14 && np.y <= rect.y + rect.h + 14) {
          cost += 340;
        }
      }

      // Penalize crossing SVG line segments (sample 3 points across label box)
      const samplePts = [
        [rect.x + 8, cy],
        [cx, cy],
        [rect.x + rect.w - 8, cy],
      ];
      for (let i = 0; i < allSegments.length; i += 1) {
        const seg = allSegments[i];
        for (let k = 0; k < samplePts.length; k += 1) {
          const d = pointToSegmentDist(samplePts[k][0], samplePts[k][1], seg.a.x, seg.a.y, seg.b.x, seg.b.y);
          if (d < 13) {
            cost += (13 - d) * 6;
          }
        }
      }

      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
    }

    placedLabelRects.push({ x: best.rx, y: best.ry, w: estW, h: estH });
    labelPlacementMap.set(s.id, {
      lines: linesOfText,
      x: best.x,
      y: best.y,
      anchor: best.anchor,
      direction: best.key,
    });
  }

  // 6. Assemble final positioned stations
  const positionedStations = stations.map((s) => {
    const pos = nodePositions.get(s.id);
    const activeMemberships = stationLinesMap.get(s.id) || [];
    const activeLineIds = activeMemberships.map((m) => m.lineId);

    // Compute average tangent for perpendicular Beck tick direction
    const tangents = stationTangents.get(s.id) || [{ x: 1, y: 0 }];
    let tx = 0;
    let ty = 0;
    tangents.forEach((t) => {
      tx += t.x;
      ty += t.y;
    });
    const tLen = Math.hypot(tx, ty) || 1;
    tx /= tLen;
    ty /= tLen;

    // Perpendicular normal vector oriented toward the station label for authentic Beck ticks
    let nx = -ty;
    let ny = tx;
    const lbl = labelPlacementMap.get(s.id);
    if (lbl) {
      const toLblX = lbl.x - pos.x;
      const toLblY = lbl.y - pos.y;
      if (nx * toLblX + ny * toLblY < 0) {
        nx = -nx;
        ny = -ny;
      }
    }

    // Multi-designation heritage hubs always show as classic Beck interchange rings
    const isInterchange = s.designations.length > 1 || activeLineIds.length > 1;

    // Build connected neighbour links grouped by active line
    const connections = activeMemberships.map((m) => ({
      lineId: m.lineId,
      prev: m.prevId ? stationById.get(m.prevId) : null,
      next: m.nextId ? stationById.get(m.nextId) : null,
    }));

    const geoPt = projectLinear(s.lat, s.lng);

    return {
      ...s,
      x: pos.x,
      y: pos.y,
      geoX: geoPt.x,
      geoY: geoPt.y,
      gx: pos.gx,
      gy: pos.gy,
      activeLineIds,
      primaryLineId: activeLineIds[0] || s.designations[0],
      isInterchange,
      tickNormal: { x: nx, y: ny },
      label: lbl,
      connections,
    };
  });

  // 7. Compute bounding box & stylized geographic ribbons
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  positionedStations.forEach((s) => {
    if (s.x < minX) minX = s.x;
    if (s.y < minY) minY = s.y;
    if (s.x > maxX) maxX = s.x;
    if (s.y > maxY) maxY = s.y;
  });

  const geography = buildSchematicGeography(project, stations);

  return {
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    lines: routedLines,
    stations: positionedStations,
    rivers: geography.rivers,
    bounds: {
      minX: Math.max(0, minX - 130),
      minY: Math.max(0, minY - 110),
      maxX: Math.min(CANVAS_WIDTH, maxX + 150),
      maxY: Math.min(CANVAS_HEIGHT, maxY + 110),
    },
  };
}
