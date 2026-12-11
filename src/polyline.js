const EARTH_RADIUS_M = 6371000;

/**
 * Decode an encoded polyline string (precision 6 for Valhalla, 5 for OSRM/Google).
 * Returns array of [lat, lon] pairs.
 */
export function decodePolyline(encoded, precision = 6) {
  if (!encoded || typeof encoded !== 'string') return [];
  const factor = Math.pow(10, precision);
  const coordinates = [];
  let index = 0;
  let lat = 0;
  let lon = 0;

  while (index < encoded.length) {
    let shift = 0;
    let result = 0;
    let byte;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLat = result & 1 ? ~(result >> 1) : result >> 1;
    lat += deltaLat;

    shift = 0;
    result = 0;
    do {
      byte = encoded.charCodeAt(index++) - 63;
      result |= (byte & 0x1f) << shift;
      shift += 5;
    } while (byte >= 0x20);
    const deltaLon = result & 1 ? ~(result >> 1) : result >> 1;
    lon += deltaLon;

    coordinates.push([lat / factor, lon / factor]);
  }

  return coordinates;
}

/**
 * Encode [lat, lon] coordinates into an encoded polyline string.
 */
export function encodePolyline(points, precision = 6) {
  const factor = Math.pow(10, precision);
  let output = '';
  let prevLat = 0;
  let prevLon = 0;

  const encodeValue = (num) => {
    let sgnNum = num < 0 ? ~(num << 1) : num << 1;
    while (sgnNum >= 0x20) {
      output += String.fromCharCode((0x20 | (sgnNum & 0x1f)) + 63);
      sgnNum >>= 5;
    }
    output += String.fromCharCode(sgnNum + 63);
  };

  for (const [lat, lon] of points) {
    const latInt = Math.round(lat * factor);
    const lonInt = Math.round(lon * factor);
    encodeValue(latInt - prevLat);
    encodeValue(lonInt - prevLon);
    prevLat = latInt;
    prevLon = lonInt;
  }

  return output;
}

export function toRadians(deg) {
  return (deg * Math.PI) / 180;
}

/**
 * Great-circle Haversine distance in meters between two lat/lon pairs.
 */
export function haversineMeters(lat1, lon1, lat2, lon2) {
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) * Math.cos(toRadians(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_M * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Forward azimuth bearing in degrees [0, 360).
 */
export function bearingDegrees(lat1, lon1, lat2, lon2) {
  const phi1 = toRadians(lat1);
  const phi2 = toRadians(lat2);
  const dLon = toRadians(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(phi2);
  const x = Math.cos(phi1) * Math.sin(phi2) - Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLon);
  const brng = (Math.atan2(y, x) * 180) / Math.PI;
  return (brng + 360) % 360;
}

/**
 * Smallest absolute angular difference between two bearings in degrees [0, 180].
 */
export function angleDiffDegrees(b1, b2) {
  const d = Math.abs(b1 - b2) % 360;
  return d > 180 ? 360 - d : d;
}

/**
 * Cumulative horizontal distance array in meters matching coords.
 */
export function cumulativeDistances(coords) {
  const dists = new Array(coords.length).fill(0);
  for (let i = 1; i < coords.length; i++) {
    dists[i] =
      dists[i - 1] + haversineMeters(coords[i - 1][0], coords[i - 1][1], coords[i][0], coords[i][1]);
  }
  return dists;
}

/**
 * Binary-search interpolation of [lat, lon] along coords at targetMeters.
 */
export function interpolatePointAtDistance(coords, cumDists, targetMeters, hintIdx = 0) {
  if (!coords.length) return { lat: 0, lon: 0, idx: 0 };
  if (targetMeters <= 0) return { lat: coords[0][0], lon: coords[0][1], idx: 0 };
  const lastIdx = coords.length - 1;
  if (targetMeters >= cumDists[lastIdx]) {
    return { lat: coords[lastIdx][0], lon: coords[lastIdx][1], idx: lastIdx };
  }

  let lo = Math.max(0, Math.min(hintIdx, lastIdx - 1));
  if (cumDists[lo] > targetMeters) lo = 0;
  let hi = lastIdx;
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1;
    if (cumDists[mid] <= targetMeters) lo = mid;
    else hi = mid;
  }

  const segLen = cumDists[lo + 1] - cumDists[lo];
  const frac = segLen > 0 ? (targetMeters - cumDists[lo]) / segLen : 0;
  return {
    lat: coords[lo][0] + (coords[lo + 1][0] - coords[lo][0]) * frac,
    lon: coords[lo][1] + (coords[lo + 1][1] - coords[lo][1]) * frac,
    idx: lo
  };
}

/**
 * Estimates the tightest turning radius (in meters) across a distance window [startM, endM]
 * by marching along polyline points separated by >= 35m so tiny digitization jitter is ignored.
 */
export function estimateMinCurveRadius(coords, cumDists, startM, endM) {
  if (coords.length < 3) return { minRadiusM: Infinity, maxTurnDeg: 0 };

  const pad = 40;
  const searchStart = Math.max(0, startM - pad);
  const searchEnd = Math.min(cumDists[cumDists.length - 1], endM + pad);

  // Find starting vertex index
  let lo = 0;
  let hi = cumDists.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (cumDists[mid] < searchStart) lo = mid + 1;
    else hi = mid;
  }

  const anchorPoints = [];
  let lastAddedDist = -Infinity;
  for (let i = Math.max(0, lo - 1); i < coords.length; i++) {
    if (cumDists[i] - lastAddedDist >= 35) {
      anchorPoints.push({ lat: coords[i][0], lon: coords[i][1], d: cumDists[i] });
      lastAddedDist = cumDists[i];
    }
    if (cumDists[i] > searchEnd && anchorPoints.length >= 3) break;
  }

  let minRadiusM = Infinity;
  let maxTurnDeg = 0;

  for (let i = 1; i < anchorPoints.length - 1; i++) {
    const a = anchorPoints[i - 1];
    const b = anchorPoints[i];
    const c = anchorPoints[i + 1];
    if (b.d < startM - 20 || b.d > endM + 20) continue;

    const b1 = bearingDegrees(a.lat, a.lon, b.lat, b.lon);
    const b2 = bearingDegrees(b.lat, b.lon, c.lat, c.lon);
    const turnDeg = angleDiffDegrees(b1, b2);
    if (turnDeg > maxTurnDeg) maxTurnDeg = turnDeg;

    if (turnDeg >= 8) {
      const chordAvg = ((b.d - a.d) + (c.d - b.d)) / 2;
      const rad = toRadians(turnDeg);
      const radius = chordAvg / (2 * Math.sin(rad / 2));
      if (radius < minRadiusM) minRadiusM = radius;
    }
  }

  return { minRadiusM, maxTurnDeg };
}
