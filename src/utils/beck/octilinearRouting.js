/**
 * Corridor Ordering, Strict 0°/45°/90° Octilinear Routing,
 * Track-Level Parallel Corridor Lane Separation & Rounded Fillets
 */

const SQRT1_2 = Math.SQRT1_2;
const LANE_SPACING = 10.5;

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

/**
 * Canonical octilinear track signature for any horizontal, vertical, or 45° diagonal segment.
 * Collinear segments—regardless of traversal direction or endpoints—produce the same `(family, trackCoord)`.
 */
function classifyTrack(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;

  const adx = Math.abs(dx);
  const ady = Math.abs(dy);

  let family;
  let dir;
  let normal;
  let coord;

  if (ady <= adx * 0.15) {
    family = 'H';
    dir = { x: 1, y: 0 };
    normal = { x: 0, y: 1 };
    coord = (a.y + b.y) / 2;
  } else if (adx <= ady * 0.15) {
    family = 'V';
    dir = { x: 0, y: 1 };
    normal = { x: -1, y: 0 };
    coord = (a.x + b.x) / 2;
  } else if (dx * dy > 0) {
    family = 'D1'; // \ diagonal (SE / NW)
    dir = { x: SQRT1_2, y: SQRT1_2 };
    normal = { x: -SQRT1_2, y: SQRT1_2 };
    coord = ((a.y - a.x) + (b.y - b.x)) * 0.5 * SQRT1_2;
  } else {
    family = 'D2'; // / diagonal (NE / SW)
    dir = { x: SQRT1_2, y: -SQRT1_2 };
    normal = { x: SQRT1_2, y: SQRT1_2 };
    coord = ((a.x + a.y) + (b.x + b.y)) * 0.5 * SQRT1_2;
  }

  const pA = a.x * dir.x + a.y * dir.y;
  const pB = b.x * dir.x + b.y * dir.y;
  return {
    family,
    dir,
    normal,
    coord,
    trackKey: `${family}:${Math.round(coord / 2) * 2}`,
    tMin: Math.min(pA, pB),
    tMax: Math.max(pA, pB),
  };
}

/**
 * Intersect two infinite lines defined by (p1, d1) and (p2, d2).
 */
function intersectRays(p1, d1, p2, d2) {
  const denom = d1.x * d2.y - d1.y * d2.x;
  if (Math.abs(denom) < 1e-4) return null;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const t = (dx * d2.y - dy * d2.x) / denom;
  return { x: p1.x + d1.x * t, y: p1.y + d1.y * t };
}

/**
 * Order a set of stations on a single heritage line into a smooth, low-crossing transit corridor.
 * Uses directional sweep + nearest-neighbour + 2-opt uncrossing.
 */
export function orderLineStations(stationIds, nodePositions) {
  if (stationIds.length <= 2) return [...stationIds];

  const pts = stationIds.map((id) => ({ id, ...nodePositions.get(id) }));
  const xs = pts.map((p) => p.x);
  const ys = pts.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const primaryHorizontal = spanX >= spanY * 0.85;

  const sorted = [...pts].sort((a, b) =>
    primaryHorizontal ? a.x - b.x || a.y - b.y : a.y - b.y || a.x - b.x
  );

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
 * Evaluates both L/45° bend candidates against smooth continuity, unrelated stations,
 * and already-routed tracks from other lines to minimize unnecessary overlap.
 */
export function octilinearWaypoints(
  a,
  b,
  prevDir = null,
  allNodeCoords = [],
  existingTracks = null,
  currentLineId = null
) {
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

  const mid1 = { x: a.x + sx * diag, y: a.y + sy * diag };
  const mid2 =
    adx > ady
      ? { x: a.x + sx * (adx - ady), y: a.y }
      : { x: a.x, y: a.y + sy * (ady - adx) };

  const scoreSubSegment = (p1, p2) => {
    let cost = 0;

    // Avoid slicing through unrelated station nodes along the segment
    for (let i = 0; i < allNodeCoords.length; i += 1) {
      const p = allNodeCoords[i];
      if ((p.x === a.x && p.y === a.y) || (p.x === b.x && p.y === b.y)) continue;
      const d = pointToSegmentDist(p.x, p.y, p1.x, p1.y, p2.x, p2.y);
      if (d < 26) cost += (26 - d) * 6;
    }

    // Strongly prefer tracks not already occupied by another line
    if (existingTracks) {
      const track = classifyTrack(p1, p2);
      const occupied = track ? existingTracks.get(track.trackKey) : null;
      if (occupied) {
        for (let i = 0; i < occupied.length; i += 1) {
          const seg = occupied[i];
          const ov = Math.min(track.tMax, seg.tMax) - Math.max(track.tMin, seg.tMin);
          if (ov > 4) {
            cost += (seg.lineId === currentLineId ? 240 : 140) + ov * 0.45;
          }
        }
      }
    }

    return cost;
  };

  const scoreBend = (mid) => {
    let score = scoreSubSegment(a, mid) + scoreSubSegment(mid, b);
    if (prevDir) {
      const v1x = mid.x - a.x;
      const v1y = mid.y - a.y;
      const len = Math.hypot(v1x, v1y) || 1;
      const dot = (v1x / len) * prevDir.x + (v1y / len) * prevDir.y;
      score -= dot * 20;
    }
    return score;
  };

  return scoreBend(mid1) <= scoreBend(mid2) ? [mid1] : [mid2];
}

/**
 * Remove duplicate or collinear redundant points from a polyline.
 */
export function simplifyPolyline(points) {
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
 * Rebuild a continuous octilinear polyline from individually offset segments,
 * mitering adjacent non-parallel offset segments cleanly at their geometric intersection.
 */
function stitchOffsetSegments(offsetSegs) {
  if (offsetSegs.length === 0) return [];
  if (offsetSegs.length === 1) return [offsetSegs[0].a, offsetSegs[0].b];

  const pts = [offsetSegs[0].a];

  for (let i = 0; i < offsetSegs.length - 1; i += 1) {
    const s1 = offsetSegs[i];
    const s2 = offsetSegs[i + 1];

    const d1 = { x: s1.b.x - s1.a.x, y: s1.b.y - s1.a.y };
    const d2 = { x: s2.b.x - s2.a.x, y: s2.b.y - s2.a.y };
    const l1 = Math.hypot(d1.x, d1.y) || 1;
    const l2 = Math.hypot(d2.x, d2.y) || 1;
    const u1 = { x: d1.x / l1, y: d1.y / l1 };
    const u2 = { x: d2.x / l2, y: d2.y / l2 };

    const cross = Math.abs(u1.x * u2.y - u1.y * u2.x);
    if (cross > 0.05) {
      const hit = intersectRays(s1.a, u1, s2.a, u2);
      // Use clean mitered corner if intersection stays near the original vertex
      if (hit && Math.hypot(hit.x - s1.origB.x, hit.y - s1.origB.y) <= 32) {
        pts.push(hit);
        continue;
      }
    }

    pts.push(s1.b);
    if (Math.hypot(s2.a.x - s1.b.x, s2.a.y - s1.b.y) > 0.5) {
      pts.push(s2.a);
    }
  }

  pts.push(offsetSegs[offsetSegs.length - 1].b);
  return simplifyPolyline(pts);
}

/**
 * Route all heritage lines strictly along 0°/45°/90° octilinear paths, then separate
 * ANY overlapping collinear corridors across all lines into clean parallel Beck lanes.
 */
export function routeHeritageLines(rawLineGroups, nodePositions, allNodeCoords) {
  const existingTracks = new Map();
  const stationTangents = new Map();

  // Stage 1: Build clean corridor-aware base octilinear polylines for every line
  const baseLinePolylines = rawLineGroups.map((line, lineIdx) => {
    if (line.stationIds.length === 0) {
      return { line, lineIdx, points: [] };
    }
    if (line.stationIds.length === 1) {
      return { line, lineIdx, points: [nodePositions.get(line.stationIds[0])] };
    }

    const rawPts = [];
    let prevDir = null;

    for (let i = 0; i < line.stationIds.length - 1; i += 1) {
      const idA = line.stationIds[i];
      const idB = line.stationIds[i + 1];
      const ptA = nodePositions.get(idA);
      const ptB = nodePositions.get(idB);

      const mids = octilinearWaypoints(
        ptA,
        ptB,
        prevDir,
        allNodeCoords,
        existingTracks,
        line.id
      );
      const edgePts = [ptA, ...mids, ptB];

      for (let j = 0; j < edgePts.length; j += 1) {
        if (rawPts.length > 0 && j === 0) continue;
        rawPts.push(edgePts[j]);
      }

      // Register segments so subsequent lines avoid these corridors when possible
      for (let j = 0; j < edgePts.length - 1; j += 1) {
        const track = classifyTrack(edgePts[j], edgePts[j + 1]);
        if (!track) continue;
        if (!existingTracks.has(track.trackKey)) existingTracks.set(track.trackKey, []);
        existingTracks.get(track.trackKey).push({
          lineId: line.id,
          tMin: track.tMin,
          tMax: track.tMax,
        });
      }

      const lastA = edgePts[edgePts.length - 2];
      const lastB = edgePts[edgePts.length - 1];
      const lLen = Math.hypot(lastB.x - lastA.x, lastB.y - lastA.y) || 1;
      prevDir = { x: (lastB.x - lastA.x) / lLen, y: (lastB.y - lastA.y) / lLen };

      const firstA = edgePts[0];
      const firstB = edgePts[1];
      const fLen = Math.hypot(firstB.x - firstA.x, firstB.y - firstA.y) || 1;
      const startTangent = { x: (firstB.x - firstA.x) / fLen, y: (firstB.y - firstA.y) / fLen };

      if (!stationTangents.has(idA)) stationTangents.set(idA, []);
      stationTangents.get(idA).push(startTangent);
      if (!stationTangents.has(idB)) stationTangents.set(idB, []);
      stationTangents.get(idB).push(prevDir);
    }

    return { line, lineIdx, points: simplifyPolyline(rawPts) };
  });

  // Stage 2: Group all collinear segments across ALL lines into overlapping corridor clusters
  const trackBuckets = new Map();
  const lineBaseSegments = baseLinePolylines.map(({ line, lineIdx, points }) => {
    const segs = [];
    for (let i = 0; i < points.length - 1; i += 1) {
      const a = points[i];
      const b = points[i + 1];
      const track = classifyTrack(a, b);
      if (!track) continue;
      const rec = {
        lineId: line.id,
        lineIdx,
        segIdx: i,
        a,
        b,
        track,
        laneOffset: 0,
      };
      segs.push(rec);
      if (!trackBuckets.has(track.trackKey)) trackBuckets.set(track.trackKey, []);
      trackBuckets.get(track.trackKey).push(rec);
    }
    return segs;
  });

  // Assign centered parallel lane offsets within each overlapping corridor cluster
  trackBuckets.forEach((bucket) => {
    if (bucket.length <= 1) return;

    // Sort segments along track axis to build connected overlap components in O(n log n)
    const sorted = [...bucket].sort((x, y) => x.track.tMin - y.track.tMin);
    const clusters = [];
    let currentCluster = [sorted[0]];
    let clusterMax = sorted[0].track.tMax;

    for (let i = 1; i < sorted.length; i += 1) {
      const seg = sorted[i];
      if (seg.track.tMin <= clusterMax + 1) {
        currentCluster.push(seg);
        if (seg.track.tMax > clusterMax) clusterMax = seg.track.tMax;
      } else {
        clusters.push(currentCluster);
        currentCluster = [seg];
        clusterMax = seg.track.tMax;
      }
    }
    clusters.push(currentCluster);

    clusters.forEach((cluster) => {
      // Distinct lines participating in this overlapping corridor
      const uniqueLineIndices = Array.from(new Set(cluster.map((s) => s.lineIdx))).sort(
        (x, y) => x - y
      );
      if (uniqueLineIndices.length <= 1) return;

      const laneCount = uniqueLineIndices.length;
      const offsetByLineIdx = new Map();
      uniqueLineIndices.forEach((lIdx, pos) => {
        offsetByLineIdx.set(lIdx, (pos - (laneCount - 1) / 2) * LANE_SPACING);
      });

      cluster.forEach((seg) => {
        seg.laneOffset = offsetByLineIdx.get(seg.lineIdx) || 0;
      });
    });
  });

  // Stage 3: Apply offsets, stitch clean mitered corners, and build final SVG paths
  const allSegments = [];

  const routedLines = baseLinePolylines.map(({ line, lineIdx, points }, idx) => {
    if (line.stationIds.length === 0) {
      return { ...line, path: '', points: [], segments: [], stationCount: 0 };
    }
    if (line.stationIds.length === 1) {
      return { ...line, path: '', points, segments: [], stationCount: 1 };
    }

    const offsetSegs = lineBaseSegments[idx].map((seg) => {
      const { normal } = seg.track;
      const off = seg.laneOffset;
      return {
        origA: seg.a,
        origB: seg.b,
        a: { x: seg.a.x + normal.x * off, y: seg.a.y + normal.y * off },
        b: { x: seg.b.x + normal.x * off, y: seg.b.y + normal.y * off },
      };
    });

    const finalPoints = stitchOffsetSegments(offsetSegs);
    const segments = [];
    for (let i = 0; i < finalPoints.length - 1; i += 1) {
      const seg = { a: finalPoints[i], b: finalPoints[i + 1], lineId: line.id };
      segments.push(seg);
      allSegments.push(seg);
    }

    return {
      ...line,
      zIndex: lineIdx,
      points: finalPoints,
      segments,
      path: buildRoundedSvgPath(finalPoints, 16),
      stationCount: line.stationIds.length,
    };
  });

  return { routedLines, allSegments, stationTangents };
}
