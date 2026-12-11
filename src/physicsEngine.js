import { estimateMinCurveRadius, haversineMeters, interpolatePointAtDistance } from './polyline.js';

const GRAVITY = 9.81;
const AIR_DENSITY = 1.18;
const WATTS_PER_HP = 745.7;
const DRIVETRAIN_EFFICIENCY = 0.85;
const DIESEL_ENERGY_J_PER_L = 35_800_000;
const DIESEL_THERMAL_EFFICIENCY = 0.38;

const SURFACE_PROPS = {
  paved_smooth: { speedFactor: 1.0, crr: 0.0072, label: 'Smooth Paved' },
  paved: { speedFactor: 0.94, crr: 0.008, label: 'Paved' },
  paved_rough: { speedFactor: 0.72, crr: 0.011, label: 'Rough Paved' },
  compacted: { speedFactor: 0.56, crr: 0.014, label: 'Compacted' },
  dirt: { speedFactor: 0.44, crr: 0.018, label: 'Dirt / Laterite' },
  gravel: { speedFactor: 0.45, crr: 0.017, label: 'Gravel' },
  unpaved: { speedFactor: 0.42, crr: 0.018, label: 'Unpaved' }
};

const ROAD_CLASS_FALLBACK_SPEED = {
  motorway: 85,
  trunk: 75,
  primary: 65,
  secondary: 55,
  tertiary: 45,
  unclassified: 35,
  residential: 28,
  service_other: 20
};

export function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

/**
 * Light 3-point weighted smoothing [0.2, 0.6, 0.2] to eliminate 1m DEM quantization jitter
 * without flattening real hills or valleys.
 */
export function smoothElevations(rawElevations) {
  const n = rawElevations.length;
  if (n === 0) return [];
  if (n < 3) return [...rawElevations];

  const filled = [...rawElevations];
  // Fill any missing nulls by linear interpolation
  let lastValid = filled.findIndex((v) => Number.isFinite(v));
  if (lastValid === -1) return new Array(n).fill(0);
  for (let i = 0; i < lastValid; i++) filled[i] = filled[lastValid];
  for (let i = lastValid + 1; i < n; i++) {
    if (Number.isFinite(filled[i])) {
      if (i - lastValid > 1) {
        const startVal = filled[lastValid];
        const endVal = filled[i];
        const span = i - lastValid;
        for (let k = 1; k < span; k++) {
          filled[lastValid + k] = startVal + ((endVal - startVal) * k) / span;
        }
      }
      lastValid = i;
    }
  }
  for (let i = lastValid + 1; i < n; i++) filled[i] = filled[lastValid];

  const smoothed = new Array(n);
  smoothed[0] = filled[0];
  smoothed[n - 1] = filled[n - 1];
  for (let i = 1; i < n - 1; i++) {
    smoothed[i] = 0.2 * filled[i - 1] + 0.6 * filled[i] + 0.2 * filled[i + 1];
  }
  return smoothed;
}

/**
 * Solves steady-state truck climb speed (km/h) for a given slope grade (%)
 * using tractive wheel power vs. gravitational climb, rolling resistance, and aero drag.
 */
export function computeClimbSpeedKmh(gradePct, truck, crr = 0.0075) {
  const topSpeedKmh = truck.topSpeedKmh || 80;
  if (gradePct <= 0.2) return topSpeedKmh;

  const massKg = Math.max(3000, (truck.grossWeightTons || 35) * 1000);
  const wheelPowerW = Math.max(60, truck.engineHp || 400) * WATTS_PER_HP * DRIVETRAIN_EFFICIENCY;
  const cdArea = 0.65 * (truck.widthM || 2.55) * (truck.heightM || 4.1);

  const theta = Math.atan(gradePct / 100);
  const gravityForce = massKg * GRAVITY * Math.sin(theta);
  const rollingForce = crr * massKg * GRAVITY * Math.cos(theta);

  const maxSpeedMs = topSpeedKmh / 3.6;
  const powerAtSpeed = (vMs) => {
    const aeroForce = 0.5 * AIR_DENSITY * cdArea * vMs * vMs;
    return (gravityForce + rollingForce + aeroForce) * vMs;
  };

  if (powerAtSpeed(maxSpeedMs) <= wheelPowerW) {
    return topSpeedKmh;
  }

  let lo = 1.5; // 5.4 km/h crawl floor
  let hi = maxSpeedMs;
  for (let iter = 0; iter < 16; iter++) {
    const mid = 0.5 * (lo + hi);
    if (powerAtSpeed(mid) > wheelPowerW) hi = mid;
    else lo = mid;
  }

  return clamp(lo * 3.6, 8, topSpeedKmh);
}

/**
 * Computes safe downhill truck speed (km/h) requiring low gear & engine/retarder braking.
 */
export function computeDescentSpeedKmh(gradePct, truck) {
  const topSpeedKmh = truck.topSpeedKmh || 80;
  if (gradePct > -2.8) return topSpeedKmh;

  const weightPenalty = clamp((truck.grossWeightTons - 25) * 0.25, 0, 6);
  const absGrade = Math.abs(gradePct);
  if (absGrade >= 7.0) return clamp(26 - weightPenalty * 0.5, 18, topSpeedKmh);
  if (absGrade >= 5.0) return clamp(37 - weightPenalty * 0.7, 24, topSpeedKmh);
  if (absGrade >= 3.5) return clamp(50 - weightPenalty * 0.8, 34, topSpeedKmh);
  return clamp(62 - weightPenalty, 45, topSpeedKmh);
}

/**
 * Computes safe lateral cornering speed (km/h) for a curve radius in meters.
 */
export function computeCurveSpeedKmh(minRadiusM, truck) {
  const topSpeedKmh = truck.topSpeedKmh || 80;
  if (!Number.isFinite(minRadiusM) || minRadiusM > 280) return topSpeedKmh;

  const heightPenalty = Math.max(0, (truck.heightM || 4.1) - 3.0) * 0.25;
  const weightPenalty = Math.max(0, (truck.grossWeightTons || 35) - 18) * 0.012;
  const maxLatAccel = clamp(2.35 - heightPenalty - weightPenalty, 1.55, 2.35);

  const vMs = Math.sqrt(maxLatAccel * Math.max(12, minRadiusM));
  return clamp(vMs * 3.6, 16, topSpeedKmh);
}

function getSurfaceInfo(edge) {
  if (!edge) return SURFACE_PROPS.paved;
  if (edge.surface && SURFACE_PROPS[edge.surface]) return SURFACE_PROPS[edge.surface];
  if (edge.unpaved) return SURFACE_PROPS.unpaved;
  return SURFACE_PROPS.paved;
}

function getEdgeMapSpeed(edge, fallbackSpeed) {
  if (!edge) return fallbackSpeed;
  if (Number.isFinite(edge.speed) && edge.speed > 5) return edge.speed;
  if (edge.road_class && ROAD_CLASS_FALLBACK_SPEED[edge.road_class]) {
    return ROAD_CLASS_FALLBACK_SPEED[edge.road_class];
  }
  return fallbackSpeed;
}

const ROAD_CLASS_LABELS = {
  motorway: 'Expressway / Motorway',
  trunk: 'Trunk Highway',
  primary: 'Primary Highway',
  secondary: 'Secondary Highway',
  tertiary: 'Tertiary Road',
  unclassified: 'Local Road',
  residential: 'Urban Street',
  service_other: 'Depot / Access Road'
};

function formatRoadName(edge, man) {
  if (edge?.names?.length && edge.names[0]) return edge.names[0];
  if (man?.name) return man.name;
  if (edge?.road_class && ROAD_CLASS_LABELS[edge.road_class]) return ROAD_CLASS_LABELS[edge.road_class];
  return 'Highway Corridor';
}

function reasonMetadata(reason, gradePct, minRadiusM, surfaceLabel) {
  switch (reason) {
    case 'steep_climb':
      return {
        label: `Steep Climb (+${gradePct.toFixed(1)}%)`,
        shortLabel: 'Steep Climb',
        severity: gradePct >= 6 ? 'high' : 'medium'
      };
    case 'steep_descent':
      return {
        label: `Steep Descent (${gradePct.toFixed(1)}%)`,
        shortLabel: 'Steep Descent',
        severity: gradePct <= -6 ? 'high' : 'medium'
      };
    case 'sharp_curve':
      return {
        label: `Sharp Bend (R ~${Math.round(minRadiusM)}m)`,
        shortLabel: 'Sharp Bend',
        severity: minRadiusM < 55 ? 'high' : 'medium'
      };
    case 'rough_surface':
      return {
        label: `Rough / Unpaved Surface (${surfaceLabel})`,
        shortLabel: 'Rough Road',
        severity: 'medium'
      };
    case 'urban_chokepoint':
      return {
        label: 'Urban Chokepoint / Heavy Traffic Zone',
        shortLabel: 'Urban Slowdown',
        severity: 'medium'
      };
    case 'field_road_condition':
      return {
        label: surfaceLabel && surfaceLabel !== 'Smooth Paved' ? surfaceLabel : 'Saved Field Road Condition',
        shortLabel: 'Saved Road Status',
        severity: 'high'
      };
    default:
      return { label: 'Normal Cruise', shortLabel: 'Cruise', severity: 'low' };
  }
}

/**
 * Merges consecutive slowdown segments into clean, meaningful Slowdown & Hill Zones.
 */
export function detectSlowdownZones(segments) {
  const zones = [];
  let active = null;

  const isZoneCandidate = (seg) =>
    seg.reason !== 'cruise' || Math.abs(seg.gradePct) >= 3.4 || seg.truckSpeedKmh <= 46;

  const flushZone = () => {
    if (!active) return;
    const lenKm = active.endKm - active.startKm;
    const isSignificant =
      (lenKm >= 0.45 && (active.extraAdjustedKm >= 0.03 || active.timeLostSec >= 18)) ||
      active.peakAbsGrade >= 4.5;

    if (isSignificant) {
      const avgSpeed =
        active.totalTimeSec > 0 ? (lenKm / active.totalTimeSec) * 3600 : active.minSpeedKmh;
      const midIdx = Math.floor(active.segIndices.length / 2);
      const midSeg = segments[active.segIndices[midIdx]];

      let dominantReason = active.primaryReason;
      let maxReasonScore = -1;
      for (const [r, score] of Object.entries(active.reasonScores)) {
        if (score > maxReasonScore) {
          maxReasonScore = score;
          dominantReason = r;
        }
      }

      const meta = reasonMetadata(
        dominantReason,
        dominantReason === 'steep_descent' ? active.minGradePct : active.maxGradePct,
        active.minRadiusM,
        active.surfaceLabel
      );

      zones.push({
        id: `zone-${zones.length + 1}`,
        legIndex: active.legIndex,
        startKm: Number(active.startKm.toFixed(2)),
        endKm: Number(active.endKm.toFixed(2)),
        lengthKm: Number(lenKm.toFixed(2)),
        lat: midSeg.midLat,
        lon: midSeg.midLon,
        roadName: active.roadName || 'Highway Corridor',
        reason: dominantReason,
        label: meta.label,
        shortLabel: meta.shortLabel,
        severity: meta.severity,
        peakUpGradePct: Number(active.maxGradePct.toFixed(1)),
        peakDownGradePct: Number(active.minGradePct.toFixed(1)),
        minSpeedKmh: Math.round(active.minSpeedKmh),
        avgSpeedKmh: Math.round(avgSpeed),
        extraAdjustedKm: Number(active.extraAdjustedKm.toFixed(3)),
        timeLostMin: Number((active.timeLostSec / 60).toFixed(1))
      });
    }
    active = null;
  };

  for (let i = 0; i < segments.length; i++) {
    const seg = segments[i];
    if (!isZoneCandidate(seg)) {
      // Bridge small <= 1.1km gaps between nearby slowdown segments on the same leg
      if (active) {
        let gapKm = 0;
        let foundNext = false;
        for (let k = i; k < Math.min(segments.length, i + 4); k++) {
          if (segments[k].legIndex !== active.legIndex) break;
          if (isZoneCandidate(segments[k])) {
            foundNext = gapKm <= 1.1;
            break;
          }
          gapKm += segments[k].d3dKm;
        }
        if (foundNext) {
          active.endKm = seg.endKm;
          active.totalTimeSec += seg.truckTimeSec;
          active.segIndices.push(i);
          continue;
        }
      }
      flushZone();
      continue;
    }

    if (active && active.legIndex !== seg.legIndex) {
      flushZone();
    }

    const extraKm = seg.climbPenaltyKm + seg.descentPenaltyKm + seg.slowdownPenaltyKm;
    const baselineTimeSec = seg.d3dKm > 0 ? (seg.d3dKm / Math.max(40, seg.baselineSpeedKmh)) * 3600 : 0;
    const lostSec = Math.max(0, seg.truckTimeSec - baselineTimeSec);
    const segReason = seg.reason === 'cruise'
      ? seg.gradePct >= 0
        ? 'steep_climb'
        : 'steep_descent'
      : seg.reason;

    if (!active) {
      active = {
        legIndex: seg.legIndex,
        startKm: seg.startKm,
        endKm: seg.endKm,
        primaryReason: segReason,
        reasonScores: { [segReason]: extraKm + lostSec / 60 + 0.01 },
        roadName: seg.roadName,
        maxGradePct: seg.gradePct,
        minGradePct: seg.gradePct,
        peakAbsGrade: Math.abs(seg.gradePct),
        minSpeedKmh: seg.truckSpeedKmh,
        minRadiusM: seg.minRadiusM,
        surfaceLabel: seg.surfaceLabel,
        totalTimeSec: seg.truckTimeSec,
        extraAdjustedKm: extraKm,
        timeLostSec: lostSec,
        segIndices: [i]
      };
    } else {
      active.endKm = seg.endKm;
      active.maxGradePct = Math.max(active.maxGradePct, seg.gradePct);
      active.minGradePct = Math.min(active.minGradePct, seg.gradePct);
      active.peakAbsGrade = Math.max(active.peakAbsGrade, Math.abs(seg.gradePct));
      active.minSpeedKmh = Math.min(active.minSpeedKmh, seg.truckSpeedKmh);
      active.minRadiusM = Math.min(active.minRadiusM, seg.minRadiusM);
      if (
        seg.reason === 'field_road_condition' ||
        seg.reason === 'rough_surface' ||
        (active.surfaceLabel === 'Smooth Paved' && seg.surfaceLabel !== 'Smooth Paved')
      ) {
        active.surfaceLabel = seg.surfaceLabel;
      }
      if (
        seg.roadName &&
        !seg.roadName.includes('Corridor') &&
        (active.roadName.includes('Corridor') || active.roadName.includes('Road'))
      ) {
        active.roadName = seg.roadName;
      }
      active.totalTimeSec += seg.truckTimeSec;
      active.extraAdjustedKm += extraKm;
      active.timeLostSec += lostSec;
      active.reasonScores[segReason] =
        (active.reasonScores[segReason] || 0) + extraKm + lostSec / 60 + 0.01;
      active.segIndices.push(i);
    }
  }

  flushZone();
  return zones;
}

/**
 * Full multi-leg truck terrain, 3D distance, slowdown physics, and adjusted KM analyzer.
 */
export function analyzeRouteTerrainAndPhysics({ legs, truck, calibration, roadRefinements = [] }) {
  const safeTruck = {
    grossWeightTons: clamp(Number(truck?.grossWeightTons) || 35, 3, 80),
    cargoLoadTons: clamp(Number.isFinite(Number(truck?.cargoLoadTons)) ? Number(truck.cargoLoadTons) : 22, 0, 65),
    engineHp: clamp(Number(truck?.engineHp) || 340, 90, 900),
    topSpeedKmh: clamp(Number(truck?.topSpeedKmh) || 50, 30, 110),
    heightM: clamp(Number(truck?.heightM) || 4.0, 2.0, 5.0),
    widthM: clamp(Number(truck?.widthM) || 2.55, 1.8, 3.5),
    lengthM: clamp(Number(truck?.lengthM) || 16.5, 4.5, 25.0),
    axleLoadTons: clamp(Number(truck?.axleLoadTons) || 10.0, 2.0, 20.0),
    baseFuelLPer100Km: clamp(Number(truck?.baseFuelLPer100Km) || 38, 10, 90)
  };

  const safeCal = {
    climbWeight: clamp(Number(calibration?.climbWeight ?? 0.28), 0, 1.5),
    descentWeight: clamp(Number(calibration?.descentWeight ?? 0.12), 0, 1.0),
    slowdownWeight: clamp(Number(calibration?.slowdownWeight ?? 0.22), 0, 1.5)
  };

  const activeRefinements = Array.isArray(roadRefinements)
    ? roadRefinements.filter((r) => Number.isFinite(Number(r?.lat)) && Number.isFinite(Number(r?.lon)))
    : [];
  const appliedRefStats = new Map();

  const massFactor = Math.pow(Math.max(10, safeTruck.grossWeightTons) / 30, 0.45);
  const segments = [];
  const legSummaries = [];

  let global2dKm = 0;
  let global3dKm = 0;
  let globalAdjustedKm = 0;
  let globalClimbPenaltyKm = 0;
  let globalDescentPenaltyKm = 0;
  let globalSlowdownPenaltyKm = 0;
  let globalMapTimeSec = 0;
  let globalTruckTimeSec = 0;
  let globalAscentM = 0;
  let globalDescentM = 0;
  let minElevationM = Infinity;
  let maxElevationM = -Infinity;
  let maxUpGradePct = 0;
  let maxDownGradePct = 0;
  let totalFuelLiters = 0;
  let baseFlatFuelLiters = 0;

  let coordCursor = 0;

  for (let legIdx = 0; legIdx < legs.length; legIdx++) {
    const leg = legs[legIdx];
    const coords = leg.coords || [];
    const cumDistsM = leg.cumDistsM || [];
    const totalLegM = cumDistsM.length ? cumDistsM[cumDistsM.length - 1] : (leg.summary?.lengthKm || 0) * 1000;

    // Build edge distance intervals for fast pointer lookup
    const edgeList = (leg.edges || []).map((e) => {
      const startIdx = clamp(e.begin_shape_index ?? 0, 0, Math.max(0, cumDistsM.length - 1));
      const endIdx = clamp(e.end_shape_index ?? startIdx, startIdx, Math.max(0, cumDistsM.length - 1));
      return {
        ...e,
        startM: cumDistsM[startIdx] ?? 0,
        endM: cumDistsM[endIdx] ?? totalLegM
      };
    });

    // Fallback road name/speed from maneuvers when trace_attributes unavailable
    const maneuverList = (leg.maneuvers || []).map((m) => {
      const startIdx = clamp(m.begin_shape_index ?? 0, 0, Math.max(0, cumDistsM.length - 1));
      const endIdx = clamp(m.end_shape_index ?? startIdx, startIdx, Math.max(0, cumDistsM.length - 1));
      return {
        name: m.street_names?.[0] || '',
        startM: cumDistsM[startIdx] ?? 0,
        endM: cumDistsM[endIdx] ?? totalLegM,
        avgSpeedKmh: m.time > 0 && m.length > 0 ? (m.length / m.time) * 3600 : 62
      };
    });

    const rawRH = Array.isArray(leg.rangeHeight) && leg.rangeHeight.length >= 2
      ? leg.rangeHeight
      : [
          [0, 0],
          [totalLegM, 0]
        ];

    const distancesM = rawRH.map((p) => p[0]);
    const smoothedZ = smoothElevations(rawRH.map((p) => p[1]));

    let leg2dKm = 0;
    let leg3dKm = 0;
    let legAdjustedKm = 0;
    let legClimbPenaltyKm = 0;
    let legDescentPenaltyKm = 0;
    let legSlowdownPenaltyKm = 0;
    let legTruckTimeSec = 0;
    let legAscentM = 0;
    let legDescentM = 0;
    let legMaxElev = -Infinity;
    let legMinElev = Infinity;
    let hysteresisAnchorZ = smoothedZ[0];
    let edgePtr = 0;
    let manPtr = 0;
    let interpHintIdx = 0;
    const legDelayApplied = new Set();

    const legStartGlobalKm = global2dKm;

    for (let i = 1; i < rawRH.length; i++) {
      const r0 = distancesM[i - 1];
      const r1 = distancesM[i];
      const dh = r1 - r0;
      if (dh < 1) continue;

      const z0 = smoothedZ[i - 1];
      const z1 = smoothedZ[i];
      const dz = z1 - z0;
      const rawGrade = (dz / dh) * 100;
      const gradePct = clamp(rawGrade, -25, 25);

      // Recompute dz consistent with clamped grade to protect against DEM bridge spikes
      const effectiveDz = (gradePct / 100) * dh;
      const d2dKm = dh / 1000;
      const d3dKm = Math.hypot(dh, effectiveDz) / 1000;

      // Elevation hysteresis tracking (2m deadband eliminates flat-road noise)
      if (z1 - hysteresisAnchorZ >= 2.0) {
        const gain = z1 - hysteresisAnchorZ;
        legAscentM += gain;
        hysteresisAnchorZ = z1;
      } else if (hysteresisAnchorZ - z1 >= 2.0) {
        const drop = hysteresisAnchorZ - z1;
        legDescentM += drop;
        hysteresisAnchorZ = z1;
      }

      legMinElev = Math.min(legMinElev, z0, z1);
      legMaxElev = Math.max(legMaxElev, z0, z1);
      minElevationM = Math.min(minElevationM, z0, z1);
      maxElevationM = Math.max(maxElevationM, z0, z1);
      maxUpGradePct = Math.max(maxUpGradePct, gradePct);
      maxDownGradePct = Math.min(maxDownGradePct, gradePct);

      const midM = 0.5 * (r0 + r1);

      while (edgePtr < edgeList.length - 1 && edgeList[edgePtr].endM < midM) {
        edgePtr++;
      }
      const edge = edgeList.length ? edgeList[edgePtr] : null;

      while (manPtr < maneuverList.length - 1 && maneuverList[manPtr].endM < midM) {
        manPtr++;
      }
      const man = maneuverList.length ? maneuverList[manPtr] : null;

      const surfaceInfo = getSurfaceInfo(edge);
      const mapSpeedKmh = getEdgeMapSpeed(edge, man ? man.avgSpeedKmh : 64);
      const density = edge?.density ?? 3;
      const roadClass = edge?.road_class || 'trunk';
      const roadName = formatRoadName(edge, man);

      // Interpolate coordinates for map rendering & hover cursor
      const pStart = interpolatePointAtDistance(coords, cumDistsM, r0, interpHintIdx);
      interpHintIdx = pStart.idx;
      const pMid = interpolatePointAtDistance(coords, cumDistsM, midM, interpHintIdx);
      const pEnd = interpolatePointAtDistance(coords, cumDistsM, r1, interpHintIdx);

      // Spatial match against saved locations & field road status reports
      let matchedRef = null;
      if (activeRefinements.length > 0 && Number.isFinite(pMid.lat) && Number.isFinite(pMid.lon)) {
        let bestDistM = Infinity;
        for (const ref of activeRefinements) {
          const radiusM = clamp(Number(ref.impactRadiusKm) || 2.0, 0.3, 15.0) * 1000;
          const distM = haversineMeters(pMid.lat, pMid.lon, Number(ref.lat), Number(ref.lon));
          if (distM <= radiusM && distM < bestDistM) {
            bestDistM = distM;
            matchedRef = ref;
          }
        }
      }

      let effectiveSpeedFactor = surfaceInfo.speedFactor;
      let effectiveCrr = surfaceInfo.crr;
      let effectiveSurfaceLabel = surfaceInfo.label;
      let vFieldCap = Infinity;
      let fieldExtraWaitSec = 0;

      if (matchedRef) {
        if (matchedRef.roadStatus === 'smooth') {
          effectiveSpeedFactor = Math.max(surfaceInfo.speedFactor, Number(matchedRef.refinedSpeedFactor) || 0.96);
          effectiveCrr = Math.min(surfaceInfo.crr, 0.0085);
          effectiveSurfaceLabel = `Field Smooth · ${matchedRef.name}`;
        } else {
          effectiveSpeedFactor = Math.min(surfaceInfo.speedFactor, Number(matchedRef.refinedSpeedFactor) || 0.65);
          effectiveCrr = surfaceInfo.crr + (Number(matchedRef.refinedCrrExtra) || 0);
          vFieldCap = clamp(Number(matchedRef.refinedSpeedKmh) || 22, 8, safeTruck.topSpeedKmh);
          effectiveSurfaceLabel = `${matchedRef.roadShortLabel || matchedRef.roadLabel} · ${matchedRef.name}`;
          const refKey = matchedRef.id || matchedRef.name;
          if (!legDelayApplied.has(refKey) && Number(matchedRef.refinedDelayMinutes) > 0) {
            legDelayApplied.add(refKey);
            fieldExtraWaitSec = Number(matchedRef.refinedDelayMinutes) * 60;
          }
        }
      }

      // Compute 5 physics speed limits (+ saved field road speed cap when active)
      const vRoadLimit = Math.min(
        safeTruck.topSpeedKmh,
        (matchedRef?.roadStatus === 'smooth'
          ? Math.max(mapSpeedKmh, Number(matchedRef.refinedSpeedKmh) || 50)
          : mapSpeedKmh) * effectiveSpeedFactor,
        vFieldCap
      );
      const vClimb = computeClimbSpeedKmh(gradePct, safeTruck, effectiveCrr);
      const vDescent = computeDescentSpeedKmh(gradePct, safeTruck);

      const { minRadiusM } = estimateMinCurveRadius(coords, cumDistsM, r0, r1);
      const vCurve = computeCurveSpeedKmh(minRadiusM, safeTruck);

      let vUrban = safeTruck.topSpeedKmh;
      if (density >= 11) vUrban = 24;
      else if (density >= 9) vUrban = 33;
      else if (density >= 7) vUrban = 46;
      if (edge?.traffic_signal || edge?.roundabout) {
        vUrban = Math.min(vUrban, 34);
      }

      const truckSpeedKmh = clamp(
        Math.min(vRoadLimit, vClimb, vDescent, vCurve, vUrban),
        8,
        safeTruck.topSpeedKmh
      );

      const baselineSpeedKmh = Math.min(safeTruck.topSpeedKmh, Math.max(55, mapSpeedKmh));

      // Identify primary slowdown reason if truck drops meaningfully below normal cruise
      let reason = 'cruise';
      if (
        (matchedRef && matchedRef.roadStatus !== 'smooth' && vFieldCap < baselineSpeedKmh * 0.92) ||
        truckSpeedKmh < baselineSpeedKmh * 0.86 ||
        Math.abs(gradePct) >= 3.2
      ) {
        const candidates = [
          { r: 'field_road_condition', v: matchedRef && matchedRef.roadStatus !== 'smooth' ? vRoadLimit : Infinity },
          { r: 'steep_climb', v: gradePct >= 2.0 ? vClimb : Infinity },
          { r: 'steep_descent', v: gradePct <= -2.8 ? vDescent : Infinity },
          { r: 'sharp_curve', v: minRadiusM < 165 ? vCurve : Infinity },
          { r: 'rough_surface', v: surfaceInfo.speedFactor < 0.85 ? vRoadLimit : Infinity },
          { r: 'urban_chokepoint', v: density >= 7 || edge?.traffic_signal || edge?.roundabout ? vUrban : Infinity }
        ].sort((a, b) => a.v - b.v);

        if (candidates[0].v < baselineSpeedKmh * 0.92) {
          reason = candidates[0].r;
        }
      }

      // Adjusted / Equivalent KM calculation
      const climbPenaltyKm =
        gradePct > 1.5
          ? d3dKm * safeCal.climbWeight * ((gradePct - 1.5) / 4.5) * massFactor
          : 0;

      const descentPenaltyKm =
        gradePct < -3.0
          ? d3dKm * safeCal.descentWeight * ((Math.abs(gradePct) - 3.0) / 4.5) * massFactor
          : 0;

      const vNonGrade = Math.min(vRoadLimit, vCurve, vUrban);
      const slowRatio =
        vNonGrade < baselineSpeedKmh * 0.88
          ? clamp((baselineSpeedKmh - vNonGrade) / baselineSpeedKmh, 0, 0.88)
          : 0;
      const waitPenaltyKm = fieldExtraWaitSec > 0 ? (fieldExtraWaitSec / 3600) * 14 * safeCal.slowdownWeight : 0;
      const slowdownPenaltyKm = d3dKm * safeCal.slowdownWeight * slowRatio + waitPenaltyKm;

      const adjustedKm = d3dKm + climbPenaltyKm + descentPenaltyKm + slowdownPenaltyKm;
      const intersectionLagSec = edge?.traffic_signal || edge?.roundabout ? 5 : 0;
      const truckTimeSec = (d3dKm / truckSpeedKmh) * 3600 + intersectionLagSec + fieldExtraWaitSec;

      if (matchedRef) {
        const refKey = matchedRef.id || matchedRef.name;
        const prev = appliedRefStats.get(refKey) || {
          id: matchedRef.id,
          name: matchedRef.name,
          roadStatus: matchedRef.roadStatus,
          roadLabel: matchedRef.roadLabel,
          roadShortLabel: matchedRef.roadShortLabel || matchedRef.roadLabel,
          refinedSpeedKmh: matchedRef.refinedSpeedKmh,
          reportCount: matchedRef.reportCount || 1,
          confidencePct: matchedRef.confidencePct || 65,
          impactRadiusKm: matchedRef.impactRadiusKm || 2.0,
          matchedKm: 0,
          slowdownPenaltyKm: 0,
          extraWaitMin: 0,
        };
        prev.matchedKm += d3dKm;
        prev.slowdownPenaltyKm += slowdownPenaltyKm;
        prev.extraWaitMin += fieldExtraWaitSec / 60;
        appliedRefStats.set(refKey, prev);
      }

      // Diesel fuel model: base fuel + climb work + rough surface/slowdown inefficiency
      const segBaseFuelL = d3dKm * (safeTruck.baseFuelLPer100Km / 100);
      const climbWorkJ =
        effectiveDz > 0 ? safeTruck.grossWeightTons * 1000 * GRAVITY * effectiveDz : 0;
      const climbFuelL = climbWorkJ / (DIESEL_ENERGY_J_PER_L * DIESEL_THERMAL_EFFICIENCY);
      const regenCreditL =
        effectiveDz < -3 ? Math.abs(effectiveDz) * 0.002 * (safeTruck.grossWeightTons / 35) : 0;
      const inefficiencyFuelL = segBaseFuelL * (0.28 * slowRatio + Math.max(0, 1 - effectiveSpeedFactor) * 0.25);
      const segFuelL = Math.max(segBaseFuelL * 0.65, segBaseFuelL + climbFuelL - regenCreditL + inefficiencyFuelL);

      baseFlatFuelLiters += d2dKm * (safeTruck.baseFuelLPer100Km / 100);
      totalFuelLiters += segFuelL;

      const segObj = {
        index: coordCursor++,
        legIndex: legIdx,
        startKm: legStartGlobalKm + r0 / 1000,
        endKm: legStartGlobalKm + r1 / 1000,
        d2dKm,
        d3dKm,
        adjustedKm,
        climbPenaltyKm,
        descentPenaltyKm,
        slowdownPenaltyKm,
        startElevM: Number(z0.toFixed(1)),
        endElevM: Number(z1.toFixed(1)),
        elevM: Number(((z0 + z1) / 2).toFixed(1)),
        gradePct: Number(gradePct.toFixed(2)),
        truckSpeedKmh: Number(truckSpeedKmh.toFixed(1)),
        baselineSpeedKmh: Number(baselineSpeedKmh.toFixed(1)),
        truckTimeSec,
        minRadiusM: Number.isFinite(minRadiusM) ? Math.round(minRadiusM) : 9999,
        roadName,
        roadClass,
        surface: edge?.surface || 'paved',
        surfaceLabel: effectiveSurfaceLabel,
        fieldRefinementId: matchedRef?.id || null,
        density,
        reason,
        startLat: pStart.lat,
        startLon: pStart.lon,
        midLat: pMid.lat,
        midLon: pMid.lon,
        endLat: pEnd.lat,
        endLon: pEnd.lon
      };

      segments.push(segObj);

      leg2dKm += d2dKm;
      leg3dKm += d3dKm;
      legAdjustedKm += adjustedKm;
      legClimbPenaltyKm += climbPenaltyKm;
      legDescentPenaltyKm += descentPenaltyKm;
      legSlowdownPenaltyKm += slowdownPenaltyKm;
      legTruckTimeSec += truckTimeSec;
    }

    const mapTimeSec = leg.summary?.durationSec || (leg2dKm / 65) * 3600;
    global2dKm += leg2dKm;
    global3dKm += leg3dKm;
    globalAdjustedKm += legAdjustedKm;
    globalClimbPenaltyKm += legClimbPenaltyKm;
    globalDescentPenaltyKm += legDescentPenaltyKm;
    globalSlowdownPenaltyKm += legSlowdownPenaltyKm;
    globalMapTimeSec += mapTimeSec;
    globalTruckTimeSec += legTruckTimeSec;
    globalAscentM += legAscentM;
    globalDescentM += legDescentM;

    legSummaries.push({
      legIndex: legIdx,
      fromName: leg.fromName,
      toName: leg.toName,
      flat2dKm: Number(leg2dKm.toFixed(2)),
      true3dKm: Number(leg3dKm.toFixed(2)),
      terrainDeltaKm: Number((leg3dKm - leg2dKm).toFixed(3)),
      adjustedKm: Number(legAdjustedKm.toFixed(2)),
      climbPenaltyKm: Number(legClimbPenaltyKm.toFixed(2)),
      descentPenaltyKm: Number(legDescentPenaltyKm.toFixed(2)),
      slowdownPenaltyKm: Number(legSlowdownPenaltyKm.toFixed(2)),
      ascentM: Math.round(legAscentM),
      descentM: Math.round(legDescentM),
      minElevM: Number.isFinite(legMinElev) ? Math.round(legMinElev) : 0,
      maxElevM: Number.isFinite(legMaxElev) ? Math.round(legMaxElev) : 0,
      mapTimeSec: Math.round(mapTimeSec),
      truckTimeSec: Math.round(legTruckTimeSec),
      avgTruckSpeedKmh: legTruckTimeSec > 0 ? Number(((leg3dKm / legTruckTimeSec) * 3600).toFixed(1)) : 0
    });
  }

  const slowdownZones = detectSlowdownZones(segments);
  const terrainDeltaKm = global3dKm - global2dKm;
  const adjustedUpliftKm = globalAdjustedKm - global3dKm;
  const adjustedUpliftPct = global2dKm > 0 ? ((globalAdjustedKm - global2dKm) / global2dKm) * 100 : 0;

  return {
    truck: safeTruck,
    calibration: safeCal,
    summary: {
      flat2dKm: Number(global2dKm.toFixed(2)),
      true3dKm: Number(global3dKm.toFixed(2)),
      terrainDeltaKm: Number(terrainDeltaKm.toFixed(3)),
      terrainDeltaMeters: Math.round(terrainDeltaKm * 1000),
      adjustedKm: Number(globalAdjustedKm.toFixed(2)),
      adjustedUpliftKm: Number(adjustedUpliftKm.toFixed(2)),
      adjustedUpliftPct: Number(adjustedUpliftPct.toFixed(1)),
      climbPenaltyKm: Number(globalClimbPenaltyKm.toFixed(2)),
      descentPenaltyKm: Number(globalDescentPenaltyKm.toFixed(2)),
      slowdownPenaltyKm: Number(globalSlowdownPenaltyKm.toFixed(2)),
      totalAscentM: Math.round(globalAscentM),
      totalDescentM: Math.round(globalDescentM),
      minElevationM: Number.isFinite(minElevationM) ? Math.round(minElevationM) : 0,
      maxElevationM: Number.isFinite(maxElevationM) ? Math.round(maxElevationM) : 0,
      maxUpGradePct: Number(maxUpGradePct.toFixed(1)),
      maxDownGradePct: Number(maxDownGradePct.toFixed(1)),
      mapDurationSec: Math.round(globalMapTimeSec),
      truckDurationSec: Math.round(globalTruckTimeSec),
      timePenaltySec: Math.round(Math.max(0, globalTruckTimeSec - globalMapTimeSec)),
      avgTruckSpeedKmh:
        globalTruckTimeSec > 0 ? Number(((global3dKm / globalTruckTimeSec) * 3600).toFixed(1)) : 0,
      estimatedFuelLiters: Number(totalFuelLiters.toFixed(1)),
      extraTerrainFuelLiters: Number(Math.max(0, totalFuelLiters - baseFlatFuelLiters).toFixed(1)),
      slowdownZoneCount: slowdownZones.length,
      appliedRefinementCount: appliedRefStats.size
    },
    appliedRefinements: Array.from(appliedRefStats.values()).map((r) => ({
      ...r,
      matchedKm: Number(r.matchedKm.toFixed(2)),
      slowdownPenaltyKm: Number(r.slowdownPenaltyKm.toFixed(2)),
      extraWaitMin: Number(r.extraWaitMin.toFixed(1)),
    })),
    legs: legSummaries,
    slowdownZones,
    segments
  };
}

/**
 * Combines an Outbound ("To") analysis and a Return ("Fro") analysis into a continuous
 * Round-Trip ("To & Fro") telemetry object with turnaround marker and per-direction breakdown.
 */
export function combineOutboundAndReturn(outbound, ret) {
  const turnaroundKm = outbound.segments.length
    ? outbound.segments[outbound.segments.length - 1].endKm
    : outbound.summary.flat2dKm;

  const outSegs = outbound.segments.map((s, idx) => ({
    ...s,
    index: idx,
    direction: 'outbound'
  }));
  const retSegs = ret.segments.map((s, idx) => ({
    ...s,
    index: outSegs.length + idx,
    legIndex: outbound.legs.length + s.legIndex,
    startKm: turnaroundKm + s.startKm,
    endKm: turnaroundKm + s.endKm,
    direction: 'return'
  }));

  const outZones = outbound.slowdownZones.map((z) => ({
    ...z,
    direction: 'outbound'
  }));
  const retZones = ret.slowdownZones.map((z, idx) => ({
    ...z,
    id: `zone-${outZones.length + idx + 1}`,
    legIndex: outbound.legs.length + z.legIndex,
    startKm: Number((turnaroundKm + z.startKm).toFixed(2)),
    endKm: Number((turnaroundKm + z.endKm).toFixed(2)),
    direction: 'return'
  }));

  const mergedRefMap = new Map();
  for (const r of [...(outbound.appliedRefinements || []), ...(ret.appliedRefinements || [])]) {
    const k = r.id || r.name;
    const prev = mergedRefMap.get(k);
    if (!prev) {
      mergedRefMap.set(k, { ...r });
    } else {
      prev.matchedKm = Number((prev.matchedKm + r.matchedKm).toFixed(2));
      prev.slowdownPenaltyKm = Number((prev.slowdownPenaltyKm + r.slowdownPenaltyKm).toFixed(2));
      prev.extraWaitMin = Number((prev.extraWaitMin + r.extraWaitMin).toFixed(1));
    }
  }
  const appliedRefinements = Array.from(mergedRefMap.values());

  const legs = [
    ...outbound.legs.map((l) => ({ ...l, direction: 'outbound' })),
    ...ret.legs.map((l, idx) => ({ ...l, legIndex: outbound.legs.length + idx, direction: 'return' }))
  ];

  const oSum = outbound.summary;
  const rSum = ret.summary;
  const flat2dKm = oSum.flat2dKm + rSum.flat2dKm;
  const true3dKm = oSum.true3dKm + rSum.true3dKm;
  const terrainDeltaKm = true3dKm - flat2dKm;
  const adjustedKm = oSum.adjustedKm + rSum.adjustedKm;
  const adjustedUpliftKm = adjustedKm - true3dKm;
  const adjustedUpliftPct = flat2dKm > 0 ? ((adjustedKm - flat2dKm) / flat2dKm) * 100 : 0;
  const truckDurationSec = oSum.truckDurationSec + rSum.truckDurationSec;
  const mapDurationSec = oSum.mapDurationSec + rSum.mapDurationSec;

  return {
    tripMode: 'round-trip',
    turnaroundKm: Number(turnaroundKm.toFixed(2)),
    truck: outbound.truck,
    returnTruck: ret.truck,
    calibration: outbound.calibration,
    outboundSummary: oSum,
    returnSummary: rSum,
    summary: {
      flat2dKm: Number(flat2dKm.toFixed(2)),
      true3dKm: Number(true3dKm.toFixed(2)),
      terrainDeltaKm: Number(terrainDeltaKm.toFixed(3)),
      terrainDeltaMeters: Math.round(terrainDeltaKm * 1000),
      adjustedKm: Number(adjustedKm.toFixed(2)),
      adjustedUpliftKm: Number(adjustedUpliftKm.toFixed(2)),
      adjustedUpliftPct: Number(adjustedUpliftPct.toFixed(1)),
      climbPenaltyKm: Number((oSum.climbPenaltyKm + rSum.climbPenaltyKm).toFixed(2)),
      descentPenaltyKm: Number((oSum.descentPenaltyKm + rSum.descentPenaltyKm).toFixed(2)),
      slowdownPenaltyKm: Number((oSum.slowdownPenaltyKm + rSum.slowdownPenaltyKm).toFixed(2)),
      totalAscentM: oSum.totalAscentM + rSum.totalAscentM,
      totalDescentM: oSum.totalDescentM + rSum.totalDescentM,
      minElevationM: Math.min(oSum.minElevationM, rSum.minElevationM),
      maxElevationM: Math.max(oSum.maxElevationM, rSum.maxElevationM),
      maxUpGradePct: Number(Math.max(oSum.maxUpGradePct, rSum.maxUpGradePct).toFixed(1)),
      maxDownGradePct: Number(Math.min(oSum.maxDownGradePct, rSum.maxDownGradePct).toFixed(1)),
      mapDurationSec,
      truckDurationSec,
      timePenaltySec: Math.max(0, truckDurationSec - mapDurationSec),
      avgTruckSpeedKmh:
        truckDurationSec > 0 ? Number(((true3dKm / truckDurationSec) * 3600).toFixed(1)) : 0,
      estimatedFuelLiters: Number((oSum.estimatedFuelLiters + rSum.estimatedFuelLiters).toFixed(1)),
      extraTerrainFuelLiters: Number(
        (oSum.extraTerrainFuelLiters + rSum.extraTerrainFuelLiters).toFixed(1)
      ),
      slowdownZoneCount: outZones.length + retZones.length,
      appliedRefinementCount: appliedRefinements.length
    },
    appliedRefinements,
    legs,
    slowdownZones: [...outZones, ...retZones],
    segments: [...outSegs, ...retSegs]
  };
}

