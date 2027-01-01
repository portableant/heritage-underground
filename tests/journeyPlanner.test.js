import test from 'node:test';
import assert from 'node:assert/strict';
import { planHeritageJourney } from '../src/utils/journeyPlanner.js';

const mockLayout = {
  stations: [
    { id: 'a', name: 'Alpha Abbey', shortName: 'Alpha', lat: 51.5, lng: -0.1 },
    { id: 'b', name: 'Beta Castle', shortName: 'Beta', lat: 51.6, lng: -0.2 },
    { id: 'c', name: 'Gamma Hall', shortName: 'Gamma', lat: 51.7, lng: -0.3 },
    { id: 'd', name: 'Delta Fort', shortName: 'Delta', lat: 51.8, lng: -0.4 },
    { id: 'z', name: 'Isolated Wreck', shortName: 'Isolated', lat: 50.1, lng: -5.5 },
  ],
  lines: [
    { id: 'grade-i', shortName: 'Grade I', stationIds: ['a', 'b', 'c'] },
    { id: 'scheduled-monument', shortName: 'Scheduled', stationIds: ['b', 'd'] },
    { id: 'protected-wreck', shortName: 'Wrecks', stationIds: ['z'] },
  ],
};

test('planHeritageJourney finds a direct single-line route with 0 transfers', () => {
  const journey = planHeritageJourney(mockLayout, 'a', 'c');
  assert.ok(journey);
  assert.equal(journey.transfers, 0);
  assert.equal(journey.totalStops, 2);
  assert.equal(journey.legs.length, 1);
  assert.equal(journey.legs[0].lineId, 'grade-i');
});

test('planHeritageJourney finds a multi-line route through an interchange hub', () => {
  const journey = planHeritageJourney(mockLayout, 'a', 'd');
  assert.ok(journey);
  assert.equal(journey.transfers, 1);
  assert.equal(journey.totalStops, 2);
  assert.equal(journey.legs.length, 2);
  assert.equal(journey.legs[0].toStation.id, 'b');
  assert.equal(journey.legs[1].fromStation.id, 'b');
  assert.ok(journey.stationIds.has('a') && journey.stationIds.has('b') && journey.stationIds.has('d'));
});

test('planHeritageJourney returns null for disconnected or identical stations', () => {
  assert.equal(planHeritageJourney(mockLayout, 'a', 'z'), null);
  assert.equal(planHeritageJourney(mockLayout, 'a', 'a'), null);
});
