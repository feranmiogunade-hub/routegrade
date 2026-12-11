import {
  cumulativeDistances,
  decodePolyline,
  interpolatePointAtDistance
} from '../polyline.js';

const USER_AGENT = 'RouteGrade-TruckKM/1.0 (https://openstreetmap.org)';
const VALHALLA_BASE = process.env.VALHALLA_URL || 'https://valhalla1.openstreetmap.de';
const OSRM_BASE = process.env.OSRM_URL || 'https://router.project-osrm.org';
const OPEN_METEO_ELEV_URL = 'https://api.open-meteo.com/v1/elevation';

// Short-lived LRU cache so adjusting HP, payload, or calibration weights is instantaneous
const ROUTE_CACHE = new Map();
const MAX_CACHE_ENTRIES = 32;

function getCacheKey(stops, truckOpts) {
  const sKey = stops.map((s) => `${s.lat.toFixed(4)},${s.lon.toFixed(4)}`).join('|');
  const tKey = [
    truckOpts.heightM,
    truckOpts.widthM,
    truckOpts.lengthM,
    truckOpts.grossWeightTons,
    truckOpts.axleLoadTons,
    truckOpts.useHills,
    truckOpts.hazmat ? 1 : 0,
    truckOpts.avoidTolls ? 1 : 0
  ].join(':');
  return `${sKey}__${tKey}`;
}

function setCache(key, value) {
  if (ROUTE_CACHE.size >= MAX_CACHE_ENTRIES) {
    const oldest = ROUTE_CACHE.keys().next().value;
    ROUTE_CACHE.delete(oldest);
  }
  ROUTE_CACHE.set(key, { value, ts: Date.now() });
}

const INFLIGHT_CACHE = new Map();

async function fetchJson(url, options = {}, timeoutMs = 22000, retries = 1) {
  for (let attempt = 0; attempt <= retries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetch(url, {
        ...options,
        signal: controller.signal,
        headers: {
          'User-Agent': USER_AGENT,
          ...(options.headers || {})
        }
      });
      if ((res.status === 429 || res.status === 503) && attempt < retries) {
        await new Promise((r) => setTimeout(r, 950));
        continue;
      }
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(`HTTP ${res.status} from ${url}: ${txt.slice(0, 180)}`);
      }
      return await res.json();
    } finally {
      clearTimeout(timer);
    }
  }
}

/**
 * Fallback elevation profiler using Open-Meteo DEM (chunked 90 points per request).
 */
export async function fetchOpenMeteoElevation(coords, cumDistsM, resampleDistM = 400) {
  const totalM = cumDistsM[cumDistsM.length - 1] || 0;
  if (totalM <= 0) return [[0, 0]];

  const sampleDists = [];
  for (let d = 0; d < totalM; d += resampleDistM) {
    sampleDists.push(d);
  }
  sampleDists.push(totalM);

  // Guard against overly huge requests (> 600 points) by gently widening step
  let targetDists = sampleDists;
  if (targetDists.length > 550) {
    const step = Math.ceil(totalM / 550);
    targetDists = [];
    for (let d = 0; d < totalM; d += step) targetDists.push(d);
    targetDists.push(totalM);
  }

  const pts = [];
  let hint = 0;
  for (const d of targetDists) {
    const p = interpolatePointAtDistance(coords, cumDistsM, d, hint);
    hint = p.idx;
    pts.push({ d, lat: p.lat, lon: p.lon });
  }

  const elevations = new Array(pts.length).fill(null);
  const chunkSize = 90;
  for (let i = 0; i < pts.length; i += chunkSize) {
    const chunk = pts.slice(i, i + chunkSize);
    const lats = chunk.map((p) => p.lat.toFixed(5)).join(',');
    const lons = chunk.map((p) => p.lon.toFixed(5)).join(',');
    const data = await fetchJson(`${OPEN_METEO_ELEV_URL}?latitude=${lats}&longitude=${lons}`, {}, 15000);
    const arr = data?.elevation || [];
    for (let j = 0; j < chunk.length; j++) {
      elevations[i + j] = Number.isFinite(arr[j]) ? arr[j] : null;
    }
  }

  return pts.map((p, idx) => [Math.round(p.d), elevations[idx]]);
}

async function fetchValhallaLegTelemetry(leg, fromName, toName) {
  const coords = decodePolyline(leg.shape, 6);
  const cumDistsM = cumulativeDistances(coords);
  const legKm = leg.summary?.length || (cumDistsM[cumDistsM.length - 1] || 0) / 1000;
  const resampleDistM = legKm <= 350 ? 250 : legKm <= 850 ? 400 : 500;

  const [heightRes, traceRes] = await Promise.allSettled([
    fetchJson(
      `${VALHALLA_BASE}/height`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encoded_polyline: leg.shape,
          shape_format: 'polyline6',
          range: true,
          resample_distance: resampleDistM
        })
      },
      20000
    ),
    fetchJson(
      `${VALHALLA_BASE}/trace_attributes`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          encoded_polyline: leg.shape,
          shape_format: 'polyline6',
          costing: 'truck',
          shape_match: 'edge_walk'
        })
      },
      22000
    )
  ]);

  let rangeHeight = null;
  let elevationSource = 'Valhalla DEM';

  if (heightRes.status === 'fulfilled' && Array.isArray(heightRes.value?.range_height)) {
    const validCount = heightRes.value.range_height.filter((p) => Number.isFinite(p[1])).length;
    if (validCount >= 2) {
      rangeHeight = heightRes.value.range_height;
    }
  }

  if (!rangeHeight) {
    rangeHeight = await fetchOpenMeteoElevation(coords, cumDistsM, resampleDistM);
    elevationSource = 'Open-Meteo DEM (Fallback)';
  }

  const edges =
    traceRes.status === 'fulfilled' && Array.isArray(traceRes.value?.edges)
      ? traceRes.value.edges
      : [];

  return {
    fromName,
    toName,
    summary: {
      lengthKm: leg.summary?.length || 0,
      durationSec: leg.summary?.time || 0,
      hasFerry: Boolean(leg.summary?.has_ferry),
      hasToll: Boolean(leg.summary?.has_toll)
    },
    coords,
    cumDistsM,
    rangeHeight,
    edges,
    maneuvers: leg.maneuvers || [],
    elevationSource,
    hasTraceAttributes: edges.length > 0
  };
}

async function fetchOsrmFallbackRoute(stops) {
  const coordStr = stops.map((s) => `${s.lon},${s.lat}`).join(';');
  const url = `${OSRM_BASE}/route/v1/driving/${coordStr}?overview=full&geometries=polyline&steps=true`;
  const data = await fetchJson(url, {}, 20000);
  if (data.code !== 'Ok' || !data.routes?.length) {
    throw new Error(`OSRM fallback failed: ${data.message || data.code}`);
  }

  const route = data.routes[0];
  const allCoords = decodePolyline(route.geometry, 5);
  const totalDistM = cumulativeDistances(allCoords);
  const legCount = route.legs.length;

  // Partition full polyline proportionally across OSRM legs
  const legs = [];
  let legStartDist = 0;
  for (let i = 0; i < legCount; i++) {
    const osrmLeg = route.legs[i];
    const targetEndDist = i === legCount - 1 ? totalDistM[totalDistM.length - 1] : legStartDist + osrmLeg.distance;
    const legCoords = [];
    for (let idx = 0; idx < allCoords.length; idx++) {
      const d = totalDistM[idx];
      if (d >= legStartDist - 20 && d <= targetEndDist + 20) {
        legCoords.push(allCoords[idx]);
      }
    }
    if (legCoords.length < 2) {
      legCoords.push([stops[i].lat, stops[i].lon], [stops[i + 1].lat, stops[i + 1].lon]);
    }
    const cumDistsM = cumulativeDistances(legCoords);
    const legKm = (cumDistsM[cumDistsM.length - 1] || 0) / 1000;
    const resampleDistM = legKm <= 350 ? 300 : 500;
    const rangeHeight = await fetchOpenMeteoElevation(legCoords, cumDistsM, resampleDistM);

    legs.push({
      fromName: stops[i].name,
      toName: stops[i + 1].name,
      summary: {
        lengthKm: osrmLeg.distance / 1000,
        durationSec: osrmLeg.duration,
        hasFerry: false,
        hasToll: false
      },
      coords: legCoords,
      cumDistsM,
      rangeHeight,
      edges: [],
      maneuvers: [],
      elevationSource: 'Open-Meteo DEM',
      hasTraceAttributes: false
    });

    legStartDist = targetEndDist;
  }

  return {
    providerId: 'osrm-openmeteo',
    providerLabel: 'OSRM Driving + Open-Meteo DEM (Fallback)',
    truckRestrictionAware: false,
    legs
  };
}

/**
 * Queries Valhalla Truck Routing + Height DEM + Road Edge Attributes, with caching and OSRM fallback.
 */
export async function fetchOsmTruckRouteData({ stops, truck }) {
  const truckOpts = {
    heightM: Number(truck?.heightM ?? 4.1),
    widthM: Number(truck?.widthM ?? 2.55),
    lengthM: Number(truck?.lengthM ?? 16.5),
    grossWeightTons: Number(truck?.grossWeightTons ?? 35),
    axleLoadTons: Number(truck?.axleLoadTons ?? 10),
    useHills: Number(truck?.useHills ?? 0.15),
    hazmat: Boolean(truck?.hazmat),
    avoidTolls: Boolean(truck?.avoidTolls)
  };

  const cacheKey = getCacheKey(stops, truckOpts);
  const cached = ROUTE_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < 15 * 60 * 1000) {
    return { ...cached.value, fromCache: true };
  }

  if (INFLIGHT_CACHE.has(cacheKey)) {
    return await INFLIGHT_CACHE.get(cacheKey);
  }

  const workPromise = (async () => {
    try {
      const valhallaPayload = {
        locations: stops.map((s) => ({ lat: s.lat, lon: s.lon })),
        costing: 'truck',
        costing_options: {
          truck: {
            height: truckOpts.heightM,
            width: truckOpts.widthM,
            length: truckOpts.lengthM,
            weight: truckOpts.grossWeightTons,
            axle_load: truckOpts.axleLoadTons,
            use_hills: truckOpts.useHills,
            use_ferry: 0.0,
            ferry_cost: 100000,
            use_tolls: truckOpts.avoidTolls ? 0.1 : 0.8,
            hazmat: truckOpts.hazmat
          }
        },
        units: 'km'
      };

      const routeJson = await fetchJson(
        `${VALHALLA_BASE}/route`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(valhallaPayload)
        },
        25000
      );

      const tripLegs = routeJson?.trip?.legs;
      if (!Array.isArray(tripLegs) || tripLegs.length === 0) {
        throw new Error('Valhalla returned no route legs');
      }

      const legs = await Promise.all(
        tripLegs.map((leg, i) =>
          fetchValhallaLegTelemetry(leg, stops[i]?.name || `Stop ${i + 1}`, stops[i + 1]?.name || `Stop ${i + 2}`)
        )
      );

      const result = {
        providerId: 'osm-valhalla',
        providerLabel: 'OpenStreetMap · Valhalla Truck + DEM',
        truckRestrictionAware: true,
        elevationSource: legs[0]?.elevationSource || 'Valhalla DEM',
        hasTraceAttributes: legs.some((l) => l.hasTraceAttributes),
        legs,
        fromCache: false
      };

      setCache(cacheKey, result);
      return result;
    } catch (valhallaErr) {
      console.warn('[osmValhallaProvider] Primary Valhalla call failed, trying OSRM fallback:', valhallaErr.message);
      const fallback = await fetchOsrmFallbackRoute(stops);
      setCache(cacheKey, fallback);
      return { ...fallback, fallbackReason: valhallaErr.message, fromCache: false };
    } finally {
      INFLIGHT_CACHE.delete(cacheKey);
    }
  })();

  INFLIGHT_CACHE.set(cacheKey, workPromise);
  return await workPromise;
}
