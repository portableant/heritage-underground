import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionCache } from '../src/utils/sessionCache.js';
import { parsePassportJson } from '../src/hooks/useVisitedSites.js';
import { bboxFromCenterRadius } from '../src/utils/postcodesApi.js';

test('parsePassportJson accepts v1 arrays, v1 visitedIds objects, and v2 entries with notes & dates', () => {
  const fromV1Obj = parsePassportJson(
    JSON.stringify({ app: 'NHLE', visitedIds: ['1010140', 1257222, '  '] })
  );
  assert.deepEqual(Object.keys(fromV1Obj), ['1010140', '1257222']);
  assert.deepEqual(fromV1Obj['1010140'], { visitedAt: '', note: '' });

  const fromArr = parsePassportJson(JSON.stringify(['1000001']));
  assert.deepEqual(Object.keys(fromArr), ['1000001']);

  const fromV2 = parsePassportJson(
    JSON.stringify({
      version: 2,
      visitedIds: ['1010140', '1257222'],
      entries: {
        1010140: { visitedAt: '2026-08-14', note: 'Solstice sunrise visit' },
      },
    })
  );
  assert.deepEqual(fromV2['1010140'], {
    visitedAt: '2026-08-14',
    note: 'Solstice sunrise visit',
  });
  assert.deepEqual(fromV2['1257222'], { visitedAt: '', note: '' });

  assert.throws(() => parsePassportJson(JSON.stringify({ foo: 'bar' })));
});

test('createSessionCache caches values including null and evicts oldest beyond maxEntries', () => {
  const cache = createSessionCache('test-ns', 2);
  assert.equal(cache.get('a').hit, false);
  cache.set('a', null);
  assert.deepEqual(cache.get('a'), { hit: true, value: null });

  cache.set('b', { ok: 1 });
  cache.set('c', { ok: 2 });
  assert.equal(cache.get('a').hit, false);
  assert.deepEqual(cache.get('c'), { hit: true, value: { ok: 2 } });
});

test('bboxFromCenterRadius produces valid WGS84 bounding box around York', () => {
  const [minLng, minLat, maxLng, maxLat] = bboxFromCenterRadius(53.959, -1.081, 5);
  assert.ok(minLng < -1.081 && maxLng > -1.081);
  assert.ok(minLat < 53.959 && maxLat > 53.959);
});
