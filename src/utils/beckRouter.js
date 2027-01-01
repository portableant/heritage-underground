/**
 * Harry Beck–Style Octilinear Schematic Layout & Routing Engine
 *
 * Orchestrates hybrid geographic/quantile projection, collision-free grid snapping,
 * strict 0°/45°/90° octilinear line routing with parallel track offsets & corner fillets,
 * collision-avoiding 8-direction label placement, and stylized river ribbons.
 */

import { getLinesForMode } from './colours.js';
import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  createBeckProjector,
  snapStationsToGrid,
} from './beck/projection.js';
import {
  orderLineStations,
  buildRoundedSvgPath,
  routeHeritageLines,
} from './beck/octilinearRouting.js';
import { placeStationLabels } from './beck/labelPlacement.js';
import { buildSchematicGeography } from './beck/geographyRibbons.js';

export { CANVAS_WIDTH, CANVAS_HEIGHT, buildRoundedSvgPath };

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

  // 2. Group & order stations into transit corridors for the active mode
  const stationById = new Map(stations.map((s) => [s.id, s]));
  const rawLineGroups = lineDefs.map((lineDef) => {
    const memberIds = stations
      .filter((s) =>
        mode === 'period' ? s.period === lineDef.id : s.designations.includes(lineDef.id)
      )
      .map((s) => s.id);
    return {
      ...lineDef,
      stationIds: orderLineStations(memberIds, nodePositions),
    };
  });

  // 3. Route octilinear lines with parallel lane offsets & fillets
  const { routedLines, allSegments, stationTangents } = routeHeritageLines(
    rawLineGroups,
    nodePositions,
    allNodeCoords
  );

  // 4. Map station memberships & compute collision-avoiding 8-direction labels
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

  const labelPlacementMap = placeStationLabels(
    stations,
    nodePositions,
    stationLinesMap,
    allNodeCoords,
    allSegments,
    routedLines
  );

  // 5. Assemble final positioned stations
  const positionedStations = stations.map((s) => {
    const pos = nodePositions.get(s.id);
    const activeMemberships = stationLinesMap.get(s.id) || [];
    const activeLineIds = activeMemberships.map((m) => m.lineId);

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

    let nx = -ty;
    let ny = tx;
    const lbl = labelPlacementMap.get(s.id);
    if (lbl) {
      if (nx * (lbl.x - pos.x) + ny * (lbl.y - pos.y) < 0) {
        nx = -nx;
        ny = -ny;
      }
    }

    const isInterchange = s.designations.length > 1 || activeLineIds.length > 1;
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

  // 6. Compute bounding box & stylized river ribbons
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
