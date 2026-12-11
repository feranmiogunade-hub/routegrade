import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createSavedLocationsStore } from '../src/storage/savedLocationsStore.js';
import { analyzeRouteTerrainAndPhysics } from '../src/physicsEngine.js';

function makeTempStore() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'routegrade-saved-'));
  const filePath = path.join(dir, 'saved.json');
  return { dir, store: createSavedLocationsStore(filePath), filePath };
}

test('savedLocationsStore persists locations and blends multi-trip road refinements', () => {
  const { dir, store } = makeTempStore();
  try {
    const first = store.saveOrRefineLocation({
      name: 'Emeka Drinks Depot (Nnobi)',
      address: 'Nkwo Nnobi Market, Nnobi, Anambra',
      lat: 6.04764,
      lon: 6.94865,
      roadStatus: 'rough',
      observedSpeedKmh: 20,
      delayMinutes: 8,
      impactRadiusKm: 2.0,
      note: 'Heavy potholes on approach',
    });

    assert.equal(first.action, 'saved');
    assert.equal(first.location.reportCount, 1);
    assert.equal(first.location.refinedSpeedKmh, 20);
    assert.equal(first.location.confidencePct, 65);

    // Next trip along same road logs worsening mud/flood delay
    const second = store.refineLocationById(first.location.id, {
      roadStatus: 'severe',
      observedSpeedKmh: 12,
      delayMinutes: 14,
      note: '2nd trip after rainfall: flooded gully',
    });

    assert.equal(second.reportCount, 2);
    assert.equal(second.roadStatus, 'severe');
    // 0.65 * 12 + 0.35 * 20 = 14.8 -> 15 km/h blended speed
    assert.equal(second.refinedSpeedKmh, 15);
    assert.ok(second.refinedDelayMinutes > 10);
    assert.ok(second.confidencePct > 65);
    assert.equal(second.tripReports.length, 2);

    // Persistence verified by reopening store from disk
    const reopened = createSavedLocationsStore(store.filePath);
    assert.equal(reopened.listLocations().length, 1);
    assert.equal(reopened.listLocations()[0].reportCount, 2);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('analyzeRouteTerrainAndPhysics refines KM, speed, and slowdown zones when traveling past saved road status', () => {
  const leg = {
    fromName: 'Onitsha Plant',
    toName: 'Nnewi',
    summary: { lengthKm: 10, durationSec: 720 },
    coords: [
      [6.100, 6.900],
      [6.050, 6.900],
      [6.010, 6.900],
    ],
    cumDistsM: [0, 5500, 10000],
    rangeHeight: [
      [0, 100],
      [2500, 100],
      [5000, 100],
      [7500, 100],
      [10000, 100],
    ],
    edges: [{ begin_shape_index: 0, end_shape_index: 2, speed: 60, surface: 'paved_smooth', road_class: 'primary' }],
    maneuvers: [],
  };

  const truck = {
    grossWeightTons: 44.5,
    cargoLoadTons: 30,
    engineHp: 340,
    topSpeedKmh: 50,
    baseFuelLPer100Km: 50,
  };

  const baseline = analyzeRouteTerrainAndPhysics({
    legs: [leg],
    truck,
    calibration: { climbWeight: 0.28, descentWeight: 0.12, slowdownWeight: 0.22 },
  });

  const savedCheckpoint = {
    id: 'loc-test-bad-road',
    name: 'Obosi Bad Junction',
    lat: 6.050,
    lon: 6.900,
    roadStatus: 'rough',
    roadLabel: 'Bad Road / Heavy Potholes',
    roadShortLabel: 'Bad Road',
    impactRadiusKm: 2.5,
    refinedSpeedKmh: 16,
    refinedSpeedFactor: 0.56,
    refinedCrrExtra: 0.012,
    refinedDelayMinutes: 6,
    reportCount: 2,
    confidencePct: 79,
  };

  const refined = analyzeRouteTerrainAndPhysics({
    legs: [leg],
    truck,
    calibration: { climbWeight: 0.28, descentWeight: 0.12, slowdownWeight: 0.22 },
    roadRefinements: [savedCheckpoint],
  });

  assert.ok(refined.summary.adjustedKm > baseline.summary.adjustedKm);
  assert.ok(refined.summary.truckDurationSec > baseline.summary.truckDurationSec + 300);
  assert.ok(refined.summary.estimatedFuelLiters > baseline.summary.estimatedFuelLiters);
  assert.equal(refined.appliedRefinements.length, 1);
  assert.equal(refined.appliedRefinements[0].name, 'Obosi Bad Junction');
  assert.ok(refined.slowdownZones.some((z) => z.reason === 'field_road_condition'));
});
