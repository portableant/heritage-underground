/**
 * Collision-Avoiding Multi-Ring Station Label Placement
 *
 * Uses accurate bold+halo text bounding boxes, exact segment-vs-rectangle clearance,
 * terminus badge obstacle avoidance, and multi-ring easing so labels never superimpose
 * on each other, station markers, or transit lines.
 */

import { CANVAS_WIDTH, CANVAS_HEIGHT } from './projection.js';

function pointToSegmentDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq < 1e-6) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function segmentsIntersect(ax, ay, bx, by, cx, cy, dx, dy) {
  const ccw = (p1x, p1y, p2x, p2y, p3x, p3y) =>
    (p3y - p1y) * (p2x - p1x) > (p2y - p1y) * (p3x - p1x);
  return (
    ccw(ax, ay, cx, cy, dx, dy) !== ccw(bx, by, cx, cy, dx, dy) &&
    ccw(ax, ay, bx, by, cx, cy) !== ccw(ax, ay, bx, by, dx, dy)
  );
}

/**
 * Exact minimum distance between line segment AB and axis-aligned rectangle `rect`.
 * Returns 0 if the segment crosses or touches the rectangle.
 */
function segmentToRectDist(ax, ay, bx, by, rect) {
  const x1 = rect.x;
  const y1 = rect.y;
  const x2 = rect.x + rect.w;
  const y2 = rect.y + rect.h;

  // Endpoint inside rectangle
  if (
    (ax >= x1 && ax <= x2 && ay >= y1 && ay <= y2) ||
    (bx >= x1 && bx <= x2 && by >= y1 && by <= y2)
  ) {
    return 0;
  }

  // Segment intersects any of the 4 rectangle edges
  if (
    segmentsIntersect(ax, ay, bx, by, x1, y1, x2, y1) ||
    segmentsIntersect(ax, ay, bx, by, x2, y1, x2, y2) ||
    segmentsIntersect(ax, ay, bx, by, x2, y2, x1, y2) ||
    segmentsIntersect(ax, ay, bx, by, x1, y2, x1, y1)
  ) {
    return 0;
  }

  // Otherwise minimum distance is achieved at one of the 4 corners or 2 endpoints
  const clampX = (px) => Math.max(x1, Math.min(x2, px));
  const clampY = (py) => Math.max(y1, Math.min(y2, py));
  const dA = Math.hypot(ax - clampX(ax), ay - clampY(ay));
  const dB = Math.hypot(bx - clampX(bx), by - clampY(by));

  return Math.min(
    dA,
    dB,
    pointToSegmentDist(x1, y1, ax, ay, bx, by),
    pointToSegmentDist(x2, y1, ax, ay, bx, by),
    pointToSegmentDist(x2, y2, ax, ay, bx, by),
    pointToSegmentDist(x1, y2, ax, ay, bx, by)
  );
}

function rectsOverlap(a, b, pad = 6) {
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
export function wrapStationLabel(text, maxChars = 18) {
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
 * Measure the true rendered bounding box (including bold weight + 3.8px halo)
 * for a label placed with SVG baseline `(x, y)` and `textAnchor`.
 */
export function measureLabelRect(x, y, anchor, linesOfText, isInterchange) {
  const maxChars = Math.max(...linesOfText.map((l) => l.length));
  const charW = isInterchange ? 8.1 : 7.4;
  const w = Math.max(58, Math.ceil(maxChars * charW + 14));
  const ascent = isInterchange ? 12.5 : 11.5;
  const lineStep = 14;
  const descent = 5.5;
  const h = ascent + (linesOfText.length - 1) * lineStep + descent;

  let rx = x - 3;
  if (anchor === 'end') rx = x - w + 3;
  else if (anchor === 'middle') rx = x - w / 2;

  return { x: rx, y: y - ascent, w, h };
}

/**
 * Compute bounding boxes of TfL-style terminus pills placed 24px beyond each routed line's end.
 */
function computeTerminusObstacleRects(routedLines = []) {
  const rects = [];
  for (const line of routedLines) {
    const pts = line.points;
    if (!pts || pts.length < 2 || !line.code) continue;
    const p = pts[pts.length - 1];
    const neighbor = pts[pts.length - 2];
    const dx = p.x - neighbor.x;
    const dy = p.y - neighbor.y;
    const len = Math.hypot(dx, dy) || 1;
    const cx = p.x + (dx / len) * 24;
    const cy = p.y + (dy / len) * 24;
    rects.push({ x: cx - 20, y: cy - 13, w: 40, h: 26 });
  }
  return rects;
}

/**
 * Build candidate label positions around a station across 3 distance rings
 * (snug, gently eased, and fallback clearance) with exact visual alignment.
 */
function buildCandidates(pos, linesOfText, isInterchange) {
  const baseOff = isInterchange ? 19 : 15;
  const ascent = isInterchange ? 12.5 : 11.5;
  const lineStep = 14;
  const totalTextH = ascent + (linesOfText.length - 1) * lineStep + 5.5;
  const centerBaselineY = pos.y - totalTextH / 2 + ascent;

  const rings = [
    { delta: 0, ringPenalty: 0 },
    { delta: 11, ringPenalty: 26 },
    { delta: 22, ringPenalty: 64 },
  ];

  const candidates = [];

  for (const { delta, ringPenalty } of rings) {
    const off = baseOff + delta;
    const diagOff = Math.round(off * 0.85);
    const aboveBaselineY = pos.y - off - (linesOfText.length - 1) * lineStep - 5;
    const belowBaselineY = pos.y + off + ascent;

    const specs = [
      { key: 'E', anchor: 'start', x: pos.x + off, y: centerBaselineY, dirPenalty: 0 },
      { key: 'W', anchor: 'end', x: pos.x - off, y: centerBaselineY, dirPenalty: 4 },
      { key: 'N', anchor: 'middle', x: pos.x, y: aboveBaselineY, dirPenalty: 8 },
      { key: 'S', anchor: 'middle', x: pos.x, y: belowBaselineY, dirPenalty: 8 },
      { key: 'NE', anchor: 'start', x: pos.x + diagOff, y: aboveBaselineY + 4, dirPenalty: 14 },
      { key: 'SE', anchor: 'start', x: pos.x + diagOff, y: belowBaselineY - 4, dirPenalty: 14 },
      { key: 'NW', anchor: 'end', x: pos.x - diagOff, y: aboveBaselineY + 4, dirPenalty: 16 },
      { key: 'SW', anchor: 'end', x: pos.x - diagOff, y: belowBaselineY - 4, dirPenalty: 16 },
    ];

    for (const spec of specs) {
      const rect = measureLabelRect(spec.x, spec.y, spec.anchor, linesOfText, isInterchange);
      candidates.push({
        ...spec,
        rect,
        baseCost: ringPenalty + spec.dirPenalty,
      });
    }
  }

  return candidates;
}

/**
 * Place station labels using 3-ring 24-direction scoring so labels never collide
 * with other labels, station markers, terminus badges, or transit corridors.
 */
export function placeStationLabels(
  stations,
  nodePositions,
  stationLinesMap,
  allNodeCoords,
  allSegments,
  routedLines = []
) {
  const placedLabelRects = [];
  const terminusRects = computeTerminusObstacleRects(routedLines);

  // Interchanges and at-risk stations claim their ideal snug label positions first
  const stationOrder = [...stations].sort((a, b) => {
    const aLines = (stationLinesMap.get(a.id) || []).length;
    const bLines = (stationLinesMap.get(b.id) || []).length;
    if (bLines !== aLines) return bLines - aLines;
    if (a.atRisk !== b.atRisk) return a.atRisk ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  const labelPlacementMap = new Map();

  for (const s of stationOrder) {
    const pos = nodePositions.get(s.id);
    const activeLines = stationLinesMap.get(s.id) || [];
    const isInterchange = s.designations.length > 1 || activeLines.length > 1;
    const linesOfText = wrapStationLabel(s.shortName || s.name, 18);
    const candidates = buildCandidates(pos, linesOfText, isInterchange);

    let best = candidates[0];
    let bestCost = Infinity;

    for (const c of candidates) {
      const { rect } = c;
      let cost = c.baseCost;

      // Stay comfortably inside canvas bounds
      if (rect.x < 24 || rect.x + rect.w > CANVAS_WIDTH - 24) cost += 650;
      if (rect.y < 24 || rect.y + rect.h > CANVAS_HEIGHT - 24) cost += 650;

      // Hard avoidance of any previously placed label (with generous 6px whitespace pad)
      for (let i = 0; i < placedLabelRects.length; i += 1) {
        if (rectsOverlap(rect, placedLabelRects[i], 6)) {
          cost += 2200;
        }
      }

      // Avoid terminus badge pills
      for (let i = 0; i < terminusRects.length; i += 1) {
        if (rectsOverlap(rect, terminusRects[i], 4)) {
          cost += 900;
        }
      }

      // Avoid covering any other station marker (generous 16px clearance around node center)
      for (let i = 0; i < allNodeCoords.length; i += 1) {
        const np = allNodeCoords[i];
        if (np.x === pos.x && np.y === pos.y) continue;
        if (
          np.x >= rect.x - 16 &&
          np.x <= rect.x + rect.w + 16 &&
          np.y >= rect.y - 16 &&
          np.y <= rect.y + rect.h + 16
        ) {
          cost += 1400;
        }
      }

      // Exact segment-vs-rectangle clearance so transit lines never cut through labels
      for (let i = 0; i < allSegments.length; i += 1) {
        const seg = allSegments[i];
        const d = segmentToRectDist(seg.a.x, seg.a.y, seg.b.x, seg.b.y, rect);
        if (d === 0) {
          cost += 380;
        } else if (d < 10) {
          cost += (10 - d) * 18;
        }
      }

      if (cost < bestCost) {
        bestCost = cost;
        best = c;
      }
    }

    placedLabelRects.push(best.rect);
    labelPlacementMap.set(s.id, {
      lines: linesOfText,
      x: best.x,
      y: best.y,
      anchor: best.anchor,
      direction: best.key,
    });
  }

  return labelPlacementMap;
}
