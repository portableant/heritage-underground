/**
 * Stylized Harry Beck Octilinear River Ribbons (Thames, Severn Estuary, Humber)
 */

import { GRID_STEP } from './projection.js';
import { octilinearWaypoints, buildRoundedSvgPath } from './octilinearRouting.js';

const THAMES_GEO = [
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

const SEVERN_GEO = [
  [52.35, -2.28],
  [51.85, -2.26],
  [51.58, -2.62],
  [51.35, -3.15],
  [51.18, -3.95],
];

const HUMBER_GEO = [
  [53.95, -1.08],
  [53.72, -0.68],
  [53.68, -0.12],
  [53.62, 0.45],
];

/**
 * Compute stylized schematic geographic context ribbons in the same Beck projection space.
 */
export function buildSchematicGeography(project, stations) {
  const inEngland = stations.some(
    (s) => s.lat > 49.5 && s.lat < 56.2 && s.lng > -6.8 && s.lng < 2.2
  );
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
      const mids = octilinearWaypoints(rawPts[i], rawPts[i + 1]);
      mids.forEach((m) => octPts.push(m));
      octPts.push(rawPts[i + 1]);
    }
    return {
      points: octPts,
      path: buildRoundedSvgPath(octPts, cornerRadius),
    };
  };

  const thames = snapOctilinearRibbon(THAMES_GEO, 28);
  const severn = snapOctilinearRibbon(SEVERN_GEO, 24);
  const humber = snapOctilinearRibbon(HUMBER_GEO, 22);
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
