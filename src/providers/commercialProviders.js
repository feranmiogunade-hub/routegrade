import { cumulativeDistances, decodePolyline } from '../polyline.js';
import { fetchOpenMeteoElevation } from './osmValhallaProvider.js';

export const PROVIDER_CATALOG = [
  {
    id: 'osm-valhalla',
    name: 'OpenStreetMap · Valhalla Truck + DEM',
    tier: 'Free / Open Source',
    requiresApiKey: false,
    status: 'active',
    capabilities: [
      'HGV/Truck legal routing (height, weight, axle load, hazmat)',
      'Resampled DEM terrain elevation every 250–500m',
      'Road surface, urban density & slope edge attributes',
      'Automatic OSRM + Open-Meteo fallback'
    ]
  },
  {
    id: 'here-truck',
    name: 'HERE Truck Routing v8',
    tier: 'Commercial API Key',
    requiresApiKey: true,
    envVar: 'HERE_API_KEY',
    status: 'ready',
    capabilities: [
      'Commercial bridge clearances, weight limits & tunnel codes',
      'Native 3D flexible polyline elevation output',
      'Live truck traffic speed & toll cost estimation'
    ]
  },
  {
    id: 'tomtom-truck',
    name: 'TomTom Truck Routing API',
    tier: 'Commercial API Key',
    requiresApiKey: true,
    envVar: 'TOMTOM_API_KEY',
    status: 'ready',
    capabilities: [
      'Commercial truck dimensions, axle load & hazmat restrictions',
      'Hilliness routing profiles & historical truck speeds',
      'Paired with DEM terrain elevation profiling'
    ]
  }
];

/**
 * HERE Flexible Polyline decoder (subset supporting 2D and 3D coordinates).
 * Spec: https://github.com/heremaps/flexible-polyline
 */
const FLEX_DECODING_TABLE = [
  62, -1, -1, 52, 53, 54, 55, 56, 57, 58, 59, 60, 61, -1, -1, -1, -1, -1, -1, -1,
  0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21,
  22, 23, 24, 25, -1, -1, -1, -1, 63, -1, 26, 27, 28, 29, 30, 31, 32, 33, 34, 35,
  36, 37, 38, 39, 40, 41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 51
];

function decodeHereFlexiblePolyline(encoded) {
  let idx = 0;
  const decodeUnsigned = () => {
    let result = 0;
    let shift = 0;
    let b;
    do {
      const code = encoded.charCodeAt(idx++) - 45;
      b = FLEX_DECODING_TABLE[code];
      result |= (b & 0x1f) << shift;
      shift += 5;
    } while (b >= 0x20);
    return result;
  };
  const decodeSigned = () => {
    const u = decodeUnsigned();
    return u & 1 ? ~(u >> 1) : u >> 1;
  };

  decodeUnsigned(); // header version
  const header = decodeUnsigned();
  const precision = header & 0x0f;
  const thirdDim = (header >> 4) & 0x07;
  const thirdDimPrecision = (header >> 7) & 0x0f;

  const factor = Math.pow(10, precision);
  const zFactor = Math.pow(10, thirdDimPrecision);

  const coords = [];
  const elevations = [];
  let lat = 0;
  let lon = 0;
  let z = 0;

  while (idx < encoded.length) {
    lat += decodeSigned();
    lon += decodeSigned();
    if (thirdDim) z += decodeSigned();
    coords.push([lat / factor, lon / factor]);
    elevations.push(thirdDim ? z / zFactor : null);
  }
  return { coords, elevations, hasZ: thirdDim > 0 };
}

/**
 * HERE Truck Routing v8 adapter (activated when user supplies HERE_API_KEY).
 */
export async function fetchHereTruckRouteData({ stops, truck, apiKey }) {
  const key = apiKey || process.env.HERE_API_KEY;
  if (!key) {
    throw new Error('HERE API key is required to use HERE Truck Routing v8.');
  }

  const origin = `${stops[0].lat},${stops[0].lon}`;
  const destination = `${stops[stops.length - 1].lat},${stops[stops.length - 1].lon}`;
  const params = new URLSearchParams({
    transportMode: 'truck',
    origin,
    destination,
    return: 'polyline,summary,elevation',
    'truck[grossWeight]': String(Math.round((truck.grossWeightTons || 35) * 1000)),
    'truck[height]': String(Math.round((truck.heightM || 4.1) * 100)),
    'truck[width]': String(Math.round((truck.widthM || 2.55) * 100)),
    'truck[length]': String(Math.round((truck.lengthM || 16.5) * 100)),
    'truck[axleWeight]': String(Math.round((truck.axleLoadTons || 10) * 1000)),
    apiKey: key
  });

  for (let i = 1; i < stops.length - 1; i++) {
    params.append('via', `${stops[i].lat},${stops[i].lon}`);
  }

  const res = await fetch(`https://router.hereapi.com/v8/routes?${params.toString()}`);
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HERE API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const sections = data?.routes?.[0]?.sections;
  if (!sections?.length) throw new Error('HERE API returned no truck route sections.');

  const legs = [];
  for (let i = 0; i < sections.length; i++) {
    const sec = sections[i];
    const { coords, elevations, hasZ } = decodeHereFlexiblePolyline(sec.polyline);
    const cumDistsM = cumulativeDistances(coords);

    let rangeHeight;
    if (hasZ) {
      rangeHeight = cumDistsM.map((d, idx) => [Math.round(d), elevations[idx]]);
    } else {
      rangeHeight = await fetchOpenMeteoElevation(coords, cumDistsM, 350);
    }

    legs.push({
      fromName: stops[i]?.name || `Stop ${i + 1}`,
      toName: stops[i + 1]?.name || `Stop ${i + 2}`,
      summary: {
        lengthKm: (sec.summary?.length || 0) / 1000,
        durationSec: sec.summary?.duration || 0,
        hasFerry: false,
        hasToll: false
      },
      coords,
      cumDistsM,
      rangeHeight,
      edges: [],
      maneuvers: [],
      elevationSource: hasZ ? 'HERE 3D Elevation' : 'Open-Meteo DEM',
      hasTraceAttributes: false
    });
  }

  return {
    providerId: 'here-truck',
    providerLabel: 'HERE Truck Routing v8',
    truckRestrictionAware: true,
    elevationSource: legs[0]?.elevationSource || 'HERE 3D Elevation',
    hasTraceAttributes: false,
    legs
  };
}

/**
 * TomTom Truck Routing v1 adapter (activated when user supplies TOMTOM_API_KEY).
 */
export async function fetchTomTomTruckRouteData({ stops, truck, apiKey }) {
  const key = apiKey || process.env.TOMTOM_API_KEY;
  if (!key) {
    throw new Error('TomTom API key is required to use TomTom Truck Routing.');
  }

  const locations = stops.map((s) => `${s.lat},${s.lon}`).join(':');
  const params = new URLSearchParams({
    key,
    travelMode: 'truck',
    vehicleCommercial: 'true',
    vehicleWeight: String(Math.round((truck.grossWeightTons || 35) * 1000)),
    vehicleHeight: String(truck.heightM || 4.1),
    vehicleWidth: String(truck.widthM || 2.55),
    vehicleLength: String(truck.lengthM || 16.5),
    vehicleAxleWeight: String(Math.round((truck.axleLoadTons || 10) * 1000)),
    vehicleMaxSpeed: String(Math.round(truck.topSpeedKmh || 80)),
    avoid: 'ferries',
    routeRepresentation: 'polyline'
  });

  const res = await fetch(
    `https://api.tomtom.com/routing/1/calculateRoute/${locations}/json?${params.toString()}`
  );
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`TomTom API HTTP ${res.status}: ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  const ttLegs = data?.routes?.[0]?.legs;
  if (!ttLegs?.length) throw new Error('TomTom API returned no truck route legs.');

  const legs = [];
  for (let i = 0; i < ttLegs.length; i++) {
    const leg = ttLegs[i];
    const coords = (leg.points || []).map((p) => [p.latitude, p.longitude]);
    const cumDistsM = cumulativeDistances(coords);
    const rangeHeight = await fetchOpenMeteoElevation(coords, cumDistsM, 350);

    legs.push({
      fromName: stops[i]?.name || `Stop ${i + 1}`,
      toName: stops[i + 1]?.name || `Stop ${i + 2}`,
      summary: {
        lengthKm: (leg.summary?.lengthInMeters || 0) / 1000,
        durationSec: leg.summary?.travelTimeInSeconds || 0,
        hasFerry: false,
        hasToll: false
      },
      coords,
      cumDistsM,
      rangeHeight,
      edges: [],
      maneuvers: [],
      elevationSource: 'Open-Meteo DEM',
      hasTraceAttributes: false
    });
  }

  return {
    providerId: 'tomtom-truck',
    providerLabel: 'TomTom Truck Routing API',
    truckRestrictionAware: true,
    elevationSource: 'Open-Meteo DEM',
    hasTraceAttributes: false,
    legs
  };
}
