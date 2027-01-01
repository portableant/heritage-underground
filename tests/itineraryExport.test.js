import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getOrderedJourneyStations,
  buildJourneyGpx,
  buildGoogleMapsJourneyUrl,
} from '../src/utils/itineraryExport.js';

const mockJourney = {
  from: { id: 'a', name: 'Tower of London', shortName: 'Tower of London', listEntry: '1002061', grade: 'WHS', county: 'Greater London', lat: 51.5081, lng: -0.0759 },
  to: { id: 'c', name: 'Stonehenge', shortName: 'Stonehenge', listEntry: '1010140', grade: 'WHS', county: 'Wiltshire', lat: 51.1789, lng: -1.8262 },
  legPolylines: [
    {
      lineId: 'world-heritage',
      stations: [
        { id: 'a', name: 'Tower of London', shortName: 'Tower of London', listEntry: '1002061', grade: 'WHS', county: 'Greater London', lat: 51.5081, lng: -0.0759 },
        { id: 'b', name: 'Windsor & Kew', shortName: 'Kew', listEntry: '1000830', grade: 'WHS', county: 'Greater London', lat: 51.4787, lng: -0.2956 },
      ],
    },
    {
      lineId: 'scheduled-monument',
      stations: [
        { id: 'b', name: 'Windsor & Kew', shortName: 'Kew', listEntry: '1000830', grade: 'WHS', county: 'Greater London', lat: 51.4787, lng: -0.2956 },
        { id: 'c', name: 'Stonehenge', shortName: 'Stonehenge', listEntry: '1010140', grade: 'WHS', county: 'Wiltshire', lat: 51.1789, lng: -1.8262 },
      ],
    },
  ],
};

test('getOrderedJourneyStations deduplicates interchange stations in route order', () => {
  const ordered = getOrderedJourneyStations(mockJourney);
  assert.deepEqual(
    ordered.map((s) => s.id),
    ['a', 'b', 'c']
  );
});

test('buildJourneyGpx emits valid escaped GPX 1.1 XML with waypoints and route points', () => {
  const gpx = buildJourneyGpx(mockJourney);
  assert.ok(gpx.startsWith('<?xml version="1.0"'));
  assert.ok(gpx.includes('<gpx version="1.1"'));
  assert.ok(gpx.includes('Windsor &amp; Kew'));
  assert.ok(gpx.includes('lat="51.508100" lon="-0.075900"'));
  assert.ok(gpx.includes('<rtept lat="51.178900" lon="-1.826200">'));
});

test('buildGoogleMapsJourneyUrl includes origin, destination, and intermediate waypoints', () => {
  const url = buildGoogleMapsJourneyUrl(mockJourney);
  assert.ok(url.startsWith('https://www.google.com/maps/dir/?'));
  assert.ok(url.includes('origin=51.50810%2C-0.07590'));
  assert.ok(url.includes('destination=51.17890%2C-1.82620'));
  assert.ok(url.includes('waypoints=51.47870%2C-0.29560'));
});
