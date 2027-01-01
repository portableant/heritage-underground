import test from 'node:test';
import assert from 'node:assert/strict';
import {
  normaliseNhleRecord,
  parseNhleInput,
  osgbToWgs84,
} from '../src/utils/nhleSchema.js';

test('osgbToWgs84 converts known Ordnance Survey Easting/Northing near Stonehenge', () => {
  // SU 122 422 -> Easting 412200, Northing 142200
  const { lat, lng } = osgbToWgs84(412200, 142200);
  assert.ok(lat > 51.17 && lat < 51.19, `Expected lat near 51.178, got ${lat}`);
  assert.ok(lng > -1.84 && lng < -1.81, `Expected lng near -1.826, got ${lng}`);
});

test('parseNhleInput parses GeoJSON FeatureCollection with NHLE attributes', () => {
  const geojson = JSON.stringify({
    type: 'FeatureCollection',
    features: [
      {
        type: 'Feature',
        geometry: { type: 'Point', coordinates: [-1.0819, 53.9623] },
        properties: {
          ListEntry: '1257222',
          Name: 'York Minster',
          Grade: 'I',
          County: 'North Yorkshire',
          Period: 'Medieval',
        },
      },
    ],
  });

  const records = parseNhleInput(geojson, 'york.geojson');
  assert.equal(records.length, 1);
  assert.equal(records[0].listEntry, '1257222');
  assert.equal(records[0].name, 'York Minster');
  assert.ok(records[0].designations.includes('grade-i'));
  assert.equal(records[0].period, 'medieval');
});

test('parseNhleInput parses CSV input with quoted fields and coordinates', () => {
  const csv = [
    'ListEntry,Name,Grade,Latitude,Longitude,County,Summary',
    '1010140,"Stonehenge, Avebury and Associated Sites",Scheduled Monument,51.1789,-1.8262,Wiltshire,"Prehistoric Neolithic stone circle."',
  ].join('\n');

  const records = parseNhleInput(csv, 'sites.csv');
  assert.equal(records.length, 1);
  assert.equal(records[0].listEntry, '1010140');
  assert.equal(records[0].county, 'Wiltshire');
  assert.equal(records[0].period, 'prehistoric');
  assert.ok(records[0].designations.includes('scheduled-monument'));
});

test('normaliseNhleRecord enforces valid coordinates and deduplicates designations', () => {
  const rec = normaliseNhleRecord(
    {
      listEntry: '1000001',
      name: 'Test Abbey',
      lat: 52.5,
      lng: -1.5,
      designations: ['grade-i', 'grade-i', 'scheduled-monument'],
      atRisk: true,
    },
    0
  );
  assert.equal(rec.designations.length, 2);
  assert.equal(rec.atRisk, true);
  assert.ok(rec.listUrl.includes('1000001'));
});

test('parseNhleInput throws a helpful error on empty or invalid input', () => {
  assert.throws(() => parseNhleInput('[]', 'empty.json'));
});
