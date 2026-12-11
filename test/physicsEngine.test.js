import test from 'node:test';
import assert from 'node:assert/strict';
import {
  cumulativeDistances,
  decodePolyline,
  encodePolyline,
  estimateMinCurveRadius,
  haversineMeters
} from '../src/polyline.js';
import {
  analyzeRouteTerrainAndPhysics,
  combineOutboundAndReturn,
  computeClimbSpeedKmh,
  computeCurveSpeedKmh,
  computeDescentSpeedKmh
} from '../src/physicsEngine.js';

test('polyline encode/decode round-trip precision 6', () => {
  const pts = [
    [6.4486, 3.3596],
    [7.3345, 3.8825],
    [9.0579, 7.4951]
  ];
  const encoded = encodePolyline(pts, 6);
  const decoded = decodePolyline(encoded, 6);
  assert.equal(decoded.length, 3);
  for (let i = 0; i < pts.length; i++) {
    assert.ok(Math.abs(decoded[i][0] - pts[i][0]) < 1e-5);
    assert.ok(Math.abs(decoded[i][1] - pts[i][1]) < 1e-5);
  }
});

test('estimateMinCurveRadius detects sharp hairpin bends vs straight roads', () => {
  // Straight ~500m line northwards
  const straight = [];
  for (let i = 0; i <= 10; i++) {
    straight.push([6.5 + i * 0.00045, 3.4]);
  }
  const straightDists = cumulativeDistances(straight);
  const straightCurve = estimateMinCurveRadius(straight, straightDists, 0, straightDists[straightDists.length - 1]);
  assert.equal(straightCurve.minRadiusM, Infinity);

  // Sharp 90-degree turn over ~50m chords
  const hairpin = [
    [6.5, 3.4],
    [6.50045, 3.4], // ~50m north
    [6.5009, 3.4],  // ~50m north
    [6.5009, 3.40045], // ~50m east (90 deg right turn)
    [6.5009, 3.4009]
  ];
  const hairpinDists = cumulativeDistances(hairpin);
  const hairpinCurve = estimateMinCurveRadius(hairpin, hairpinDists, 0, hairpinDists[hairpinDists.length - 1]);
  assert.ok(hairpinCurve.minRadiusM < 80, `Expected tight radius < 80m, got ${hairpinCurve.minRadiusM}`);

  const curveSpeed = computeCurveSpeedKmh(hairpinCurve.minRadiusM, { heightM: 4.1, grossWeightTons: 35, topSpeedKmh: 80 });
  assert.ok(curveSpeed < 45, `Expected truck to slow below 45 km/h on sharp turn, got ${curveSpeed}`);
});

test('uphill tractive power physics slows heavier trucks more on steep climbs', () => {
  const lightTruck = { grossWeightTons: 12, engineHp: 220, topSpeedKmh: 85, heightM: 3.2, widthM: 2.3 };
  const heavySemi = { grossWeightTons: 35, engineHp: 400, topSpeedKmh: 80, heightM: 4.1, widthM: 2.55 };
  const overloadedTanker = { grossWeightTons: 45, engineHp: 380, topSpeedKmh: 75, heightM: 4.2, widthM: 2.55 };

  const flatSpeed = computeClimbSpeedKmh(0, heavySemi);
  assert.equal(flatSpeed, 80);

  const semiClimb7 = computeClimbSpeedKmh(7.0, heavySemi);
  const tankerClimb7 = computeClimbSpeedKmh(7.0, overloadedTanker);
  const lightClimb7 = computeClimbSpeedKmh(7.0, lightTruck);

  assert.ok(semiClimb7 > 20 && semiClimb7 < 42, `35t 400HP on 7% grade should crawl ~28-38 km/h, got ${semiClimb7}`);
  assert.ok(tankerClimb7 < semiClimb7, '45t 380HP tanker must climb slower than 35t 400HP semi');
  assert.ok(lightClimb7 > semiClimb7, 'Light 12t truck climbs faster than 35t semi');
});

test('3D distance, adjusted KM, and slowdown zone detection on flat vs 7% uphill leg', () => {
  // Build a straight 10km coordinate sequence
  const buildStraightLeg = (elevations) => {
    const coords = [];
    const latStep = 10000 / 111320 / 20; // 10km total across 21 points (500m each)
    for (let i = 0; i <= 20; i++) {
      coords.push([9.0 + i * latStep, 7.5]);
    }
    const cumDistsM = cumulativeDistances(coords);
    const totalM = cumDistsM[cumDistsM.length - 1];
    const rangeHeight = elevations.map((z, idx) => [(totalM * idx) / (elevations.length - 1), z]);
    return {
      fromName: 'Origin',
      toName: 'Summit',
      summary: { lengthKm: totalM / 1000, durationSec: 550 },
      coords,
      cumDistsM,
      rangeHeight,
      edges: [
        {
          begin_shape_index: 0,
          end_shape_index: 20,
          speed: 80,
          surface: 'paved_smooth',
          road_class: 'trunk',
          density: 2,
          names: ['Test Trunk Highway']
        }
      ],
      maneuvers: []
    };
  };

  const truck = {
    grossWeightTons: 35,
    cargoLoadTons: 22,
    engineHp: 400,
    topSpeedKmh: 80,
    heightM: 4.1,
    widthM: 2.55,
    lengthM: 16.5,
    axleLoadTons: 10,
    baseFuelLPer100Km: 38
  };
  const calibration = { climbWeight: 0.28, descentWeight: 0.12, slowdownWeight: 0.22 };

  // 1. Flat 10km road (elevation 200m everywhere)
  const flatElevs = new Array(21).fill(200);
  const flatRes = analyzeRouteTerrainAndPhysics({
    legs: [buildStraightLeg(flatElevs)],
    truck,
    calibration
  });

  assert.ok(Math.abs(flatRes.summary.flat2dKm - 10) < 0.05);
  assert.equal(flatRes.summary.true3dKm, flatRes.summary.flat2dKm);
  assert.equal(flatRes.summary.climbPenaltyKm, 0);
  assert.equal(flatRes.summary.adjustedKm, flatRes.summary.true3dKm);
  assert.equal(flatRes.summary.totalAscentM, 0);
  assert.equal(flatRes.slowdownZones.length, 0);

  // 2. Steep 7% climb over 10km (200m -> 900m)
  const climbElevs = Array.from({ length: 21 }, (_, idx) => 200 + idx * 35); // +35m per 500m = 7%
  const climbRes = analyzeRouteTerrainAndPhysics({
    legs: [buildStraightLeg(climbElevs)],
    truck,
    calibration
  });

  // Exact geometry: hypot(10, 0.7) = 10.02447 km (~24.5m terrain elongation)
  assert.ok(climbRes.summary.true3dKm > climbRes.summary.flat2dKm);
  assert.ok(climbRes.summary.terrainDeltaMeters >= 20 && climbRes.summary.terrainDeltaMeters <= 30);
  assert.ok(climbRes.summary.totalAscentM >= 690 && climbRes.summary.totalAscentM <= 710);
  assert.ok(climbRes.summary.climbPenaltyKm > 2.5, '7% climb over 10km should add >2.5 adjusted km');
  assert.ok(climbRes.summary.adjustedKm > climbRes.summary.true3dKm + 2.5);
  assert.ok(climbRes.summary.avgTruckSpeedKmh < 40, `Expected slow crawl avg speed <40, got ${climbRes.summary.avgTruckSpeedKmh}`);
  assert.ok(climbRes.summary.estimatedFuelLiters > flatRes.summary.estimatedFuelLiters + 3);
  assert.equal(climbRes.slowdownZones.length, 1);
  assert.equal(climbRes.slowdownZones[0].reason, 'steep_climb');

  // 3. Steep -7% descent checks engine-brake slowdown
  const descentElevs = Array.from({ length: 21 }, (_, idx) => 900 - idx * 35);
  const descentRes = analyzeRouteTerrainAndPhysics({
    legs: [buildStraightLeg(descentElevs)],
    truck,
    calibration
  });
  const expectedDescentCap = computeDescentSpeedKmh(-7.0, truck);
  assert.ok(descentRes.summary.avgTruckSpeedKmh <= expectedDescentCap + 1);
  assert.ok(descentRes.summary.descentPenaltyKm > 0.5);
  assert.equal(descentRes.slowdownZones[0].reason, 'steep_descent');
});

test('haversine distance sanity check Lagos to Ibadan ~115km straight line', () => {
  const m = haversineMeters(6.4486, 3.3596, 7.3345, 3.8825);
  assert.ok(m > 110000 && m < 120000);
});

test('combineOutboundAndReturn computes asymmetric To & Fro round-trip telemetry', () => {
  const coordsOut = [];
  const latStep = 10000 / 111320 / 20;
  for (let i = 0; i <= 20; i++) coordsOut.push([9.0 + i * latStep, 7.5]);
  const coordsRet = [...coordsOut].reverse();
  const cumOut = cumulativeDistances(coordsOut);
  const cumRet = cumulativeDistances(coordsRet);
  const totalM = cumOut[cumOut.length - 1];

  const legOut = {
    fromName: 'Base',
    toName: 'Hilltop',
    summary: { lengthKm: totalM / 1000, durationSec: 550 },
    coords: coordsOut,
    cumDistsM: cumOut,
    rangeHeight: Array.from({ length: 21 }, (_, idx) => [(totalM * idx) / 20, 200 + idx * 30]),
    edges: [{ begin_shape_index: 0, end_shape_index: 20, speed: 80, surface: 'paved_smooth', road_class: 'trunk', density: 2 }],
    maneuvers: []
  };
  const legRet = {
    fromName: 'Hilltop',
    toName: 'Base',
    summary: { lengthKm: totalM / 1000, durationSec: 550 },
    coords: coordsRet,
    cumDistsM: cumRet,
    rangeHeight: Array.from({ length: 21 }, (_, idx) => [(totalM * idx) / 20, 800 - idx * 30]),
    edges: [{ begin_shape_index: 0, end_shape_index: 20, speed: 80, surface: 'paved_smooth', road_class: 'trunk', density: 2 }],
    maneuvers: []
  };

  const loadedTruck = { grossWeightTons: 35, cargoLoadTons: 22, engineHp: 400, topSpeedKmh: 80, heightM: 4.1, widthM: 2.55, lengthM: 16.5, axleLoadTons: 10, baseFuelLPer100Km: 38 };
  const emptyTruck = { ...loadedTruck, grossWeightTons: 13, cargoLoadTons: 0, baseFuelLPer100Km: 26 };
  const cal = { climbWeight: 0.28, descentWeight: 0.12, slowdownWeight: 0.22 };

  const outRes = analyzeRouteTerrainAndPhysics({ legs: [legOut], truck: loadedTruck, calibration: cal });
  const retRes = analyzeRouteTerrainAndPhysics({ legs: [legRet], truck: emptyTruck, calibration: cal });
  const combined = combineOutboundAndReturn(outRes, retRes);

  assert.equal(combined.tripMode, 'round-trip');
  assert.equal(combined.returnTruck.cargoLoadTons, 0);
  assert.equal(combined.legs.length, 2);
  assert.equal(combined.legs[0].direction, 'outbound');
  assert.equal(combined.legs[1].direction, 'return');
  assert.ok(combined.outboundSummary.adjustedKm > combined.returnSummary.adjustedKm, 'Loaded uphill outbound should have higher adjusted KM than empty downhill return');
  assert.ok(Math.abs(combined.summary.adjustedKm - (outRes.summary.adjustedKm + retRes.summary.adjustedKm)) < 0.05);
  assert.ok(combined.segments[combined.segments.length - 1].endKm > combined.turnaroundKm * 1.9);
});

