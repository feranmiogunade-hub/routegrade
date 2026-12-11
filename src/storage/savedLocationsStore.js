import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { haversineMeters } from '../polyline.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const CUSTOM_DATA_DIR =
  process.env.DATA_DIR ||
  process.env.RAILWAY_VOLUME_MOUNT_PATH ||
  process.env.RENDER_DISK_PATH ||
  '';
const DEFAULT_STORE_PATH = CUSTOM_DATA_DIR
  ? path.resolve(CUSTOM_DATA_DIR, 'savedLocations.json')
  : path.resolve(__dirname, '../../data/savedLocations.json');

export const ROAD_STATUS_PROFILES = {
  smooth: {
    key: 'smooth',
    label: 'Smooth Paved Road',
    shortLabel: 'Smooth Road',
    speedFactor: 1.0,
    defaultSpeedKmh: 50,
    crrExtra: 0,
    severity: 'good',
  },
  moderate: {
    key: 'moderate',
    label: 'Minor Potholes / Tight Street',
    shortLabel: 'Minor Potholes',
    speedFactor: 0.78,
    defaultSpeedKmh: 30,
    crrExtra: 0.004,
    severity: 'medium',
  },
  rough: {
    key: 'rough',
    label: 'Bad Road / Heavy Potholes',
    shortLabel: 'Bad Road',
    speedFactor: 0.56,
    defaultSpeedKmh: 20,
    crrExtra: 0.012,
    severity: 'high',
  },
  severe: {
    key: 'severe',
    label: 'Very Bad / Failed / Flooded',
    shortLabel: 'Severe / Failed',
    speedFactor: 0.36,
    defaultSpeedKmh: 13,
    crrExtra: 0.022,
    severity: 'critical',
  },
};

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}

export function normalizeRoadStatus(status) {
  const key = String(status || 'moderate').toLowerCase().trim();
  return ROAD_STATUS_PROFILES[key] ? key : 'moderate';
}

export function createSavedLocationsStore(filePath = DEFAULT_STORE_PATH) {
  function readAllRaw() {
    try {
      if (!fs.existsSync(filePath)) return [];
      const raw = fs.readFileSync(filePath, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeAllRaw(items) {
    const dir = path.dirname(filePath);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
    const tmp = `${filePath}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(items, null, 2), 'utf8');
    fs.renameSync(tmp, filePath);
  }

  function listLocations() {
    return readAllRaw().sort((a, b) => String(b.updatedAt || '').localeCompare(String(a.updatedAt || '')));
  }

  function getLocationById(id) {
    return readAllRaw().find((item) => item.id === id) || null;
  }

  function buildInitialRecord(payload) {
    const statusKey = normalizeRoadStatus(payload.roadStatus);
    const profile = ROAD_STATUS_PROFILES[statusKey];
    const lat = Number(payload.lat);
    const lon = Number(payload.lon);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
      throw new Error('Valid latitude and longitude are required to save a location.');
    }

    const name = String(payload.name || payload.address || 'Saved Delivery Location').trim().slice(0, 120);
    const address = String(payload.address || payload.name || '').trim().slice(0, 160);
    const observedSpeedKmh = clamp(
      Number.isFinite(Number(payload.observedSpeedKmh)) && Number(payload.observedSpeedKmh) > 0
        ? Number(payload.observedSpeedKmh)
        : profile.defaultSpeedKmh,
      5,
      80
    );
    const impactRadiusKm = clamp(Number(payload.impactRadiusKm) || 2.0, 0.3, 15.0);
    const delayMinutes = clamp(Number(payload.delayMinutes) || 0, 0, 240);
    const note = String(payload.note || '').trim().slice(0, 220);
    const now = new Date().toISOString();

    return {
      id: payload.id || `loc-${crypto.randomUUID().slice(0, 8)}`,
      name,
      address,
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      roadStatus: statusKey,
      roadLabel: profile.label,
      roadShortLabel: profile.shortLabel,
      impactRadiusKm: Number(impactRadiusKm.toFixed(2)),
      refinedSpeedKmh: Math.round(observedSpeedKmh),
      refinedSpeedFactor: profile.speedFactor,
      refinedCrrExtra: profile.crrExtra,
      refinedDelayMinutes: Number(delayMinutes.toFixed(1)),
      reportCount: 1,
      confidencePct: 65,
      note,
      tripReports: [
        {
          timestamp: now,
          roadStatus: statusKey,
          roadLabel: profile.label,
          observedSpeedKmh: Math.round(observedSpeedKmh),
          delayMinutes: Number(delayMinutes.toFixed(1)),
          note,
        },
      ],
      createdAt: now,
      updatedAt: now,
    };
  }

  function applyRefinementToRecord(existing, payload) {
    const statusKey = normalizeRoadStatus(payload.roadStatus || existing.roadStatus);
    const profile = ROAD_STATUS_PROFILES[statusKey];
    const latestSpeed = clamp(
      Number.isFinite(Number(payload.observedSpeedKmh)) && Number(payload.observedSpeedKmh) > 0
        ? Number(payload.observedSpeedKmh)
        : profile.defaultSpeedKmh,
      5,
      80
    );
    const latestDelay = clamp(
      Number.isFinite(Number(payload.delayMinutes)) ? Number(payload.delayMinutes) : existing.refinedDelayMinutes || 0,
      0,
      240
    );
    const impactRadiusKm = clamp(
      Number(payload.impactRadiusKm) || existing.impactRadiusKm || 2.0,
      0.3,
      15.0
    );

    // Weighted refinement blending: 65% newest field trip observation + 35% historical baseline
    const blendedSpeed = Math.round(0.65 * latestSpeed + 0.35 * (existing.refinedSpeedKmh || latestSpeed));
    const blendedFactor = Number((0.65 * profile.speedFactor + 0.35 * (existing.refinedSpeedFactor || profile.speedFactor)).toFixed(3));
    const blendedCrr = Number((0.65 * profile.crrExtra + 0.35 * (existing.refinedCrrExtra ?? profile.crrExtra)).toFixed(4));
    const blendedDelay = Number((0.65 * latestDelay + 0.35 * (existing.refinedDelayMinutes || 0)).toFixed(1));

    const nextCount = (existing.reportCount || 1) + 1;
    const confidencePct = Math.min(98, 55 + nextCount * 12);
    const now = new Date().toISOString();
    const note = String(payload.note ?? existing.note ?? '').trim().slice(0, 220);

    const reportEntry = {
      timestamp: now,
      roadStatus: statusKey,
      roadLabel: profile.label,
      observedSpeedKmh: Math.round(latestSpeed),
      delayMinutes: Number(latestDelay.toFixed(1)),
      note: String(payload.note || '').trim().slice(0, 220),
    };

    const nextHistory = [reportEntry, ...(existing.tripReports || [])].slice(0, 15);

    return {
      ...existing,
      name: payload.name ? String(payload.name).trim().slice(0, 120) : existing.name,
      address: payload.address ? String(payload.address).trim().slice(0, 160) : existing.address,
      roadStatus: statusKey,
      roadLabel: profile.label,
      roadShortLabel: profile.shortLabel,
      impactRadiusKm: Number(impactRadiusKm.toFixed(2)),
      refinedSpeedKmh: blendedSpeed,
      refinedSpeedFactor: blendedFactor,
      refinedCrrExtra: blendedCrr,
      refinedDelayMinutes: blendedDelay,
      reportCount: nextCount,
      confidencePct,
      note: note || existing.note || '',
      tripReports: nextHistory,
      updatedAt: now,
    };
  }

  function saveOrRefineLocation(payload) {
    const items = readAllRaw();
    const lat = Number(payload.lat);
    const lon = Number(payload.lon);

    // Match explicit ID first, or same spot within 250m unless forceNew is set
    let existingIdx = -1;
    if (payload.id) {
      existingIdx = items.findIndex((i) => i.id === payload.id);
    }
    if (existingIdx === -1 && !payload.forceNew && Number.isFinite(lat) && Number.isFinite(lon)) {
      existingIdx = items.findIndex((i) => haversineMeters(i.lat, i.lon, lat, lon) <= 250);
    }

    if (existingIdx !== -1) {
      const updated = applyRefinementToRecord(items[existingIdx], payload);
      items[existingIdx] = updated;
      writeAllRaw(items);
      return { action: 'refined', location: updated };
    }

    const created = buildInitialRecord(payload);
    items.unshift(created);
    writeAllRaw(items);
    return { action: 'saved', location: created };
  }

  function refineLocationById(id, payload) {
    const items = readAllRaw();
    const idx = items.findIndex((i) => i.id === id);
    if (idx === -1) return null;
    const updated = applyRefinementToRecord(items[idx], payload);
    items[idx] = updated;
    writeAllRaw(items);
    return updated;
  }

  function deleteLocationById(id) {
    const items = readAllRaw();
    const filtered = items.filter((i) => i.id !== id);
    if (filtered.length === items.length) return false;
    writeAllRaw(filtered);
    return true;
  }

  return {
    listLocations,
    getLocationById,
    saveOrRefineLocation,
    refineLocationById,
    deleteLocationById,
    filePath,
  };
}
