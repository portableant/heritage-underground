/**
 * TfL-Style Heritage Journey Planner
 *
 * Computes the optimal transit path between any two NHLE stations across the active
 * schematic network, minimising interchange transfers first and total hops second.
 */

import { LINE_LOOKUP } from './colours.js';

/**
 * Find the best route between `fromId` and `toId` using the current schematic layout.
 * Returns null if unreachable, or a structured journey object with legs, transfers, and highlight sets.
 */
export function planHeritageJourney(layout, fromId, toId) {
  if (!layout || !fromId || !toId || fromId === toId) return null;

  const stationById = new Map(layout.stations.map((s) => [s.id, s]));
  const startStation = stationById.get(fromId);
  const endStation = stationById.get(toId);
  if (!startStation || !endStation) return null;

  // Build adjacency list per (stationId, lineId) from routed line corridors
  const lineNeighbors = new Map(); // `${stationId}::${lineId}` -> Array<nextStationId>
  const stationLines = new Map(); // stationId -> Set<lineId>

  layout.lines.forEach((line) => {
    const ids = line.stationIds || [];
    for (let i = 0; i < ids.length; i += 1) {
      const sid = ids[i];
      if (!stationLines.has(sid)) stationLines.set(sid, new Set());
      stationLines.get(sid).add(line.id);

      const key = `${sid}::${line.id}`;
      if (!lineNeighbors.has(key)) lineNeighbors.set(key, []);
      if (i > 0) lineNeighbors.get(key).push(ids[i - 1]);
      if (i < ids.length - 1) lineNeighbors.get(key).push(ids[i + 1]);
    }
  });

  const startLines = Array.from(stationLines.get(fromId) || []);
  if (startLines.length === 0) return null;

  // Dijkstra on state = `${stationId}::${lineId}`
  // Cost = transfers * 100 + hops (strongly prefers staying on the same line, like TfL)
  const dist = new Map();
  const prev = new Map();
  const pq = [];

  startLines.forEach((lineId) => {
    const state = `${fromId}::${lineId}`;
    dist.set(state, 0);
    pq.push({ state, stationId: fromId, lineId, cost: 0 });
  });

  let goalState = null;
  let goalCost = Infinity;

  while (pq.length > 0) {
    pq.sort((a, b) => a.cost - b.cost);
    const curr = pq.shift();
    if (curr.cost > (dist.get(curr.state) ?? Infinity)) continue;

    if (curr.stationId === toId) {
      if (curr.cost < goalCost) {
        goalCost = curr.cost;
        goalState = curr.state;
      }
      break;
    }

    // 1. Travel one stop along current line (cost +1)
    const neighbours = lineNeighbors.get(curr.state) || [];
    for (const nextSid of neighbours) {
      const nextState = `${nextSid}::${curr.lineId}`;
      const nextCost = curr.cost + 1;
      if (nextCost < (dist.get(nextState) ?? Infinity)) {
        dist.set(nextState, nextCost);
        prev.set(nextState, { from: curr.state, action: 'ride', lineId: curr.lineId });
        pq.push({ state: nextState, stationId: nextSid, lineId: curr.lineId, cost: nextCost });
      }
    }

    // 2. Transfer to another line serving this station (cost +100)
    const linesHere = stationLines.get(curr.stationId) || new Set();
    for (const otherLineId of linesHere) {
      if (otherLineId === curr.lineId) continue;
      const nextState = `${curr.stationId}::${otherLineId}`;
      const nextCost = curr.cost + 100;
      if (nextCost < (dist.get(nextState) ?? Infinity)) {
        dist.set(nextState, nextCost);
        prev.set(nextState, { from: curr.state, action: 'transfer', lineId: otherLineId });
        pq.push({ state: nextState, stationId: curr.stationId, lineId: otherLineId, cost: nextCost });
      }
    }
  }

  if (!goalState) return null;

  // Reconstruct state sequence
  const chain = [];
  let cursor = goalState;
  while (cursor) {
    const [stationId, lineId] = cursor.split('::');
    const step = prev.get(cursor);
    chain.push({ stationId, lineId, action: step?.action || 'start' });
    cursor = step?.from || null;
  }
  chain.reverse();

  // Group into clear transit legs (each leg = continuous ride on a single line)
  const legs = [];
  let currentLeg = null;

  for (let i = 0; i < chain.length; i += 1) {
    const node = chain[i];
    if (!currentLeg || currentLeg.lineId !== node.lineId) {
      if (currentLeg && currentLeg.stationIds.length > 1) {
        legs.push(currentLeg);
      }
      currentLeg = {
        lineId: node.lineId,
        lineName: LINE_LOOKUP[node.lineId]?.name || node.lineId,
        shortName: LINE_LOOKUP[node.lineId]?.shortName || node.lineId,
        stationIds: [node.stationId],
      };
    } else if (currentLeg.stationIds[currentLeg.stationIds.length - 1] !== node.stationId) {
      currentLeg.stationIds.push(node.stationId);
    }
  }
  if (currentLeg && currentLeg.stationIds.length > 1) {
    legs.push(currentLeg);
  }

  const allStationIds = new Set();
  const allLineIds = new Set();
  const transferStationIds = new Set();
  let totalStops = 0;

  legs.forEach((leg, idx) => {
    allLineIds.add(leg.lineId);
    leg.stationIds.forEach((sid) => allStationIds.add(sid));
    totalStops += Math.max(0, leg.stationIds.length - 1);
    if (idx > 0) {
      transferStationIds.add(leg.stationIds[0]);
    }
  });

  // Build ordered station coordinate sequence for visual overlay highlight
  const legPolylines = legs.map((leg) => ({
    lineId: leg.lineId,
    stations: leg.stationIds.map((sid) => stationById.get(sid)).filter(Boolean),
  }));

  return {
    from: startStation,
    to: endStation,
    legs: legs.map((leg) => ({
      ...leg,
      fromStation: stationById.get(leg.stationIds[0]),
      toStation: stationById.get(leg.stationIds[leg.stationIds.length - 1]),
      stops: leg.stationIds.length - 1,
      stations: leg.stationIds.map((sid) => stationById.get(sid)).filter(Boolean),
    })),
    totalStops,
    transfers: Math.max(0, legs.length - 1),
    stationIds: allStationIds,
    lineIds: allLineIds,
    transferStationIds,
    legPolylines,
  };
}
