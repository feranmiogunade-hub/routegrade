import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CALIBRATION_PRESETS,
  CORRIDOR_PRESETS,
  DEFAULT_DIESEL_SETTINGS,
  NIGERIA_HUBS,
  TRUCK_PRESETS
} from './src/data/nigeriaPresets.js';
import { haversineMeters } from './src/polyline.js';
import { analyzeRouteTerrainAndPhysics, combineOutboundAndReturn } from './src/physicsEngine.js';
import { fetchOsmTruckRouteData } from './src/providers/osmValhallaProvider.js';
import {
  PROVIDER_CATALOG,
  fetchHereTruckRouteData,
  fetchTomTomTruckRouteData
} from './src/providers/commercialProviders.js';
import {
  decodePlusCode,
  parseLatLonOrMapUrl,
  resolveGoogleMapsInput,
  searchNigeriaPlaces,
} from './src/geocoding/nigeriaGeocoder.js';
import { createSavedLocationsStore, ROAD_STATUS_PROFILES } from './src/storage/savedLocationsStore.js';

const savedLocationsStore = createSavedLocationsStore();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3456;

app.use(express.json({ limit: '2mb' }));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules/leaflet/dist')));
app.use(
  express.static(path.join(__dirname, 'public'), {
    etag: false,
    lastModified: false,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store');
    }
  })
);
app.use('/api', (req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  const start = Date.now();
  res.on('finish', () => {
    console.log(`[API] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

// In-memory geocode cache
const geocodeCache = new Map();

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'RouteGrade Truck Terrain & KM Engine',
    defaultProvider: 'osm-valhalla',
    timestamp: new Date().toISOString()
  });
});

app.get('/api/bootstrap', (_req, res) => {
  const providers = PROVIDER_CATALOG.map((p) => ({
    ...p,
    envConfigured:
      p.id === 'here-truck'
        ? Boolean(process.env.HERE_API_KEY)
        : p.id === 'tomtom-truck'
          ? Boolean(process.env.TOMTOM_API_KEY)
          : true
  }));

  res.json({
    truckPresets: TRUCK_PRESETS,
    calibrationPresets: CALIBRATION_PRESETS,
    hubs: NIGERIA_HUBS,
    corridors: CORRIDOR_PRESETS,
    defaultDiesel: DEFAULT_DIESEL_SETTINGS,
    roadStatusProfiles: Object.values(ROAD_STATUS_PROFILES),
    savedLocations: savedLocationsStore.listLocations(),
    providers
  });
});

const ARCGIS_GEOCODE_URL =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates';
const ARCGIS_SUGGEST_URL =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest';
const ARCGIS_REVERSE_URL =
  'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/reverseGeocode';
const OPEN_METEO_GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

function parseLatLonQuery(q) {
  // Support raw "lat, lon" OR Google Maps URLs (@lat,lon | ?q=lat,lon | !3dlat!4dlon)
  const rawMatch = q.match(/^\s*(-?\d{1,2}(?:\.\d+)?)\s*[,\s]\s*(-?\d{1,3}(?:\.\d+)?)\s*$/);
  if (rawMatch) {
    const lat = Number(rawMatch[1]);
    const lon = Number(rawMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -85 && lat <= 85 && lon >= -180 && lon <= 180) {
      return { lat, lon };
    }
  }
  const gmapsMatch =
    q.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/) ||
    q.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/) ||
    q.match(/[?&](?:q|ll|query)=(-?\d{1,2}\.\d+)(?:,|%2C)\s*(-?\d{1,3}\.\d+)/i);
  if (gmapsMatch) {
    const lat = Number(gmapsMatch[1]);
    const lon = Number(gmapsMatch[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && lat >= -85 && lat <= 85 && lon >= -180 && lon <= 180) {
      return { lat, lon };
    }
  }
  return null;
}

async function fetchJsonTimed(url, timeoutMs = 7000, headers = {}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal, headers });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

async function reverseGeocodeArcGis(lat, lon) {
  try {
    const data = await fetchJsonTimed(
      `${ARCGIS_REVERSE_URL}?location=${lon},${lat}&f=json`,
      5000
    );
    const addr = data?.address;
    if (addr) {
      const cleanLong = String(addr.LongLabel || addr.Match_addr || '').replace(/,\s*NGA$/i, '').trim();
      const short =
        addr.ShortLabel ||
        addr.Neighborhood ||
        addr.City ||
        addr.District ||
        addr.Subregion ||
        addr.Region ||
        cleanLong.split(',')[0];
      if (cleanLong) {
        return { name: cleanLong, short: short || cleanLong };
      }
    }
  } catch {
    // Fallback below
  }
  return null;
}

function formatArcGisCandidate(c) {
  const attrs = c.attributes || {};
  const lat = Number(c.location?.y);
  const lon = Number(c.location?.x);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const longLabel = String(attrs.LongLabel || c.address || '').replace(/,\s*NGA$/i, '').trim();
  const short = String(attrs.ShortLabel || attrs.PlaceName || longLabel.split(',')[0] || '').trim();
  const addrType = attrs.Addr_type || 'Place';
  const region = attrs.Region || '';
  const typeLabel =
    addrType === 'PointAddress' || addrType === 'StreetAddress'
      ? 'Exact Address'
      : addrType === 'StreetName'
        ? 'Exact Street'
        : addrType === 'POI'
          ? 'Landmark / Site'
          : addrType === 'Locality'
            ? 'Town / Area'
            : addrType;
  const subParts = [typeLabel, attrs.Subregion, region]
    .filter(Boolean)
    .filter((v, idx, arr) => arr.indexOf(v) === idx);

  const source =
    addrType === 'PointAddress' || addrType === 'StreetAddress'
      ? 'Exact Addr'
      : addrType === 'StreetName'
        ? 'Street'
        : addrType === 'POI'
          ? 'Site / POI'
          : 'Town / Area';

  return {
    id: `arc-${lat.toFixed(5)}-${lon.toFixed(5)}`,
    name: longLabel || c.address,
    short: short || longLabel,
    subtitle: subParts.join(' · ') || longLabel,
    lat,
    lon,
    source,
    precisionRank:
      addrType === 'PointAddress' || addrType === 'StreetAddress'
        ? 4
        : addrType === 'StreetName' || addrType === 'POI'
          ? 3
          : 2
  };
}

app.get('/api/geocode', async (req, res) => {
  const q = String(req.query.q || '').trim();
  const country = String(req.query.country || 'ng').trim().toLowerCase();

  if (q.length < 2) {
    const sampleCities = NIGERIA_HUBS.filter((h) =>
      ['onitsha-plant', 'enugu-9mile', 'aba', 'onne-port', 'benin-bypass', 'abuja-central', 'apapa-port', 'kano'].includes(h.id)
    ).map((h) => ({
      id: h.id,
      name: h.name,
      short: h.short,
      subtitle: `${h.state} State · ${h.id === 'onitsha-plant' ? 'Home Plant' : 'Quick sample'}`,
      lat: h.lat,
      lon: h.lon,
      source: h.id === 'onitsha-plant' ? 'Plant' : 'Sample'
    }));
    return res.json({ results: sampleCities, isSampleList: true });
  }

  const qLower = q.toLowerCase();
  const savedMatches = savedLocationsStore
    .listLocations()
    .filter((loc) => {
      const hay = `${loc.name} ${loc.address} ${loc.roadLabel} ${loc.note || ''}`.toLowerCase();
      return qLower.split(/\s+/).filter((t) => t.length >= 2).every((t) => hay.includes(t));
    })
    .slice(0, 4)
    .map((loc) => ({
      id: loc.id,
      name: loc.name,
      short: loc.name,
      subtitle: `Saved · ${loc.roadShortLabel || loc.roadLabel} (${loc.refinedSpeedKmh} km/h · Verified ${loc.reportCount}x)`,
      lat: loc.lat,
      lon: loc.lon,
      source: 'Saved Location',
      precisionRank: -1,
    }));

  const cacheKey = `v3:${country}:${qLower}`;
  if (geocodeCache.has(cacheKey)) {
    const cachedList = geocodeCache.get(cacheKey);
    const merged = [...savedMatches];
    for (const item of cachedList) {
      if (!merged.some((m) => haversineMeters(m.lat, m.lon, item.lat, item.lon) < 120)) {
        merged.push(item);
      }
    }
    return res.json({ results: merged.slice(0, 8) });
  }

  const rawResults = await searchNigeriaPlaces({
    query: q,
    countryCode: country === 'all' ? 'all' : 'ng',
    nigeriaHubs: NIGERIA_HUBS,
    reverseGeocodeFn: reverseGeocodeArcGis,
  });
  const geoResults = rawResults.map((item, idx) => ({
    id: item.id || `ng-${idx}-${item.lat.toFixed(4)}-${item.lon.toFixed(4)}`,
    name: item.name,
    short: item.short || item.name,
    subtitle: item.subtitle,
    lat: item.lat,
    lon: item.lon,
    source: item.source || 'Nigeria',
    precisionRank: item.precisionRank ?? 3,
  }));
  if (geoResults.length > 0) {
    geocodeCache.set(cacheKey, geoResults);
  }
  const merged = [...savedMatches];
  for (const item of geoResults) {
    if (!merged.some((m) => haversineMeters(m.lat, m.lon, item.lat, item.lon) < 120)) {
      merged.push(item);
    }
  }
  return res.json({ results: merged.slice(0, 8) });

  const arcParams = new URLSearchParams({
    SingleLine: q,
    outFields: 'Match_addr,LongLabel,ShortLabel,PlaceName,City,Subregion,Region,Type,Addr_type',
    f: 'json',
    maxLocations: '6'
  });
  const sugParams = new URLSearchParams({
    text: q,
    f: 'json',
    maxSuggestions: '5'
  });
  if (country && country !== 'all') {
    arcParams.set('countryCode', 'NGA');
    sugParams.set('countryCode', 'NGA');
  }

  const townQuery = q.split(',')[0].trim();
  const omParams = new URLSearchParams({
    name: townQuery,
    count: '6',
    language: 'en',
    format: 'json'
  });

  const [arcRes, sugRes, omRes] = await Promise.allSettled([
    fetchJsonTimed(`${ARCGIS_GEOCODE_URL}?${arcParams.toString()}`, 7000),
    fetchJsonTimed(`${ARCGIS_SUGGEST_URL}?${sugParams.toString()}`, 5000),
    fetchJsonTimed(`${OPEN_METEO_GEO_URL}?${omParams.toString()}`, 5000)
  ]);

  const combined = [];

  if (/(?:niger\s+bridge(?:\s+(?:industrial\s+)?layout)?|onitsha\s+plant)/i.test(qLower)) {
    const plant = NIGERIA_HUBS.find((h) => h.id === 'onitsha-plant');
    if (plant) {
      combined.push({
        id: plant.id,
        name: plant.name,
        short: plant.short,
        subtitle: 'Company Beverage Plant · Bridge Head, Onitsha, Anambra',
        lat: plant.lat,
        lon: plant.lon,
        source: 'Plant',
        precisionRank: 5
      });
    }
  }

  // Resolve top street/POI/address suggestions via magicKey for exact street & building placement
  if (sugRes.status === 'fulfilled' && Array.isArray(sugRes.value?.suggestions)) {
    const topSugs = sugRes.value.suggestions.slice(0, 4);
    const resolvedSugs = await Promise.allSettled(
      topSugs.map((s) => {
        const p = new URLSearchParams({
          SingleLine: s.text,
          magicKey: s.magicKey,
          outFields: 'Match_addr,LongLabel,ShortLabel,PlaceName,City,Subregion,Region,Type,Addr_type',
          f: 'json',
          maxLocations: '1'
        });
        return fetchJsonTimed(`${ARCGIS_GEOCODE_URL}?${p.toString()}`, 5000);
      })
    );
    for (const r of resolvedSugs) {
      if (r.status === 'fulfilled' && r.value?.candidates?.[0]) {
        const fmt = formatArcGisCandidate(r.value.candidates[0]);
        if (fmt) combined.push(fmt);
      }
    }
  }

  if (arcRes.status === 'fulfilled') {
    for (const c of arcRes.value?.candidates || []) {
      const fmt = formatArcGisCandidate(c);
      if (fmt) combined.push(fmt);
    }
  }

  // If user typed a leading plot/building number (e.g. "82 Azikiwe Road, Aba") and only town-level matched,
  // also search stripped street name so the exact road is offered
  const hasStreetPrecision = combined.some((c) => c.precisionRank >= 3);
  const strippedStreet = q.replace(/^\s*(?:plot|no\.?|number)?\s*\d+[a-z]?(?:\s*[-,/]\s*\d+)?\s+/i, '').trim();
  if (!hasStreetPrecision && strippedStreet.length >= 4 && strippedStreet.toLowerCase() !== qLower) {
    try {
      const p2 = new URLSearchParams({
        SingleLine: strippedStreet,
        outFields: 'Match_addr,LongLabel,ShortLabel,PlaceName,City,Subregion,Region,Type,Addr_type',
        f: 'json',
        maxLocations: '3'
      });
      if (country && country !== 'all') p2.set('countryCode', 'NGA');
      const fallbackStreet = await fetchJsonTimed(`${ARCGIS_GEOCODE_URL}?${p2.toString()}`, 4500);
      for (const c of fallbackStreet?.candidates || []) {
        const fmt = formatArcGisCandidate(c);
        if (fmt && fmt.precisionRank >= 3) combined.unshift(fmt);
      }
    } catch {
      // Ignore secondary fallback failure
    }
  }

  if (omRes.status === 'fulfilled') {
    const omList = (omRes.value?.results || []).filter((item) =>
      country === 'all' ? true : item.country_code === 'NG'
    );
    for (const item of omList) {
      const state = item.admin1 || item.country || '';
      const lga = item.admin2 ? `${item.admin2}, ` : '';
      const fullName = state ? `${item.name}, ${lga}${state}` : item.name;
      combined.push({
        id: `om-${item.id}`,
        name: fullName,
        short: item.name,
        subtitle: `${lga}${state}${item.population ? ` · Pop ${item.population.toLocaleString()}` : ''}`,
        lat: Number(item.latitude),
        lon: Number(item.longitude),
        source: 'Town / LGA',
        precisionRank: 1
      });
    }
  }

  // Fallback local matches if external geocoders fail transiently
  if (combined.length === 0) {
    for (const h of NIGERIA_HUBS) {
      if (
        h.name.toLowerCase().includes(qLower) ||
        h.short.toLowerCase().includes(qLower) ||
        h.state.toLowerCase().includes(qLower)
      ) {
        combined.push({
          id: h.id,
          name: h.name,
          short: h.short,
          subtitle: `${h.state} State`,
          lat: h.lat,
          lon: h.lon,
          source: 'Directory',
          precisionRank: 1
        });
      }
    }
  }

  // Deduplicate candidates within 350m (keep finer street pins distinct inside a city!)
  const deduped = [];
  for (const item of combined) {
    const normName = item.name.toLowerCase().replace(/[^a-z0-9]/g, '');
    const dup = deduped.some((existing) => {
      const dist = haversineMeters(existing.lat, existing.lon, item.lat, item.lon);
      if (dist < 350) return true;
      const exName = existing.name.toLowerCase().replace(/[^a-z0-9]/g, '');
      return dist < 4000 && exName === normName;
    });
    if (!dup) deduped.push(item);
  }

  const finalResults = deduped.slice(0, 8);
  if (finalResults.length > 0) {
    geocodeCache.set(cacheKey, finalResults);
  }
  res.json({ results: finalResults });
});

app.get('/api/reverse-geocode', async (req, res) => {
  const lat = Number(req.query.lat);
  const lon = Number(req.query.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return res.status(400).json({ error: 'Invalid lat/lon coordinates.' });
  }

  const rev = await reverseGeocodeArcGis(lat, lon);
  if (rev) {
    return res.json({ name: rev.name, short: rev.short, lat, lon });
  }

  res.json({
    name: `Pinned Point (${lat.toFixed(4)}, ${lon.toFixed(4)})`,
    short: `${lat.toFixed(3)}, ${lon.toFixed(3)}`,
    lat,
    lon
  });
});

app.post('/api/resolve-maps-link', async (req, res) => {
  try {
    const rawInput = String(req.body?.input || '').trim();
    if (!rawInput || rawInput.length < 3) {
      return res.status(400).json({ error: 'Paste a Google Maps share link, Plus Code, or coordinates.' });
    }
    const resolved = await resolveGoogleMapsInput(rawInput, {
      nigeriaHubs: NIGERIA_HUBS,
      reverseGeocodeFn: reverseGeocodeArcGis,
    });
    if (!resolved || !Number.isFinite(resolved.lat) || !Number.isFinite(resolved.lon)) {
      return res.status(404).json({
        error: 'Could not extract a map location from that link/text. Try copying the Google Maps link, Plus Code, or coordinates.',
      });
    }
    return res.json({
      ok: true,
      name: resolved.name,
      short: resolved.short || resolved.name,
      subtitle: resolved.subtitle,
      lat: resolved.lat,
      lon: resolved.lon,
      source: resolved.source || 'Google Maps Pin',
    });
  } catch (err) {
    return res.status(500).json({ error: err?.message || 'Failed to resolve Google Maps location.' });
  }
});

app.get('/api/saved-locations', (_req, res) => {
  res.json({ locations: savedLocationsStore.listLocations() });
});

app.post('/api/saved-locations', (req, res) => {
  try {
    const result = savedLocationsStore.saveOrRefineLocation(req.body || {});
    res.json({
      ok: true,
      action: result.action,
      location: result.location,
      locations: savedLocationsStore.listLocations(),
    });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Unable to save location.' });
  }
});

app.post('/api/saved-locations/:id/refine', (req, res) => {
  try {
    const updated = savedLocationsStore.refineLocationById(req.params.id, req.body || {});
    if (!updated) {
      return res.status(404).json({ error: 'Saved location not found.' });
    }
    res.json({
      ok: true,
      location: updated,
      locations: savedLocationsStore.listLocations(),
    });
  } catch (err) {
    res.status(400).json({ error: err?.message || 'Unable to refine saved road status.' });
  }
});

app.delete('/api/saved-locations/:id', (req, res) => {
  const deleted = savedLocationsStore.deleteLocationById(req.params.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Saved location not found.' });
  }
  res.json({ ok: true, locations: savedLocationsStore.listLocations() });
});

async function fetchRouteForStops(providerId, providerApiKey, stops, truck) {
  if (providerId === 'here-truck') {
    return await fetchHereTruckRouteData({ stops, truck, apiKey: providerApiKey });
  }
  if (providerId === 'tomtom-truck') {
    return await fetchTomTomTruckRouteData({ stops, truck, apiKey: providerApiKey });
  }
  return await fetchOsmTruckRouteData({ stops, truck });
}

app.post('/api/route/calculate', async (req, res) => {
  try {
    const {
      stops,
      truck,
      calibration,
      provider,
      tripMode = 'one-way',
      returnGrossWeightTons
    } = req.body || {};

    if (!Array.isArray(stops) || stops.length < 2) {
      return res.status(400).json({ error: 'Please provide at least an origin and a destination stop.' });
    }
    if (stops.length > 12) {
      return res.status(400).json({ error: 'Maximum of 12 stops per route supported.' });
    }

    const cleanStops = stops.map((s, idx) => {
      const lat = Number(s?.lat);
      const lon = Number(s?.lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon) || lat < -85 || lat > 85 || lon < -180 || lon > 180) {
        throw new Error(`Invalid coordinates on stop #${idx + 1}.`);
      }
      return {
        name: String(s.name || `Stop ${idx + 1}`).slice(0, 140),
        short: String(s.short || s.name || `Stop ${idx + 1}`).slice(0, 70),
        lat,
        lon
      };
    });

    const providerId = provider?.id || 'osm-valhalla';
    const outboundTruck = truck || {};
    const isRoundTrip = tripMode === 'round-trip';
    const savedLocations = savedLocationsStore.listLocations();

    if (!isRoundTrip) {
      const rawRoute = await fetchRouteForStops(providerId, provider?.apiKey, cleanStops, outboundTruck);
      const analysis = analyzeRouteTerrainAndPhysics({
        legs: rawRoute.legs,
        truck: outboundTruck,
        calibration: calibration || {},
        roadRefinements: savedLocations,
      });

      return res.json({
        tripMode: 'one-way',
        provider: {
          id: rawRoute.providerId,
          label: rawRoute.providerLabel,
          truckRestrictionAware: rawRoute.truckRestrictionAware,
          elevationSource: rawRoute.elevationSource,
          hasTraceAttributes: rawRoute.hasTraceAttributes,
          fromCache: Boolean(rawRoute.fromCache),
          fallbackReason: rawRoute.fallbackReason || null
        },
        stops: cleanStops,
        ...analysis
      });
    }

    // Round-Trip ("To & Fro"): compute Outbound (loaded) and Return (reversed stops + return weight)
    const outGvw = Number(outboundTruck.grossWeightTons) || 35;
    const outCargo = Number(outboundTruck.cargoLoadTons) || 0;
    const tareWeight = Math.max(4, outGvw - outCargo);
    const retGvw = Number.isFinite(Number(returnGrossWeightTons))
      ? Math.max(3, Math.min(80, Number(returnGrossWeightTons)))
      : tareWeight;
    const outBaseFuel = Number(outboundTruck.baseFuelLPer100Km) || 38;
    const retFuelFactor = outGvw > 0 ? Math.max(0.62, Math.min(1.05, 0.55 + 0.45 * (retGvw / outGvw))) : 1;

    const returnTruck = {
      ...outboundTruck,
      grossWeightTons: Number(retGvw.toFixed(1)),
      cargoLoadTons: Number(Math.max(0, retGvw - tareWeight).toFixed(1)),
      baseFuelLPer100Km: Number((outBaseFuel * retFuelFactor).toFixed(1))
    };

    const returnStops = [...cleanStops].reverse();
    const [rawOut, rawRet] = await Promise.all([
      fetchRouteForStops(providerId, provider?.apiKey, cleanStops, outboundTruck),
      fetchRouteForStops(providerId, provider?.apiKey, returnStops, returnTruck)
    ]);

    const outboundAnalysis = analyzeRouteTerrainAndPhysics({
      legs: rawOut.legs,
      truck: outboundTruck,
      calibration: calibration || {},
      roadRefinements: savedLocations,
    });
    const returnAnalysis = analyzeRouteTerrainAndPhysics({
      legs: rawRet.legs,
      truck: returnTruck,
      calibration: calibration || {},
      roadRefinements: savedLocations,
    });

    const combined = combineOutboundAndReturn(outboundAnalysis, returnAnalysis);

    res.json({
      provider: {
        id: rawOut.providerId,
        label: rawOut.providerLabel,
        truckRestrictionAware: rawOut.truckRestrictionAware,
        elevationSource: rawOut.elevationSource,
        hasTraceAttributes: rawOut.hasTraceAttributes,
        fromCache: Boolean(rawOut.fromCache && rawRet.fromCache),
        fallbackReason: rawOut.fallbackReason || rawRet.fallbackReason || null
      },
      stops: cleanStops,
      ...combined
    });
  } catch (err) {
    console.error('[/api/route/calculate] error:', err);
    res.status(422).json({
      error: err.message || 'Unable to compute truck route between the selected locations.'
    });
  }
});

// Start server only when executed directly (allows testing imports safely)
const HOST = process.env.HOST || '0.0.0.0';
const isDirectRun = process.argv[1] && path.resolve(process.argv[1]) === __filename;
if (isDirectRun) {
  const server = app.listen(PORT, HOST, () => {
    console.log(`RouteGrade Truck KM server listening on http://${HOST}:${PORT}`);
  });
  const shutdown = () => {
    server.close(() => process.exit(0));
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

export default app;
