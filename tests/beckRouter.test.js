import test from 'node:test';
import assert from 'node:assert/strict';
import { SAMPLE_NHLE_DATA } from '../src/utils/sampleNhleData.js';
import { normaliseNhleRecord } from '../src/utils/nhleSchema.js';
import { computeBeckSchematic, CANVAS_WIDTH, CANVAS_HEIGHT } from '../src/utils/beckRouter.js';
import { measureLabelRect } from '../src/utils/beck/labelPlacement.js';

const sampleRecords = SAMPLE_NHLE_DATA.map((r, i) => normaliseNhleRecord(r, i));

test('computeBeckSchematic produces collision-free stations on the grid', () => {
  const layout = computeBeckSchematic(sampleRecords, 'designation');
  assert.equal(layout.stations.length, sampleRecords.length);
  assert.equal(layout.width, CANVAS_WIDTH);
  assert.equal(layout.height, CANVAS_HEIGHT);

  const seenCells = new Set();
  for (const s of layout.stations) {
    const key = `${s.gx},${s.gy}`;
    assert.ok(!seenCells.has(key), `Duplicate grid cell at ${key} (${s.name})`);
    seenCells.add(key);
    assert.ok(s.label && Array.isArray(s.label.lines) && s.label.lines.length >= 1);
  }
});

test('computeBeckSchematic routes strictly octilinear (0°, 45°, 90°) segments', () => {
  const layout = computeBeckSchematic(sampleRecords, 'designation');
  let checkedSegments = 0;

  for (const line of layout.lines) {
    for (const seg of line.segments) {
      const dx = Math.abs(seg.b.x - seg.a.x);
      const dy = Math.abs(seg.b.y - seg.a.y);
      if (Math.hypot(dx, dy) < 12) continue; // ignore short parallel lane transition jogs
      const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
      const nearestOct = Math.round(angleDeg / 45) * 45;
      assert.ok(
        Math.abs(angleDeg - nearestOct) < 2.5,
        `Non-octilinear segment on ${line.id}: ${angleDeg.toFixed(1)}°`
      );
      checkedSegments += 1;
    }
  }
  assert.ok(checkedSegments > 20, 'Expected substantial octilinear segments to be checked');
});

test('computeBeckSchematic works cleanly in period mode and on empty input', () => {
  const periodLayout = computeBeckSchematic(sampleRecords, 'period');
  assert.equal(periodLayout.lines.length, 6);
  assert.equal(periodLayout.stations.length, sampleRecords.length);

  const empty = computeBeckSchematic([], 'designation');
  assert.equal(empty.stations.length, 0);
  assert.equal(empty.lines.length, 0);
});

test('computeBeckSchematic separates overlapping parallel corridors and avoids label collisions', () => {
  for (const mode of ['designation', 'period']) {
    const layout = computeBeckSchematic(sampleRecords, mode);

    // Zero superimposed collinear line segments across distinct lines
    const segs = layout.lines.flatMap((l) =>
      l.segments.filter((s) => Math.hypot(s.b.x - s.a.x, s.b.y - s.a.y) > 4)
    );
    for (let i = 0; i < segs.length; i += 1) {
      for (let j = i + 1; j < segs.length; j += 1) {
        const s1 = segs[i];
        const s2 = segs[j];
        if (s1.lineId === s2.lineId) continue;
        const dx1 = s1.b.x - s1.a.x;
        const dy1 = s1.b.y - s1.a.y;
        const l1 = Math.hypot(dx1, dy1);
        const dx2 = s2.b.x - s2.a.x;
        const dy2 = s2.b.y - s2.a.y;
        const l2 = Math.hypot(dx2, dy2);
        const ux1 = dx1 / l1;
        const uy1 = dy1 / l1;
        const ux2 = dx2 / l2;
        const uy2 = dy2 / l2;
        if (Math.abs(ux1 * uy2 - uy1 * ux2) > 0.05) continue;
        const perp = Math.abs((s2.a.x - s1.a.x) * -uy1 + (s2.a.y - s1.a.y) * ux1);
        const p2a = (s2.a.x - s1.a.x) * ux1 + (s2.a.y - s1.a.y) * uy1;
        const p2b = (s2.b.x - s1.a.x) * ux1 + (s2.b.y - s1.a.y) * uy1;
        const ov = Math.min(l1, Math.max(p2a, p2b)) - Math.max(0, Math.min(p2a, p2b));
        if (ov > 10) {
          assert.ok(
            perp >= 6.5,
            `[${mode}] Parallel overlap too close (${perp.toFixed(1)}px) between ${s1.lineId} and ${s2.lineId}`
          );
        }
      }
    }

    // Zero label-to-label overlaps
    const rects = layout.stations.map((s) => ({
      name: s.shortName || s.name,
      ...measureLabelRect(s.label.x, s.label.y, s.label.anchor, s.label.lines, s.isInterchange),
    }));
    for (let i = 0; i < rects.length; i += 1) {
      for (let j = i + 1; j < rects.length; j += 1) {
        const a = rects[i];
        const b = rects[j];
        const overlaps = !(
          a.x + a.w + 2 < b.x ||
          b.x + b.w + 2 < a.x ||
          a.y + a.h + 2 < b.y ||
          b.y + b.h + 2 < a.y
        );
        assert.ok(!overlaps, `[${mode}] Label overlap between "${a.name}" and "${b.name}"`);
      }
    }
  }
});

test('computeBeckSchematic preserves relative geographic N/S and E/W ordering', () => {
  const layout = computeBeckSchematic(sampleRecords, 'designation');
  const lats = layout.stations.map((s) => s.lat);
  const lngs = layout.stations.map((s) => s.lng);
  const latSpan = Math.max(...lats) - Math.min(...lats);
  const lngSpan = Math.max(...lngs) - Math.min(...lngs);

  const battersea = layout.stations.find((s) => s.name.toLowerCase().includes('battersea'));
  assert.ok(battersea, 'Expected Battersea station in sample dataset');

  for (const other of layout.stations) {
    if (other.id === battersea.id) continue;
    if (other.lat < battersea.lat - 0.01) {
      assert.ok(
        other.gy >= battersea.gy,
        `Expected ${other.name} (south of Battersea) not to sit above Battersea`
      );
    }
  }

  let nsInversions = 0;
  let ewInversions = 0;
  for (let i = 0; i < layout.stations.length; i += 1) {
    for (let j = i + 1; j < layout.stations.length; j += 1) {
      const a = layout.stations[i];
      const b = layout.stations[j];
      if (Math.abs(a.lat - b.lat) > latSpan * 0.01) {
        if ((a.lat > b.lat && a.gy > b.gy) || (a.lat < b.lat && a.gy < b.gy)) nsInversions += 1;
      }
      if (Math.abs(a.lng - b.lng) > lngSpan * 0.01) {
        if ((a.lng > b.lng && a.gx < b.gx) || (a.lng < b.lng && a.gx > b.gx)) ewInversions += 1;
      }
    }
  }

  assert.equal(nsInversions, 0, `Expected zero significant N/S inversions, got ${nsInversions}`);
  assert.equal(ewInversions, 0, `Expected zero significant E/W inversions, got ${ewInversions}`);
});
