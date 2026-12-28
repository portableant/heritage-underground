#!/usr/bin/env node
/**
 * Automated Live NHLE Data Integrity Verification (`npm run verify:nhle`)
 *
 * Audits every unique site across `src/utils/sampleNhleData.js` and `public/presets/*.json`
 * against Historic England's live NHLE ArcGIS FeatureServer:
 * - Asserts every ListEntry ID is numeric, unique per site, and exists on Historic England's live NHLE
 * - Asserts every site's WGS84 coordinates match Historic England's official geometry centroid
 * - Checks octilinear routing across all preset packs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { SAMPLE_NHLE_DATA } from '../src/utils/sampleNhleData.js';
import { parseNhleInput } from '../src/utils/nhleSchema.js';
import { computeBeckSchematic } from '../src/utils/beckRouter.js';

const NHLE_BASE =
  'https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/arcgis/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer';

function centroid(geom) {
  if (!geom || !geom.coordinates) return null;
  if (geom.type === 'Point') return geom.coordinates;
  const pts = [];
  const walk = (arr) => {
    if (!Array.isArray(arr)) return;
    if (typeof arr[0] === 'number' && typeof arr[1] === 'number') pts.push(arr);
    else arr.forEach(walk);
  };
  walk(geom.coordinates);
  if (!pts.length) return null;
  let sx = 0;
  let sy = 0;
  pts.forEach(([x, y]) => {
    sx += x;
    sy += y;
  });
  return [sx / pts.length, sy / pts.length];
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLng = (lng2 - lng1) * rad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function main() {
  const presetDir = path.resolve(process.cwd(), 'public/presets');
  const sites = new Map();

  SAMPLE_NHLE_DATA.forEach((s) => sites.set(s.name, s));
  const presetFiles = fs.readdirSync(presetDir).filter((f) => f.endsWith('.json'));

  // 1. Offline schematic geometry check across all preset packs
  for (const file of presetFiles) {
    const raw = fs.readFileSync(path.join(presetDir, file), 'utf8');
    const recs = parseNhleInput(raw, file);
    recs.forEach((r) => {
      assert.match(r.listEntry, /^\d+$/, `Non-numeric ListEntry in ${file}: ${r.listEntry}`);
      if (!sites.has(r.name)) sites.set(r.name, r);
    });
    const layout = computeBeckSchematic(recs, 'designation');
    for (const line of layout.lines) {
      for (const seg of line.segments) {
        if (Math.hypot(seg.b.x - seg.a.x, seg.b.y - seg.a.y) < 12) continue;
        const deg = ((Math.atan2(seg.b.y - seg.a.y, seg.b.x - seg.a.x) * 180) / Math.PI + 360) % 45;
        const err = Math.min(deg, 45 - deg);
        assert.ok(err <= 1.0, `Non-octilinear segment (${err.toFixed(2)}°) in ${file}`);
      }
    }
  }
  console.log(`Offline geometry check passed for ${presetFiles.length} preset packs (${sites.size} unique sites).`);

  if (process.argv.includes('--offline')) {
    console.log('Skipping live Historic England API check (--offline).');
    return;
  }

  // 2. Live Historic England FeatureServer existence & geographic distance verification
  const allIds = Array.from(new Set(Array.from(sites.values()).map((s) => Number(s.listEntry))));
  assert.equal(allIds.length, sites.size, 'Duplicate ListEntry IDs detected across distinct site names!');

  const byId = new Map();
  await Promise.all(
    [0, 6, 7, 8, 9, 10].map(async (layerId) => {
      const url = `${NHLE_BASE}/${layerId}/query?where=${encodeURIComponent(
        `ListEntry IN (${allIds.join(',')})`
      )}&outFields=ListEntry,Name,NGR&outSR=4326&f=geojson&resultRecordCount=500`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} querying NHLE layer ${layerId}`);
      const data = await res.json();
      (data.features || []).forEach((f) => {
        const id = String(f.properties.ListEntry);
        byId.set(id, {
          layerId,
          name: f.properties.Name,
          ngr: f.properties.NGR,
          coords: centroid(f.geometry),
        });
      });
    })
  );

  let failures = 0;
  for (const s of sites.values()) {
    const rec = byId.get(String(s.listEntry));
    if (!rec) {
      console.error(`MISSING ON LIVE NHLE: "${s.name}" (#${s.listEntry})`);
      failures += 1;
      continue;
    }
    const distKm = rec.coords ? haversineKm(s.lat, s.lng, rec.coords[1], rec.coords[0]) : 9999;
    const maxKm = rec.layerId === 10 ? 40 : 4;
    if (distKm > maxKm) {
      console.error(
        `COORDINATE MISMATCH (${distKm.toFixed(1)}km): "${s.name}" (#${s.listEntry}) vs NHLE "${rec.name}"`
      );
      failures += 1;
    }
  }

  assert.equal(failures, 0, `Live NHLE verification failed with ${failures} mismatch(es).`);
  console.log(`Live Historic England NHLE check PASSED: ${sites.size}/${sites.size} verified (0 mismatches).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
