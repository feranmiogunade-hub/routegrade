import { TelemetryChart } from './chart.js';

const state = {
  bootstrap: null,
  stops: [],
  tripMode: 'round-trip',
  dispatchMode: 'loaded-empties',
  emptiesPreset: 'bottles',
  mapDirectionFilter: 'outbound',
  activeTruckPresetId: 'faw-j5p-sevan',
  activeCalPresetId: 'standard',
  provider: { id: 'osm-valhalla', apiKey: '' },
  mapColorMode: 'grade',
  pinMode: false,
  pinTargetMode: 'last',
  gmapsTargetMode: 'last',
  mapBaseLayer: 'google-street',
  savedLocations: [],
  editingSavedId: null,
  saveSourceStopMode: 'last',
  saveRoadStatus: 'rough',
  zoneFilter: 'all',
  zoneSort: 'km',
  lastResult: null,
  isCalculating: false
};

// DOM References
const stopsListEl = document.getElementById('stops-list');
const corridorSelectEl = document.getElementById('corridor-preset-select');
const nigeriaOnlyEl = document.getElementById('nigeria-only-toggle');
const dispatchDetailPanel = document.getElementById('dispatch-detail-panel');
const loadedEmptiesConfigEl = document.getElementById('loaded-empties-config');
const emptyTruckConfigEl = document.getElementById('empty-truck-config');
const loadedCycleSummaryEl = document.getElementById('loaded-cycle-summary');
const emptyTruckSummaryEl = document.getElementById('empty-truck-summary');
const emptiesCargoInput = document.getElementById('empties-cargo-input');
const emptiesRatioBtn = document.getElementById('empties-ratio-btn');
const emptiesZeroBtn = document.getElementById('empties-zero-btn');
const dieselPriceInput = document.getElementById('diesel-price-input');
const fleetFuelRateInput = document.getElementById('fleet-fuel-rate-input');
const fleetFuelRateLabel = document.getElementById('fleet-fuel-rate-label');
const addStopBtn = document.getElementById('add-stop-btn');
const reverseStopsBtn = document.getElementById('reverse-stops-btn');
const pinModeBtn = document.getElementById('pin-mode-btn');
const resetPlantBtn = document.getElementById('reset-plant-btn');
const pinModeHint = document.getElementById('pin-mode-hint');
const gmapsTagBtn = document.getElementById('gmaps-tag-btn');
const gmapsTagPanel = document.getElementById('gmaps-tag-panel');
const gmapsCloseBtn = document.getElementById('gmaps-close-btn');
const gmapsOpenBtn = document.getElementById('gmaps-open-btn');
const gmapsLinkInput = document.getElementById('gmaps-link-input');
const gmapsApplyBtn = document.getElementById('gmaps-apply-btn');
const gmapsPanelFeedback = document.getElementById('gmaps-panel-feedback');
const savedCountTag = document.getElementById('saved-count-tag');
const openSaveLocBtn = document.getElementById('open-save-loc-btn');
const saveLocPanel = document.getElementById('save-loc-panel');
const saveLocPanelTitle = document.getElementById('save-loc-panel-title');
const saveLocCloseBtn = document.getElementById('save-loc-close-btn');
const saveLocTargetRow = document.getElementById('save-loc-target-row');
const saveLocNameInput = document.getElementById('save-loc-name');
const saveLocSpeedInput = document.getElementById('save-loc-speed');
const saveLocDelayInput = document.getElementById('save-loc-delay');
const saveLocRadiusInput = document.getElementById('save-loc-radius');
const saveLocNoteInput = document.getElementById('save-loc-note');
const saveLocSubmitBtn = document.getElementById('save-loc-submit-btn');
const saveLocCancelBtn = document.getElementById('save-loc-cancel-btn');
const saveLocFeedback = document.getElementById('save-loc-feedback');
const savedLocationsListEl = document.getElementById('saved-locations-list');
const roadIntelBannerEl = document.getElementById('road-intelligence-banner');

const truckPresetsEl = document.getElementById('truck-preset-pills');
const truckPresetTag = document.getElementById('truck-preset-tag');
const rigSpecBanner = document.getElementById('rig-spec-banner');
const gvwInput = document.getElementById('truck-gvw');
const cargoInput = document.getElementById('truck-cargo');
const hpInput = document.getElementById('truck-hp');
const speedInput = document.getElementById('truck-speed');
const heightInput = document.getElementById('truck-height');
const lengthInput = document.getElementById('truck-length');
const useHillsSelect = document.getElementById('truck-use-hills');
const hazmatCheck = document.getElementById('truck-hazmat');
const avoidTollsCheck = document.getElementById('truck-avoid-tolls');

const calPresetsEl = document.getElementById('calibration-preset-pills');
const calPresetTag = document.getElementById('cal-preset-tag');
const calClimbSlider = document.getElementById('cal-climb');
const calDescentSlider = document.getElementById('cal-descent');
const calSlowdownSlider = document.getElementById('cal-slowdown');
const calClimbVal = document.getElementById('cal-climb-val');
const calDescentVal = document.getElementById('cal-descent-val');
const calSlowdownVal = document.getElementById('cal-slowdown-val');

const calculateBtn = document.getElementById('calculate-btn');
const statusMessageEl = document.getElementById('status-message');
const exportCsvBtn = document.getElementById('export-csv-btn');
const printReportBtn = document.getElementById('print-report-btn');

const kpiDirPill = document.getElementById('kpi-dir-pill');
const kpiFlatKm = document.getElementById('kpi-flat-km');
const kpiFlatSub = document.getElementById('kpi-flat-sub');
const kpi3dKm = document.getElementById('kpi-3d-km');
const kpi3dSub = document.getElementById('kpi-3d-sub');
const kpiAdjKm = document.getElementById('kpi-adj-km');
const kpiAdjSub = document.getElementById('kpi-adj-sub');
const kpiFuelLabel = document.getElementById('kpi-fuel-label');
const kpiFuelPill = document.getElementById('kpi-fuel-pill');
const kpiEta = document.getElementById('kpi-eta');
const kpiEtaSub = document.getElementById('kpi-eta-sub');

const mapDirFilterGroup = document.getElementById('map-dir-filter');
const mapLegendEl = document.getElementById('map-legend');
const zonesTabCount = document.getElementById('zones-tab-count');
const waterfallRowsEl = document.getElementById('waterfall-rows');
const physicsFactsEl = document.getElementById('physics-facts');
const legsTableBody = document.querySelector('#legs-table tbody');
const zonesTableBody = document.querySelector('#zones-table tbody');
const distributionBarsEl = document.getElementById('distribution-bars');
const zoneSortSelect = document.getElementById('zone-sort-select');

// Provider Modal DOM
const openProviderModalBtn = document.getElementById('open-provider-modal-btn');
const activeProviderBadge = document.getElementById('active-provider-badge');
const providerModal = document.getElementById('provider-modal');
const closeProviderModalBtn = document.getElementById('close-provider-modal-btn');
const cancelProviderBtn = document.getElementById('cancel-provider-btn');
const saveProviderBtn = document.getElementById('save-provider-btn');
const providerListEl = document.getElementById('provider-list');
const apiKeyGroupEl = document.getElementById('api-key-group');
const commercialApiKeyInput = document.getElementById('commercial-api-key-input');

// Map & Layers
let map;
let routeLayerGroup;
let markersLayerGroup;
let zonesLayerGroup;
let hoverCursorMarker;
let chart;
let recalcDebounceTimer = null;

function formatDuration(totalSec) {
  const totalMin = Math.max(0, Math.round((Number(totalSec) || 0) / 60));
  const hrs = Math.floor(totalMin / 60);
  const mins = totalMin % 60;
  if (hrs === 0) return `${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

function getFuelPricing() {
  const pricePerLiterNgn = Math.max(1, Number(dieselPriceInput?.value) || 987);
  const rateLPerKm = Math.max(0.05, Number(fleetFuelRateInput?.value) || 0.5);
  const kmPerLiter = rateLPerKm > 0 ? 1 / rateLPerKm : 2;
  return { pricePerLiterNgn, rateLPerKm, kmPerLiter };
}

function formatNgn(amount) {
  return `₦${Math.round(amount).toLocaleString('en-NG')}`;
}

function escapeHtml(str) {
  return String(str || '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function setStatus(text, isError = false) {
  statusMessageEl.textContent = text;
  statusMessageEl.classList.toggle('error', isError);
}

function setCalculating(active) {
  state.isCalculating = active;
  calculateBtn.disabled = active;
  const spinner = calculateBtn.querySelector('.btn-spinner');
  const label = calculateBtn.querySelector('.btn-label');
  if (active) {
    spinner.classList.remove('hidden');
    label.textContent =
      state.tripMode === 'round-trip'
        ? 'Calculating To & Fro Diesel & KM…'
        : 'Calculating Route & Terrain…';
  } else {
    spinner.classList.add('hidden');
    label.textContent =
      state.tripMode === 'round-trip'
        ? 'Calculate To & Fro Diesel & KM'
        : 'Calculate Truck KM & Terrain';
  }
}

function syncDispatchUi() {
  const gvw = Number(gvwInput.value) || 44.5;
  const cargo = cargoInput.value !== '' && Number.isFinite(Number(cargoInput.value)) ? Number(cargoInput.value) : 0;
  const tare = Math.max(4, gvw - cargo);
  const preset = state.bootstrap?.truckPresets.find((p) => p.id === state.activeTruckPresetId);
  const { kmPerLiter } = getFuelPricing();

  if (fleetFuelRateLabel) {
    fleetFuelRateLabel.textContent = `Fuel Rate (L/km · ${kmPerLiter.toFixed(1)} km/L)`;
  }

  if (rigSpecBanner && preset) {
    rigSpecBanner.innerHTML = `
      <div><strong>Tractor:</strong> ${escapeHtml(preset.tractorSpec || preset.name)}</div>
      <div><strong>Trailer:</strong> ${escapeHtml(preset.trailerSpec || preset.description)} · <strong>Tare:</strong> ${tare.toFixed(1)} t</div>
    `;
  }

  if (state.dispatchMode === 'loaded-empties') {
    if (state.emptiesPreset === 'bottles') {
      emptiesCargoInput.value = Number((cargo * 0.4).toFixed(1));
    } else if (state.emptiesPreset === 'zero') {
      emptiesCargoInput.value = 0;
    }
    const emptiesCargo = Math.max(0, Number(emptiesCargoInput.value) || 0);
    const retGvw = Number((tare + emptiesCargo).toFixed(1));

    loadedEmptiesConfigEl.classList.remove('hidden');
    emptyTruckConfigEl.classList.add('hidden');
    dispatchDetailPanel.classList.remove('empty-mode');

    const backText =
      state.tripMode === 'one-way'
        ? 'One-Way (To Only)'
        : emptiesCargo > 0
          ? `<strong>${retGvw.toFixed(1)} t</strong> (${emptiesCargo.toFixed(1)}t empties)`
          : `<strong>${tare.toFixed(1)} t</strong> (0t empty)`;
    loadedCycleSummaryEl.innerHTML = `Out: <strong>${gvw.toFixed(1)} t</strong> (${cargo.toFixed(1)}t drinks) → Back: ${backText}`;

    emptiesRatioBtn.classList.toggle('active', state.emptiesPreset === 'bottles');
    emptiesZeroBtn.classList.toggle('active', state.emptiesPreset === 'zero');
  } else {
    loadedEmptiesConfigEl.classList.add('hidden');
    emptyTruckConfigEl.classList.remove('hidden');
    dispatchDetailPanel.classList.add('empty-mode');
    emptyTruckSummaryEl.innerHTML = `Empty Truck Only: <strong>${tare.toFixed(1)} t Tare</strong> (0 t drinks · scaled fuel)`;
  }

  document.querySelectorAll('.dispatch-mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.dispatchMode === state.dispatchMode);
  });
  document.querySelectorAll('.leg-dir-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tripMode === state.tripMode);
  });
}

function getReturnGrossWeightTons() {
  const gvw = Number(gvwInput.value) || 35;
  const cargo = cargoInput.value !== '' && Number.isFinite(Number(cargoInput.value)) ? Number(cargoInput.value) : 0;
  const tare = Math.max(4, gvw - cargo);
  if (state.dispatchMode === 'empty-truck') return Number(tare.toFixed(1));
  const emptiesCargo = Math.max(0, Number(emptiesCargoInput.value) || 0);
  return Number((tare + emptiesCargo).toFixed(1));
}

// =========================================================================
// Map Setup & Instant Pin Sync
// =========================================================================
let baseLayersMap = {};

function setMapBaseLayer(layerKey) {
  if (!map || !baseLayersMap[layerKey]) return;
  Object.values(baseLayersMap).forEach((layer) => {
    if (map.hasLayer(layer)) map.removeLayer(layer);
  });
  baseLayersMap[layerKey].addTo(map);
  state.mapBaseLayer = layerKey;
  document.querySelectorAll('.map-base-btn').forEach((b) => {
    b.classList.toggle('active', b.dataset.layer === layerKey);
  });
}

function initMap() {
  map = L.map('map', { zoomControl: true }).setView([8.5, 6.2], 6);

  const googleStreetsLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
    subdomains: ['0', '1', '2', '3'],
    maxZoom: 20,
    attribution: '&copy; Google Maps'
  });

  const googleHybridLayer = L.tileLayer('https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
    subdomains: ['0', '1', '2', '3'],
    maxZoom: 20,
    attribution: '&copy; Google Maps Satellite'
  });

  const osmLayer = L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; OpenStreetMap contributors'
  });

  const topoLayer = L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', {
    maxZoom: 17,
    attribution: '&copy; OpenStreetMap, SRTM | OpenTopoMap'
  });

  baseLayersMap = {
    'google-street': googleStreetsLayer,
    'google-hybrid': googleHybridLayer,
    osm: osmLayer,
    topo: topoLayer,
  };

  googleStreetsLayer.addTo(map);
  L.control
    .layers({
      'Google Maps Streets': googleStreetsLayer,
      'Google Maps Satellite (Hybrid)': googleHybridLayer,
      'Street Map (OSM)': osmLayer,
      'Terrain Contours (Topo)': topoLayer
    })
    .addTo(map);

  map.on('baselayerchange', (ev) => {
    const key = Object.keys(baseLayersMap).find((k) => baseLayersMap[k] === ev.layer);
    if (key) {
      state.mapBaseLayer = key;
      document.querySelectorAll('.map-base-btn').forEach((b) => {
        b.classList.toggle('active', b.dataset.layer === key);
      });
    }
  });

  routeLayerGroup = L.layerGroup().addTo(map);
  zonesLayerGroup = L.layerGroup().addTo(map);
  markersLayerGroup = L.layerGroup().addTo(map);

  hoverCursorMarker = L.circleMarker([0, 0], {
    radius: 7,
    color: '#0F172A',
    weight: 2.5,
    fillColor: '#F59E0B',
    fillOpacity: 1
  });

  map.on('click', async (ev) => {
    if (!state.pinMode) return;
    const { lat, lng } = ev.latlng;
    setStatus('Tagging clicked Google Map coordinates…');
    try {
      const res = await fetch(`/api/reverse-geocode?lat=${lat}&lon=${lng}`);
      const loc = await res.json();
      const stamped = { name: loc.name, short: loc.short || loc.name, lat, lon: lng };

      let targetIdx;
      if (state.pinTargetMode === '0') {
        if (!state.stops.length) state.stops.push({});
        targetIdx = 0;
        state.stops[0] = stamped;
      } else if (state.pinTargetMode === 'last') {
        while (state.stops.length < 2) state.stops.push({});
        targetIdx = state.stops.length - 1;
        state.stops[targetIdx] = stamped;
      } else {
        targetIdx = state.stops.findIndex((s) => !Number.isFinite(s.lat) || !Number.isFinite(s.lon));
        if (targetIdx !== -1) {
          state.stops[targetIdx] = stamped;
        } else if (state.stops.length < 12) {
          state.stops.push(stamped);
          targetIdx = state.stops.length - 1;
        } else {
          targetIdx = state.stops.length - 1;
          state.stops[targetIdx] = stamped;
        }
      }

      const stopName = targetIdx === 0 ? 'Origin A' : targetIdx === state.stops.length - 1 ? 'Destination B' : `Stop ${targetIdx}`;
      renderStops();
      syncStopPinsToMap(targetIdx, Math.max(map.getZoom(), 16));
      togglePinMode(false);
      setStatus(`Tagged ${stopName} on map: ${stamped.short} (${lat.toFixed(5)}, ${lng.toFixed(5)})`);
      if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
        calculateRoute();
      }
    } catch {
      setStatus('Could not resolve tagged map point.', true);
    }
  });
}

function syncStopPinsToMap(focusStopIdx = -1, zoomLevel = 15) {
  if (!markersLayerGroup) return;
  markersLayerGroup.clearLayers();
  const totalStops = state.stops.length;
  let focusedMarker = null;
  const validCoords = [];

  state.stops.forEach((stop, idx) => {
    if (!Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) return;
    validCoords.push([stop.lat, stop.lon]);
    const label = stopLabelAt(idx, totalStops);
    const bg = idx === 0 ? '#059669' : idx === totalStops - 1 ? '#DC2626' : '#334155';

    const marker = L.marker([stop.lat, stop.lon], {
      draggable: true,
      icon: L.divIcon({
        className: '',
        html: `<div class="custom-stop-pin" style="background:${bg}">${label}</div>`,
        iconSize: [28, 28],
        iconAnchor: [14, 14]
      })
    });
    marker.bindPopup(
      `<div style="font-family:Plus Jakarta Sans,sans-serif;font-size:12px;">
        <strong>Stop ${label}:</strong> ${escapeHtml(stop.name)}<br/>
        <span class="mono" style="color:#475569;font-size:11px;">${stop.lat.toFixed(5)}, ${stop.lon.toFixed(5)}</span><br/>
        <em>Drag pin to fine-tune exact gate/building</em>
      </div>`
    );
    marker.on('dragend', async (ev) => {
      const pos = ev.target.getLatLng();
      state.stops[idx].lat = pos.lat;
      state.stops[idx].lon = pos.lng;
      try {
        const r = await fetch(`/api/reverse-geocode?lat=${pos.lat}&lon=${pos.lng}`);
        const loc = await r.json();
        state.stops[idx].name = loc.name;
        state.stops[idx].short = loc.short;
        renderStops();
        setStatus(`Pinpoint updated: ${loc.name}`);
      } catch {
        // Keep moved coords
      }
      if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
        calculateRoute({ preserveZoom: true });
      }
    });
    marker.addTo(markersLayerGroup);
    if (idx === focusStopIdx) focusedMarker = marker;
  });

  if (focusStopIdx >= 0 && focusedMarker) {
    const s = state.stops[focusStopIdx];
    map.flyTo([s.lat, s.lon], zoomLevel, { duration: 0.65 });
    setTimeout(() => focusedMarker.openPopup(), 250);
  } else if (focusStopIdx === -2 && validCoords.length >= 2) {
    map.fitBounds(L.latLngBounds(validCoords), { padding: [40, 40] });
  }
}

function togglePinMode(forceVal) {
  state.pinMode = typeof forceVal === 'boolean' ? forceVal : !state.pinMode;
  pinModeBtn.classList.toggle('active', state.pinMode);
  pinModeHint.classList.toggle('hidden', !state.pinMode);
  document.getElementById('map').classList.toggle('pin-cursor', state.pinMode);
}

// =========================================================================
// Stops Builder & Autocomplete
// =========================================================================
function stopLabelAt(idx, total) {
  if (idx === 0) return 'A';
  if (idx === total - 1) return 'B';
  return String(idx);
}

function renderStops() {
  stopsListEl.innerHTML = '';
  const total = state.stops.length;

  state.stops.forEach((stop, idx) => {
    const row = document.createElement('div');
    row.className = 'stop-row';

    const badge = document.createElement('div');
    badge.className = 'stop-badge';
    if (idx === 0) badge.classList.add('origin');
    else if (idx === total - 1) badge.classList.add('destination');
    badge.textContent = stopLabelAt(idx, total);

    const wrap = document.createElement('div');
    wrap.className = 'stop-input-wrap';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'stop-input';
    input.placeholder =
      idx === 0
        ? 'Origin: street, town, Maps link, or lat, lon…'
        : idx === total - 1
          ? 'Delivery address: street, estate, town, or GPS…'
          : 'Stop: street, town, landmark, or GPS…';
    input.value = stop.name || '';
    input.title = stop.name || '';
    input.setAttribute('aria-label', `Stop ${stopLabelAt(idx, total)}`);

    const clearBtn = document.createElement('button');
    clearBtn.type = 'button';
    clearBtn.className = 'stop-clear-btn';
    clearBtn.title = 'Clear stop';
    clearBtn.textContent = '✕';
    clearBtn.addEventListener('mousedown', (e) => e.preventDefault());
    clearBtn.addEventListener('click', () => {
      state.stops[idx] = { name: '', short: '', lat: null, lon: null };
      input.value = '';
      input.title = '';
      document.querySelectorAll('.autocomplete-menu').forEach((m) => m.classList.add('hidden'));
      syncStopPinsToMap(-1);
      input.focus();
    });

    const menu = document.createElement('div');
    menu.className = 'autocomplete-menu hidden';

    let searchTimer = null;
    let currentItems = [];
    let latestQueryToken = 0;
    let justPicked = false;
    let activeAbortController = null;

    const pinStatus = document.createElement('div');
    pinStatus.className = 'stop-pin-status';
    const syncPinStatus = () => {
      const s = state.stops[idx];
      if (!s) return;
      if (Number.isFinite(s.lat) && Number.isFinite(s.lon)) {
        pinStatus.className = 'stop-pin-status is-pinned';
        pinStatus.textContent = `✓ Pinned (${s.lat.toFixed(4)}, ${s.lon.toFixed(4)}) · map synced`;
      } else if (input.value.trim().length > 0) {
        pinStatus.className = 'stop-pin-status is-pending';
        pinStatus.textContent = 'Select a dropdown street/landmark, paste Google Maps pin, or click Pin on Map';
      } else {
        pinStatus.className = 'stop-pin-status is-empty';
        pinStatus.textContent = 'Type street/market, paste Google Maps link/coords, or click ⌖ Pin on Map';
      }
    };
    syncPinStatus();
    queueMicrotask(() => {
      const stopRow = input.closest('.stop-row') || input.parentElement?.parentElement;
      if (stopRow && !stopRow.nextElementSibling?.classList?.contains('stop-pin-status')) {
        stopRow.insertAdjacentElement('afterend', pinStatus);
      }
    });

    const pickSuggestion = (picked) => {
      if (!picked || justPicked) return;
      justPicked = true;
      setTimeout(() => {
        justPicked = false;
      }, 80);

      state.stops[idx] = {
        name: picked.name,
        short: picked.short || picked.name,
        lat: Number(picked.lat),
        lon: Number(picked.lon)
      };
      input.value = picked.name;
      input.title = picked.name;
      menu.classList.add('hidden');
      corridorSelectEl.value = '';
      // Immediately sync & zoom map to pinpoint exact delivery location
      syncStopPinsToMap(idx, picked.source === 'Exact Addr' || picked.source === 'Street' || picked.source === 'Site / POI' ? 16 : 13);
      setStatus(`Pinpointed Stop ${stopLabelAt(idx, total)}: ${picked.name} (drag marker on map to fine-tune)`);
    };

    const loadSuggestions = async (query) => {
      const country = nigeriaOnlyEl.checked ? 'ng' : 'all';
      const token = ++latestQueryToken;
      if (activeAbortController) {
        activeAbortController.abort();
      }
      activeAbortController = new AbortController();
      menu.innerHTML = '<div class="autocomplete-status">Searching Nigerian streets &amp; landmarks…</div>';
      menu.classList.remove('hidden');
      try {
        const res = await fetch(`/api/geocode?q=${encodeURIComponent(query)}&country=${country}`, {
          signal: activeAbortController.signal,
        });
        const data = await res.json();
        if (token !== latestQueryToken || document.activeElement !== input) return;

        const items = data.results || [];
        currentItems = items;
        if (items.length > 0 && state.stops[idx]) {
          state.stops[idx]._cachedQuery = query;
          state.stops[idx]._cachedTop = items[0];
        }
        if (!items.length) {
          menu.innerHTML = `<div class="autocomplete-header">No matches found — try adding state name or click ⌖ Pin on Map</div>`;
          menu.classList.remove('hidden');
          return;
        }
        const headerHtml = data.isSampleList
          ? `<div class="autocomplete-header">Type any address or place in Nigeria (or try a sample)</div>`
          : '';
        menu.innerHTML =
          headerHtml +
          items
            .map(
              (item, i) => `
          <button type="button" class="autocomplete-item" data-idx="${i}">
            <span class="autocomplete-title">
              <span>${escapeHtml(item.short || item.name)}</span>
              <span class="autocomplete-badge">${escapeHtml(item.source || 'Nigeria')}</span>
            </span>
            <span class="autocomplete-sub">${escapeHtml(item.subtitle || item.name)}</span>
          </button>`
            )
            .join('');
        menu.classList.remove('hidden');

        menu.querySelectorAll('.autocomplete-item').forEach((btn) => {
          const handlePick = (e) => {
            e.preventDefault();
            pickSuggestion(items[Number(btn.dataset.idx)]);
            syncPinStatus();
          };
          btn.addEventListener('pointerdown', handlePick);
          btn.addEventListener('click', handlePick);
        });
      } catch (err) {
        if (err?.name === 'AbortError') return;
        menu.innerHTML = `<div class="autocomplete-header">Address search temporarily busy — paste Google Maps link/coords or click ⌖ Pin on Map</div>`;
        menu.classList.remove('hidden');
      }
    };

    input.addEventListener('focus', () => {
      document.querySelectorAll('.autocomplete-menu').forEach((m) => {
        if (m !== menu) m.classList.add('hidden');
      });
      syncPinStatus();
      const q = input.value.trim();
      if (q.length >= 2 && !Number.isFinite(state.stops[idx]?.lat)) {
        loadSuggestions(q);
      }
    });

    const handleTextEdit = () => {
      if (state.stops[idx].name !== input.value) {
        state.stops[idx].name = input.value;
        state.stops[idx].lat = null;
        state.stops[idx].lon = null;
      }
      input.title = input.value;
    };

    input.addEventListener('input', () => {
      handleTextEdit();
      syncPinStatus();
      clearTimeout(searchTimer);
      const q = input.value.trim();
      if (q.length < 2) {
        if (activeAbortController) activeAbortController.abort();
        menu.classList.add('hidden');
        return;
      }
      const isDirectPinOrLink = /^-?\d{1,2}\.\d+\s*[,;\s]\s*-?\d{1,3}\.\d+$|google\.|goo\.gl|^geo:/i.test(q);
      searchTimer = setTimeout(() => loadSuggestions(q), isDirectPinOrLink ? 50 : 250);
    });

    input.addEventListener('change', handleTextEdit);

    input.addEventListener('keydown', async (e) => {
      if (e.key === 'Escape') {
        menu.classList.add('hidden');
        return;
      }
      if (e.key === 'ArrowDown' && menu.classList.contains('hidden')) {
        loadSuggestions(input.value.trim());
        return;
      }
      if (e.key !== 'Enter') return;
      e.preventDefault();
      handleTextEdit();
      if (currentItems.length && !state.stops[idx].lat) {
        pickSuggestion(currentItems[0]);
      } else if (input.value.trim().length >= 2 && !state.stops[idx].lat) {
        const ok = await resolveSingleStopText(idx);
        if (ok) {
          renderStops();
          syncStopPinsToMap(idx, 15);
        }
      }
      menu.classList.add('hidden');
      if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
        calculateRoute();
      }
    });

    input.addEventListener('blur', () => {
      syncPinStatus();
      setTimeout(() => {
        if (document.activeElement !== input) {
          menu.classList.add('hidden');
        }
      }, 220);
    });

    wrap.appendChild(input);
    wrap.appendChild(clearBtn);
    wrap.appendChild(menu);

    const actions = document.createElement('div');
    actions.className = 'stop-row-actions';

    const locateBtn = document.createElement('button');
    locateBtn.type = 'button';
    locateBtn.className = 'stop-mini-btn';
    locateBtn.textContent = '⌖';
    locateBtn.title = 'Zoom map to pinpoint this stop';
    locateBtn.addEventListener('click', async () => {
      if (!Number.isFinite(state.stops[idx]?.lat) && input.value.trim().length >= 2) {
        await resolveSingleStopText(idx);
        renderStops();
      }
      if (Number.isFinite(state.stops[idx]?.lat)) {
        syncStopPinsToMap(idx, 16);
      }
    });

    const upBtn = document.createElement('button');
    upBtn.type = 'button';
    upBtn.className = 'stop-mini-btn';
    upBtn.textContent = '↑';
    upBtn.title = 'Move stop up';
    upBtn.disabled = idx === 0;
    upBtn.addEventListener('click', () => {
      if (idx === 0) return;
      [state.stops[idx - 1], state.stops[idx]] = [state.stops[idx], state.stops[idx - 1]];
      renderStops();
      syncStopPinsToMap(-1);
    });

    const delBtn = document.createElement('button');
    delBtn.type = 'button';
    delBtn.className = 'stop-mini-btn';
    delBtn.textContent = '−';
    delBtn.title = 'Remove stop';
    delBtn.disabled = total <= 2;
    delBtn.addEventListener('click', () => {
      if (state.stops.length <= 2) return;
      state.stops.splice(idx, 1);
      renderStops();
      syncStopPinsToMap(-1);
    });

    actions.appendChild(locateBtn);
    actions.appendChild(upBtn);
    actions.appendChild(delBtn);

    row.appendChild(badge);
    row.appendChild(wrap);
    row.appendChild(actions);
    stopsListEl.appendChild(row);
  });
}

// =========================================================================
// Truck & Calibration Controls
// =========================================================================
function applyTruckPreset(presetId) {
  const preset = state.bootstrap?.truckPresets.find((p) => p.id === presetId);
  if (!preset) return;
  state.activeTruckPresetId = preset.id;
  truckPresetTag.textContent = preset.shortName;

  gvwInput.value = preset.grossWeightTons;
  cargoInput.value = preset.cargoLoadTons;
  hpInput.value = preset.engineHp;
  speedInput.value = preset.topSpeedKmh;
  heightInput.value = preset.heightM;
  lengthInput.value = preset.lengthM;
  if (fleetFuelRateInput) {
    fleetFuelRateInput.value = ((preset.baseFuelLPer100Km || 50) / 100).toFixed(2);
  }
  hazmatCheck.checked = Boolean(preset.hazmat);
  const hillOpts = Array.from(useHillsSelect.options).map((o) => Number(o.value));
  const closestHill = hillOpts.reduce((best, cur) =>
    Math.abs(cur - preset.useHills) < Math.abs(best - preset.useHills) ? cur : best
  );
  useHillsSelect.value = String(closestHill);

  syncDispatchUi();

  truckPresetsEl.querySelectorAll('.preset-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.id === presetId);
  });
}

function applyCalibrationPreset(presetId) {
  const preset = state.bootstrap?.calibrationPresets.find((p) => p.id === presetId);
  if (!preset) return;
  state.activeCalPresetId = preset.id;
  calPresetTag.textContent = preset.name.split(' ')[0];

  calClimbSlider.value = preset.climbWeight;
  calDescentSlider.value = preset.descentWeight;
  calSlowdownSlider.value = preset.slowdownWeight;
  syncCalibrationLabels();

  calPresetsEl.querySelectorAll('.preset-pill').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.id === presetId);
  });
}

function syncCalibrationLabels() {
  calClimbVal.textContent = Number(calClimbSlider.value).toFixed(2);
  calDescentVal.textContent = Number(calDescentSlider.value).toFixed(2);
  calSlowdownVal.textContent = Number(calSlowdownSlider.value).toFixed(2);
}

function getTruckPayload() {
  const preset = state.bootstrap?.truckPresets.find((p) => p.id === state.activeTruckPresetId);
  const rawGvw = Number(gvwInput.value) || 44.5;
  const rawCargo = cargoInput.value !== '' && Number.isFinite(Number(cargoInput.value)) ? Number(cargoInput.value) : 30;
  const { rateLPerKm } = getFuelPricing();
  const baseFuel = rateLPerKm * 100;
  const tare = Math.max(4, rawGvw - rawCargo);
  const isEmptyTruck = state.dispatchMode === 'empty-truck';
  const fuelScale = isEmptyTruck && rawGvw > 0 ? Math.max(0.62, Math.min(1.0, 0.55 + 0.45 * (tare / rawGvw))) : 1;

  return {
    grossWeightTons: isEmptyTruck ? Number(tare.toFixed(1)) : rawGvw,
    cargoLoadTons: isEmptyTruck ? 0 : rawCargo,
    engineHp: Number(hpInput.value) || 340,
    topSpeedKmh: Number(speedInput.value) || 50,
    heightM: Number(heightInput.value) || 4.0,
    widthM: preset?.widthM || 2.55,
    lengthM: Number(lengthInput.value) || 16.5,
    axleLoadTons: preset?.axleLoadTons || 11.5,
    baseFuelLPer100Km: Number((baseFuel * fuelScale).toFixed(1)),
    useHills: Number(useHillsSelect.value) || 0.15,
    hazmat: hazmatCheck.checked,
    avoidTolls: avoidTollsCheck.checked
  };
}

function getCalibrationPayload() {
  return {
    climbWeight: Number(calClimbSlider.value),
    descentWeight: Number(calDescentSlider.value),
    slowdownWeight: Number(calSlowdownSlider.value)
  };
}

let activeRouteAbortController = null;

function schedulePhysicsRecalc() {
  if (!state.lastResult) return;
  clearTimeout(recalcDebounceTimer);
  recalcDebounceTimer = setTimeout(() => {
    calculateRoute({ preserveZoom: true });
  }, 480);
}

async function resolveSingleStopText(idx) {
  const s = state.stops[idx];
  const text = (s?.name || '').trim();
  if (!text || text.length < 2) return false;

  if (
    s._cachedTop &&
    s._cachedQuery &&
    s._cachedQuery.toLowerCase() === text.toLowerCase() &&
    Number.isFinite(Number(s._cachedTop.lat)) &&
    Number.isFinite(Number(s._cachedTop.lon))
  ) {
    state.stops[idx] = {
      name: s._cachedTop.name,
      short: s._cachedTop.short || s._cachedTop.name,
      lat: Number(s._cachedTop.lat),
      lon: Number(s._cachedTop.lon)
    };
    return true;
  }

  const country = nigeriaOnlyEl.checked ? 'ng' : 'all';
  try {
    const res = await fetch(`/api/geocode?q=${encodeURIComponent(text)}&country=${country}`);
    const data = await res.json();
    const top = data.results?.[0];
    if (top && Number.isFinite(Number(top.lat)) && Number.isFinite(Number(top.lon))) {
      state.stops[idx] = {
        name: top.name,
        short: top.short || top.name,
        lat: Number(top.lat),
        lon: Number(top.lon)
      };
      return true;
    }
  } catch {
    // Let validation below report unresolved stop
  }
  return false;
}

// =========================================================================
// Calculation & Rendering
// =========================================================================
async function calculateRoute({ preserveZoom = false } = {}) {
  // Sync live DOM input values in case text was edited/filled without an input event
  const domInputs = document.querySelectorAll('#stops-list .stop-input');
  domInputs.forEach((inp, idx) => {
    if (state.stops[idx] && inp.value !== state.stops[idx].name) {
      state.stops[idx].name = inp.value;
      state.stops[idx].lat = null;
      state.stops[idx].lon = null;
    }
  });

  // Auto-resolve any stop that has typed text without a picked coordinate yet
  let resolvedAny = false;
  for (let i = 0; i < state.stops.length; i++) {
    const s = state.stops[i];
    if ((!Number.isFinite(s.lat) || !Number.isFinite(s.lon)) && (s.name || '').trim().length >= 2) {
      setStatus(`Finding location "${s.name.trim()}"…`);
      const ok = await resolveSingleStopText(i);
      if (ok) resolvedAny = true;
    }
  }
  if (resolvedAny) {
    renderStops();
    corridorSelectEl.value = '';
  }

  const validStops = state.stops.filter((s) => Number.isFinite(s.lat) && Number.isFinite(s.lon));
  if (validStops.length < 2) {
    const unresolved = state.stops
      .map((s, idx) => (!Number.isFinite(s.lat) ? s.name?.trim() || `Stop ${stopLabelAt(idx, state.stops.length)}` : null))
      .filter(Boolean);
    setStatus(
      `Could not resolve ${unresolved.join(', ')} — enter a town/address, GPS coordinates, or pin on the map.`,
      true
    );
    return;
  }

  if (activeRouteAbortController) {
    activeRouteAbortController.abort();
  }
  const controller = new AbortController();
  activeRouteAbortController = controller;

  setCalculating(true);
  setStatus('Fetching truck-legal path, terrain elevation & road attributes…');

  const reqDispatchMode = state.dispatchMode;
  try {
    const res = await fetch('/api/route/calculate', {
      method: 'POST',
      signal: controller.signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        stops: validStops,
        truck: getTruckPayload(),
        calibration: getCalibrationPayload(),
        provider: state.provider,
        tripMode: state.tripMode,
        returnGrossWeightTons: state.tripMode === 'round-trip' ? getReturnGrossWeightTons() : undefined
      })
    });

    const rawText = await res.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      throw new Error(`Unexpected server response (HTTP ${res.status}): ${rawText.slice(0, 120)}`);
    }

    if (!res.ok) {
      throw new Error(data.error || 'Route calculation failed.');
    }

    data.dispatchMode = reqDispatchMode;
    state.lastResult = data;
    renderResults(data, { preserveZoom });

    const cacheNote = data.provider.fromCache ? ' (instant physics update)' : '';
    const fallbackNote = data.provider.fallbackReason ? ' · fallback active' : '';
    const loadNote = reqDispatchMode === 'empty-truck' ? ' · Empty Truck' : ' · Drinks + Empties';
    const dirNote = data.tripMode === 'round-trip' ? ' · To & Fro' : ' · One-Way';
    setStatus(
      `Ready via ${data.provider.label} · ${data.provider.elevationSource}${loadNote}${dirNote}${cacheNote}${fallbackNote}`
    );
  } catch (err) {
    if (err.name === 'AbortError') return;
    setStatus(err.message || 'Calculation error', true);
  } finally {
    if (activeRouteAbortController === controller) {
      setCalculating(false);
    }
  }
}

function computeFuelMetrics(data) {
  const s = data.summary;
  const { pricePerLiterNgn, rateLPerKm } = getFuelPricing();
  const isEmpty = data.dispatchMode === 'empty-truck';
  const formulaTotalL = Number((s.adjustedKm * rateLPerKm).toFixed(1));
  const formulaOutL = Number(((data.outboundSummary?.adjustedKm ?? s.adjustedKm) * rateLPerKm).toFixed(1));
  const formulaRetL = Number(((data.returnSummary?.adjustedKm ?? 0) * rateLPerKm).toFixed(1));
  const physicsTotalL = s.estimatedFuelLiters;
  const physicsOutL = data.outboundSummary?.estimatedFuelLiters ?? s.estimatedFuelLiters;
  const physicsRetL = data.returnSummary?.estimatedFuelLiters ?? 0;

  const issuedTotalL = isEmpty ? physicsTotalL : formulaTotalL;
  const issuedCostNgn = issuedTotalL * pricePerLiterNgn;

  return {
    pricePerLiterNgn,
    rateLPerKm,
    isEmpty,
    formulaTotalL,
    formulaTotalNgn: formulaTotalL * pricePerLiterNgn,
    formulaOutL,
    formulaOutNgn: formulaOutL * pricePerLiterNgn,
    formulaRetL,
    formulaRetNgn: formulaRetL * pricePerLiterNgn,
    physicsTotalL,
    physicsTotalNgn: physicsTotalL * pricePerLiterNgn,
    physicsOutL,
    physicsOutNgn: physicsOutL * pricePerLiterNgn,
    physicsRetL,
    physicsRetNgn: physicsRetL * pricePerLiterNgn,
    issuedTotalL,
    issuedCostNgn
  };
}

function renderResults(data, { preserveZoom = false } = {}) {
  const s = data.summary;
  const isRT = data.tripMode === 'round-trip';
  const fm = computeFuelMetrics(data);

  kpiDirPill.textContent = isRT ? 'TO & FRO' : 'ONE-WAY (TO)';
  kpiDirPill.classList.toggle('round-trip', isRT);
  mapDirFilterGroup.classList.toggle('hidden', !isRT);

  kpiFlatKm.textContent = `${s.flat2dKm.toFixed(2)} km`;
  kpiFlatSub.textContent = isRT && data.outboundSummary
    ? `To: ${data.outboundSummary.flat2dKm.toFixed(1)} · Fro: ${data.returnSummary.flat2dKm.toFixed(1)} km`
    : `Standard map ETA: ${formatDuration(s.mapDurationSec)}`;

  kpi3dKm.textContent = `${s.true3dKm.toFixed(2)} km`;
  kpi3dSub.textContent = `+${s.terrainDeltaMeters}m 3D slope · ↑ ${s.totalAscentM.toLocaleString()}m / ↓ ${s.totalDescentM.toLocaleString()}m`;

  kpiAdjKm.textContent = `${s.adjustedKm.toFixed(2)} km`;
  kpiAdjSub.textContent = isRT && data.outboundSummary
    ? `To: ${data.outboundSummary.adjustedKm.toFixed(1)} · Fro: ${data.returnSummary.adjustedKm.toFixed(1)} km (+${s.adjustedUpliftPct.toFixed(1)}%)`
    : `+${s.adjustedUpliftKm.toFixed(2)} km (${s.adjustedUpliftPct >= 0 ? '+' : ''}${s.adjustedUpliftPct.toFixed(1)}% vs flat)`;

  kpiFuelLabel.textContent = isRT ? 'Depot Diesel' : 'Trip Diesel';
  kpiFuelPill.textContent = fm.isEmpty
    ? `EMPTY · ₦${fm.pricePerLiterNgn}/L`
    : `₦${fm.pricePerLiterNgn}/L`;

  kpiEta.innerHTML = `${fm.issuedTotalL.toFixed(1)} L <span class="kpi-ngn-subval">· ${formatNgn(fm.issuedCostNgn)}</span>`;

  if (fm.isEmpty) {
    kpiEtaSub.textContent = `Full ${fm.rateLPerKm.toFixed(2)} rate: ${fm.formulaTotalL.toFixed(1)} L (${formatNgn(fm.formulaTotalNgn)}) · ETA ${formatDuration(s.truckDurationSec)}`;
  } else {
    kpiEtaSub.textContent = `Terrain est: ${fm.physicsTotalL.toFixed(0)} L (${formatNgn(fm.physicsTotalNgn)}) · ETA ${formatDuration(s.truckDurationSec)}`;
  }

  exportCsvBtn.disabled = false;
  printReportBtn.disabled = false;

  renderRoadIntelBanner(data);
  renderMapPolylines(data, { preserveZoom });
  chart.setData(data.segments, data.turnaroundKm || 0);
  renderWaterfallAndFacts(data);
  renderLegsTable(data.legs, isRT);
  renderSlowdownZonesTable(data.slowdownZones, isRT);
  renderDistribution(data.segments);
  updateLegend();
}

function renderRoadIntelBanner(data) {
  if (!roadIntelBannerEl) return;
  const refs = data?.appliedRefinements || [];
  if (!refs.length) {
    roadIntelBannerEl.classList.add('hidden');
    roadIntelBannerEl.innerHTML = '';
    return;
  }
  const pillsHtml = refs
    .map((r) => {
      const waitTxt = r.extraWaitMin > 0 ? `, +${Math.round(r.extraWaitMin)}m wait` : '';
      const penTxt = r.slowdownPenaltyKm > 0 ? ` (+${r.slowdownPenaltyKm.toFixed(2)} adj km)` : '';
      return `
        <span class="road-intel-chip status-${escapeHtml(r.roadStatus)}">
          <strong>${escapeHtml(r.name)}</strong>: ${escapeHtml(r.roadShortLabel || r.roadLabel)} · ${r.refinedSpeedKmh} km/h · Verified ${r.reportCount}x${waitTxt}${penTxt}
          <button type="button" class="road-intel-refine-link" data-refine-id="${escapeHtml(r.id)}">↻ Refine</button>
        </span>`;
    })
    .join('');

  roadIntelBannerEl.innerHTML = `
    <div class="road-intel-inner">
      <span class="road-intel-title">Saved Road Intelligence Applied (${refs.length}):</span>
      <div class="road-intel-chips">${pillsHtml}</div>
    </div>`;
  roadIntelBannerEl.classList.remove('hidden');

  roadIntelBannerEl.querySelectorAll('[data-refine-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = state.savedLocations.find((l) => l.id === btn.dataset.refineId);
      if (target) openSaveLocationPanel(target);
    });
  });
}

function getSpeedThresholds() {
  const maxSpd = Math.max(30, Number(state.lastResult?.truck?.topSpeedKmh || speedInput?.value || 50));
  const cruiseMin = Math.round(maxSpd * 0.84);
  const slowMin = Math.round(maxSpd * 0.56);
  return { maxSpd, cruiseMin, slowMin };
}

function segmentColor(seg, mode) {
  if (mode === 'speed') {
    const { cruiseMin, slowMin } = getSpeedThresholds();
    if (seg.truckSpeedKmh < slowMin) return '#DC2626';
    if (seg.truckSpeedKmh < cruiseMin) return '#D97706';
    return '#059669';
  }
  // Grade / Hills mode
  if (seg.gradePct >= 5.0) return '#DC2626';
  if (seg.gradePct >= 2.0) return '#D97706';
  if (seg.gradePct <= -3.2) return '#2563EB';
  return '#059669';
}

function updateLegend() {
  if (state.mapColorMode === 'speed') {
    const { cruiseMin, slowMin } = getSpeedThresholds();
    mapLegendEl.innerHTML = `
      <span class="legend-item"><i style="background:#059669"></i>Cruise (&ge;${cruiseMin} km/h)</span>
      <span class="legend-item"><i style="background:#D97706"></i>Slowed (${slowMin}–${cruiseMin - 1} km/h)</span>
      <span class="legend-item"><i style="background:#DC2626"></i>Heavy Crawl (&lt;${slowMin} km/h)</span>
    `;
  } else {
    mapLegendEl.innerHTML = `
      <span class="legend-item"><i style="background:#059669"></i>Flat (&lt;2%)</span>
      <span class="legend-item"><i style="background:#D97706"></i>Climb (2–5%)</span>
      <span class="legend-item"><i style="background:#DC2626"></i>Steep Climb (&gt;5%)</span>
      <span class="legend-item"><i style="background:#2563EB"></i>Steep Descent (&lt;-3.2%)</span>
    `;
  }
}

function renderMapPolylines(data, { preserveZoom = false } = {}) {
  routeLayerGroup.clearLayers();
  zonesLayerGroup.clearLayers();
  if (map.hasLayer(hoverCursorMarker)) map.removeLayer(hoverCursorMarker);

  const isRT = data.tripMode === 'round-trip';
  const activeSegs = isRT
    ? data.segments.filter((s) => (s.direction || 'outbound') === state.mapDirectionFilter)
    : data.segments;

  // Batch contiguous segments sharing the same color into single polylines for crisp high performance
  let batchCoords = [];
  let batchColor = null;
  let batchRepSeg = null;

  const flushBatch = () => {
    if (batchCoords.length < 2 || !batchColor) return;
    const poly = L.polyline(batchCoords, {
      color: batchColor,
      weight: batchColor === '#DC2626' ? 5.5 : 4.5,
      opacity: 0.92,
      lineJoin: 'round'
    });
    const rep = batchRepSeg;
    poly.on('click', (ev) => {
      const dirLbl = rep.direction === 'return' ? '[Fro · Return] ' : isRT ? '[To · Outbound] ' : '';
      L.popup()
        .setLatLng(ev.latlng)
        .setContent(
          `<div style="font-family:Plus Jakarta Sans,sans-serif;font-size:12px;">
            <strong>${dirLbl}KM ${rep.startKm.toFixed(1)}</strong> · ${escapeHtml(rep.roadName)}<br/>
            Elevation: <strong>${Math.round(rep.elevM)} m</strong> | Grade: <strong>${rep.gradePct > 0 ? '+' : ''}${rep.gradePct.toFixed(1)}%</strong><br/>
            Truck Speed: <strong>${Math.round(rep.truckSpeedKmh)} km/h</strong><br/>
            Surface: ${escapeHtml(rep.surfaceLabel)}
          </div>`
        )
        .openOn(map);
    });
    poly.addTo(routeLayerGroup);
  };

  for (const seg of activeSegs) {
    const col = segmentColor(seg, state.mapColorMode);
    if (col !== batchColor) {
      flushBatch();
      batchColor = col;
      batchCoords = [
        [seg.startLat, seg.startLon],
        [seg.endLat, seg.endLon]
      ];
      batchRepSeg = seg;
    } else {
      batchCoords.push([seg.endLat, seg.endLon]);
    }
  }
  flushBatch();

  // Sync draggable stop markers
  syncStopPinsToMap(-1);

  // Draw saved road status corridor overlays on the map
  const appliedIds = new Set((data.appliedRefinements || []).map((r) => r.id));
  for (const loc of state.savedLocations || []) {
    const isApplied = appliedIds.has(loc.id);
    if (!isApplied && loc.roadStatus === 'smooth') continue;
    const color =
      loc.roadStatus === 'severe'
        ? '#B91C1C'
        : loc.roadStatus === 'rough'
          ? '#D97706'
          : loc.roadStatus === 'moderate'
            ? '#7C3AED'
            : '#059669';
    const circle = L.circle([loc.lat, loc.lon], {
      radius: (Number(loc.impactRadiusKm) || 2.0) * 1000,
      color,
      weight: isApplied ? 2 : 1.2,
      dashArray: '6 5',
      fillColor: color,
      fillOpacity: isApplied ? 0.1 : 0.04,
    });
    circle.bindPopup(
      `<div style="font-family:Plus Jakarta Sans,sans-serif;font-size:12px;">
        <strong>★ Saved: ${escapeHtml(loc.name)}</strong><br/>
        Road Status: <strong>${escapeHtml(loc.roadLabel)}</strong> (${loc.refinedSpeedKmh} km/h cap)<br/>
        Verified ${loc.reportCount} trip(s) · ${loc.impactRadiusKm} km corridor
      </div>`
    );
    circle.addTo(zonesLayerGroup);
  }

  // Top 12 highest-impact slowdown pins for the visible direction
  const activeZones = isRT
    ? data.slowdownZones.filter((z) => (z.direction || 'outbound') === state.mapDirectionFilter)
    : data.slowdownZones;

  const topZones = [...activeZones]
    .sort((a, b) => b.extraAdjustedKm - a.extraAdjustedKm)
    .slice(0, 12);

  topZones.forEach((z) => {
    const borderCol =
      z.reason === 'steep_climb'
        ? '#DC2626'
        : z.reason === 'field_road_condition'
          ? '#7C3AED'
          : z.reason === 'steep_descent'
            ? '#2563EB'
            : '#D97706';
    const symbol = z.reason === 'steep_climb' ? '▲' : z.reason === 'steep_descent' ? '▼' : z.reason === 'field_road_condition' ? '★' : '!';
    const m = L.marker([z.lat, z.lon], {
      icon: L.divIcon({
        className: '',
        html: `<div class="zone-alert-pin" style="border-color:${borderCol};color:${borderCol}">${symbol}</div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10]
      })
    });
    m.bindPopup(
      `<div style="font-family:Plus Jakarta Sans,sans-serif;font-size:12px;">
        <strong>${escapeHtml(z.label)}</strong><br/>
        KM ${z.startKm} – ${z.endKm} (${z.lengthKm} km) · ${escapeHtml(z.roadName)}<br/>
        Min Speed: <strong>${z.minSpeedKmh} km/h</strong> · Extra Effort: <strong>+${z.extraAdjustedKm.toFixed(2)} km</strong>
      </div>`
    );
    m.addTo(zonesLayerGroup);
  });

  if (!preserveZoom && activeSegs.length >= 2) {
    const bounds = L.latLngBounds(activeSegs.map((s) => [s.startLat, s.startLon]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [32, 32] });
    }
  }
}

function renderWaterfallAndFacts(data) {
  const s = data.summary;
  const maxPenalty = Math.max(
    0.05,
    s.terrainDeltaKm,
    s.climbPenaltyKm,
    s.descentPenaltyKm,
    s.slowdownPenaltyKm
  );
  const rows = [
    { label: 'Flat 2D Road Distance', val: s.flat2dKm, pct: (s.flat2dKm / Math.max(1, s.adjustedKm)) * 100, color: '#64748B', display: `${s.flat2dKm.toFixed(2)} km` },
    { label: '+ Physical 3D Slope Delta', val: s.terrainDeltaKm, pct: (s.terrainDeltaKm / maxPenalty) * 100, color: '#059669', display: `+${s.terrainDeltaKm.toFixed(3)} km` },
    { label: '+ Hill Climb Effort', val: s.climbPenaltyKm, pct: (s.climbPenaltyKm / maxPenalty) * 100, color: '#DC2626', display: `+${s.climbPenaltyKm.toFixed(2)} km` },
    { label: '+ Steep Descent Braking', val: s.descentPenaltyKm, pct: (s.descentPenaltyKm / maxPenalty) * 100, color: '#2563EB', display: `+${s.descentPenaltyKm.toFixed(2)} km` },
    { label: '+ Curves, Rough & Urban', val: s.slowdownPenaltyKm, pct: (s.slowdownPenaltyKm / maxPenalty) * 100, color: '#D97706', display: `+${s.slowdownPenaltyKm.toFixed(2)} km` }
  ];

  waterfallRowsEl.innerHTML =
    rows
      .map((r) => {
        const pct = r.val > 0 ? Math.max(3, Math.min(100, r.pct)) : 0;
        return `
        <div class="wf-row">
          <span class="wf-label">${r.label}</span>
          <div class="wf-bar-track">
            <div class="wf-bar-fill" style="width:${pct.toFixed(1)}%;background:${r.color}"></div>
          </div>
          <span class="wf-val mono">${r.display}</span>
        </div>`;
      })
      .join('') +
    `
    <div class="wf-row wf-total">
      <span class="wf-label" style="color:#0F172A;font-weight:800;">Total Adjusted KM</span>
      <div class="wf-bar-track">
        <div class="wf-bar-fill" style="width:100%;background:#0F172A"></div>
      </div>
      <span class="wf-val mono" style="color:#B45309;">${s.adjustedKm.toFixed(2)} km</span>
    </div>`;

  const fm = computeFuelMetrics(data);
  const outCargoText = data.truck.cargoLoadTons > 0 ? `${data.truck.cargoLoadTons}t drinks` : '0t empty';
  const retCargoTons = data.returnTruck?.cargoLoadTons ?? 0;
  const retCargoText = retCargoTons > 0 ? `${retCargoTons}t empties` : '0t empty';

  const outFactFuel = fm.isEmpty ? fm.physicsOutL : fm.formulaOutL;
  const outFactNgn = fm.isEmpty ? fm.physicsOutNgn : fm.formulaOutNgn;
  const retFactFuel = fm.isEmpty ? fm.physicsRetL : fm.formulaRetL;
  const retFactNgn = fm.isEmpty ? fm.physicsRetNgn : fm.formulaRetNgn;

  const rtItems =
    data.tripMode === 'round-trip' && data.outboundSummary
      ? `
    <div class="fact-item">
      <div class="fact-label">Outbound ("To" · ${data.truck.grossWeightTons}t / ${outCargoText})</div>
      <div class="fact-val mono">${data.outboundSummary.adjustedKm.toFixed(2)} adj km · ${outFactFuel.toFixed(1)} L (${formatNgn(outFactNgn)})</div>
    </div>
    <div class="fact-item">
      <div class="fact-label">Return ("Fro" · ${data.returnTruck?.grossWeightTons ?? data.truck.grossWeightTons}t / ${retCargoText})</div>
      <div class="fact-val mono">${data.returnSummary.adjustedKm.toFixed(2)} adj km · ${retFactFuel.toFixed(1)} L (${formatNgn(retFactNgn)})</div>
    </div>`
      : '';

  physicsFactsEl.innerHTML = `
    <div class="fact-item">
      <div class="fact-label">Elevation Range</div>
      <div class="fact-val mono">${s.minElevationM}m – ${s.maxElevationM}m</div>
    </div>
    <div class="fact-item">
      <div class="fact-label">Peak Grades (Up / Down)</div>
      <div class="fact-val mono">+${s.maxUpGradePct}% / ${s.maxDownGradePct}%</div>
    </div>
    <div class="fact-item">
      <div class="fact-label">Formula Voucher (${fm.rateLPerKm.toFixed(2)} L/km)</div>
      <div class="fact-val mono">${fm.formulaTotalL.toFixed(1)} L (${formatNgn(fm.formulaTotalNgn)})</div>
    </div>
    <div class="fact-item">
      <div class="fact-label">Terrain Physics Burn (+${s.extraTerrainFuelLiters.toFixed(1)} L hill)</div>
      <div class="fact-val mono">${fm.physicsTotalL.toFixed(1)} L (${formatNgn(fm.physicsTotalNgn)})</div>
    </div>
    ${rtItems}
  `;
}

function renderLegsTable(legs, isRT = false) {
  const shortPlace = (name) => String(name || '').split(',')[0].trim();
  legsTableBody.innerHTML = legs
    .map((leg) => {
      const dirTag = isRT
        ? `<span class="dir-tag ${leg.direction === 'return' ? 'return' : 'outbound'}">${leg.direction === 'return' ? 'Fro' : 'To'}</span>`
        : '';
      return `
    <tr>
      <td title="${escapeHtml(leg.fromName)} → ${escapeHtml(leg.toName)}">
        ${dirTag}<strong>${escapeHtml(shortPlace(leg.fromName))}</strong> → <strong>${escapeHtml(shortPlace(leg.toName))}</strong>
      </td>
      <td class="num">${leg.flat2dKm.toFixed(2)}</td>
      <td class="num">${leg.true3dKm.toFixed(2)}</td>
      <td class="num">↑${leg.ascentM}m / ↓${leg.descentM}m</td>
      <td class="num">+${(leg.climbPenaltyKm + leg.descentPenaltyKm + leg.slowdownPenaltyKm).toFixed(2)}</td>
      <td class="num"><strong>${leg.adjustedKm.toFixed(2)} km</strong></td>
      <td class="num">${formatDuration(leg.truckTimeSec)}</td>
      <td class="num">${leg.avgTruckSpeedKmh} km/h</td>
    </tr>`;
    })
    .join('');
}

function badgeClassForReason(reason) {
  if (reason === 'steep_climb') return 'badge-climb';
  if (reason === 'steep_descent') return 'badge-descent';
  if (reason === 'sharp_curve') return 'badge-curve';
  if (reason === 'rough_surface' || reason === 'field_road_condition') return 'badge-surface';
  return 'badge-urban';
}

function renderSlowdownZonesTable(zones, isRT = false) {
  zonesTabCount.textContent = String(zones.length);

  let filtered = state.zoneFilter === 'all' ? [...zones] : zones.filter((z) => z.reason === state.zoneFilter);
  if (state.zoneSort === 'impact') {
    filtered.sort((a, b) => b.extraAdjustedKm - a.extraAdjustedKm);
  } else if (state.zoneSort === 'time') {
    filtered.sort((a, b) => b.timeLostMin - a.timeLostMin);
  } else {
    filtered.sort((a, b) => a.startKm - b.startKm);
  }

  if (!filtered.length) {
    zonesTableBody.innerHTML = `<tr><td colspan="7" style="text-align:center;color:#64748B;padding:18px;">No zones match the selected filter.</td></tr>`;
    return;
  }

  zonesTableBody.innerHTML = filtered
    .map((z) => {
      const dirTag = isRT
        ? `<span class="dir-tag ${z.direction === 'return' ? 'return' : 'outbound'}">${z.direction === 'return' ? 'Fro' : 'To'}</span>`
        : '';
      return `
    <tr data-lat="${z.lat}" data-lon="${z.lon}" data-title="${escapeHtml(z.label)}" data-km="${z.startKm}–${z.endKm} km">
      <td class="mono">${dirTag}${z.startKm.toFixed(1)}–${z.endKm.toFixed(1)} km <span style="color:#64748B">(${z.lengthKm} km)</span></td>
      <td>${escapeHtml(z.roadName)}</td>
      <td><span class="badge ${badgeClassForReason(z.reason)}">${escapeHtml(z.shortLabel)}</span></td>
      <td class="num">${z.reason === 'steep_descent' ? z.peakDownGradePct : '+' + z.peakUpGradePct}%</td>
      <td class="num">${z.minSpeedKmh} min / ${z.avgSpeedKmh} avg</td>
      <td class="num"><strong>+${z.extraAdjustedKm.toFixed(2)} km</strong></td>
      <td class="num">+${z.timeLostMin.toFixed(1)} min</td>
    </tr>`;
    })
    .join('');

  zonesTableBody.querySelectorAll('tr[data-lat]').forEach((row) => {
    row.addEventListener('click', () => {
      const lat = Number(row.dataset.lat);
      const lon = Number(row.dataset.lon);
      map.flyTo([lat, lon], 13, { duration: 0.7 });
      L.popup()
        .setLatLng([lat, lon])
        .setContent(`<strong>${row.dataset.title}</strong><br/>KM ${row.dataset.km}`)
        .openOn(map);
    });
  });
}

function renderDistribution(segments) {
  if (!segments.length) {
    distributionBarsEl.innerHTML = '';
    return;
  }

  let totalKm = 0;
  const { cruiseMin, slowMin } = getSpeedThresholds();
  const gradeBuckets = { flat: 0, modClimb: 0, steepClimb: 0, descent: 0 };
  const speedBuckets = { fast: 0, moderate: 0, crawl: 0 };
  const surfBuckets = { smooth: 0, standard: 0, rough: 0 };

  for (const s of segments) {
    totalKm += s.d3dKm;
    if (s.gradePct >= 4.5) gradeBuckets.steepClimb += s.d3dKm;
    else if (s.gradePct >= 1.8) gradeBuckets.modClimb += s.d3dKm;
    else if (s.gradePct <= -3.0) gradeBuckets.descent += s.d3dKm;
    else gradeBuckets.flat += s.d3dKm;

    if (s.truckSpeedKmh >= cruiseMin) speedBuckets.fast += s.d3dKm;
    else if (s.truckSpeedKmh >= slowMin) speedBuckets.moderate += s.d3dKm;
    else speedBuckets.crawl += s.d3dKm;

    if (s.surface === 'paved_smooth') surfBuckets.smooth += s.d3dKm;
    else if (s.surface === 'paved') surfBuckets.standard += s.d3dKm;
    else surfBuckets.rough += s.d3dKm;
  }

  const cardHtml = (title, items) => `
    <div class="dist-card">
      <h4>${title}</h4>
      ${items
        .map((it) => {
          const pct = totalKm > 0 ? (it.km / totalKm) * 100 : 0;
          return `
          <div class="dist-item">
            <div class="dist-head">
              <span>${it.label}</span>
              <span class="mono">${it.km.toFixed(1)} km (${pct.toFixed(0)}%)</span>
            </div>
            <div class="dist-track">
              <div class="dist-fill" style="width:${pct.toFixed(1)}%;background:${it.color}"></div>
            </div>
          </div>`;
        })
        .join('')}
    </div>`;

  distributionBarsEl.innerHTML =
    cardHtml('Terrain Slope Mix', [
      { label: 'Flat / Gentle (<1.8%)', km: gradeBuckets.flat, color: '#059669' },
      { label: 'Moderate Climb (1.8–4.5%)', km: gradeBuckets.modClimb, color: '#D97706' },
      { label: 'Steep Climb (>4.5%)', km: gradeBuckets.steepClimb, color: '#DC2626' },
      { label: 'Steep Descent (<-3.0%)', km: gradeBuckets.descent, color: '#2563EB' }
    ]) +
    cardHtml('Truck Operating Speed Mix', [
      { label: `Highway Cruise (≥${cruiseMin} km/h)`, km: speedBuckets.fast, color: '#059669' },
      { label: `Moderate Slowdown (${slowMin}–${cruiseMin - 1})`, km: speedBuckets.moderate, color: '#D97706' },
      { label: `Heavy Crawl (<${slowMin} km/h)`, km: speedBuckets.crawl, color: '#DC2626' }
    ]) +
    cardHtml('Road Surface Quality', [
      { label: 'Smooth Paved', km: surfBuckets.smooth, color: '#059669' },
      { label: 'Standard Paved', km: surfBuckets.standard, color: '#64748B' },
      { label: 'Rough / Unpaved', km: surfBuckets.rough, color: '#D97706' }
    ]);
}

// =========================================================================
// Export CSV & Provider Settings Modal
// =========================================================================
function exportCsvReport() {
  const res = state.lastResult;
  if (!res) return;

  const lines = [];
  const csvEsc = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;

  const fm = computeFuelMetrics(res);
  const activePreset = state.bootstrap?.truckPresets.find((p) => p.id === state.activeTruckPresetId);
  lines.push(['RouteGrade Truck Terrain & Depot Dispatch Report']);
  lines.push(['Vehicle Rig', activePreset ? `${activePreset.tractorSpec || activePreset.name} + ${activePreset.trailerSpec || ''}` : truckPresetTag.textContent]);
  lines.push(['Dispatch Profile', res.dispatchMode === 'empty-truck' ? 'Empty Truck (Tare Only)' : 'Full Drinks + Empties Back']);
  lines.push(['Trip Scope', res.tripMode === 'round-trip' ? 'Round-Trip (To & Fro · Depot Fuel)' : 'One-Way (To)']);
  lines.push(['Provider', res.provider.label]);
  lines.push(['Outbound GVW (t)', res.truck.grossWeightTons, 'Cargo (t)', res.truck.cargoLoadTons, 'HP', res.truck.engineHp]);
  if (res.tripMode === 'round-trip' && res.returnTruck) {
    lines.push(['Return GVW (t)', res.returnTruck.grossWeightTons, 'Return Empties Cargo (t)', res.returnTruck.cargoLoadTons]);
  }
  lines.push(['Flat 2D KM', res.summary.flat2dKm, 'True 3D KM', res.summary.true3dKm, 'Adjusted KM', res.summary.adjustedKm]);
  lines.push(['Diesel Price (NGN/L)', fm.pricePerLiterNgn, 'Fleet Fuel Rate (L/km)', fm.rateLPerKm]);
  lines.push([
    'Issued Diesel Voucher (L)',
    fm.issuedTotalL.toFixed(1),
    'Issued Cost (NGN)',
    Math.round(fm.issuedCostNgn),
    'Formula (Adj KM x Rate) L',
    fm.formulaTotalL.toFixed(1),
    'Terrain Physics Est (L)',
    fm.physicsTotalL.toFixed(1),
    'Terrain Physics Cost (NGN)',
    Math.round(fm.physicsTotalNgn)
  ]);
  lines.push([]);
  lines.push(['Leg', 'Direction', 'From', 'To', 'Flat 2D KM', 'True 3D KM', 'Adjusted KM', 'Ascent m', 'Descent m', 'Truck ETA (min)', 'Avg Speed (km/h)']);
  res.legs.forEach((l) => {
    lines.push([
      l.legIndex + 1,
      l.direction === 'return' ? 'Fro (Return)' : 'To (Outbound)',
      l.fromName,
      l.toName,
      l.flat2dKm,
      l.true3dKm,
      l.adjustedKm,
      l.ascentM,
      l.descentM,
      Math.round(l.truckTimeSec / 60),
      l.avgTruckSpeedKmh
    ]);
  });
  lines.push([]);
  lines.push(['Slowdown Zone', 'Direction', 'Start KM', 'End KM', 'Length KM', 'Road', 'Reason', 'Peak Up %', 'Peak Down %', 'Min Speed km/h', 'Extra Adjusted KM', 'Time Lost min']);
  res.slowdownZones.forEach((z) => {
    lines.push([
      z.id,
      z.direction === 'return' ? 'Fro (Return)' : 'To (Outbound)',
      z.startKm,
      z.endKm,
      z.lengthKm,
      z.roadName,
      z.label,
      z.peakUpGradePct,
      z.peakDownGradePct,
      z.minSpeedKmh,
      z.extraAdjustedKm,
      z.timeLostMin
    ]);
  });

  const csvBody = lines.map((row) => row.map(csvEsc).join(',')).join('\n');
  const blob = new Blob([csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'routegrade-truck-km-report.csv';
  a.click();
  URL.revokeObjectURL(url);
}

function renderProviderModal() {
  const providers = state.bootstrap?.providers || [];
  let pendingId = state.provider.id;

  const paintOptions = () => {
    providerListEl.innerHTML = providers
      .map(
        (p) => `
      <label class="provider-option ${p.id === pendingId ? 'selected' : ''}">
        <input type="radio" name="provider-choice" value="${p.id}" ${p.id === pendingId ? 'checked' : ''} />
        <div>
          <div class="provider-title-row">
            <span>${escapeHtml(p.name)}</span>
            <span class="micro-tag">${escapeHtml(p.tier)}</span>
          </div>
          <ul class="provider-caps">
            ${p.capabilities.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}
          </ul>
        </div>
      </label>`
      )
      .join('');

    const selectedObj = providers.find((p) => p.id === pendingId);
    apiKeyGroupEl.classList.toggle('hidden', !selectedObj?.requiresApiKey);

    providerListEl.querySelectorAll('input[name="provider-choice"]').forEach((radio) => {
      radio.addEventListener('change', () => {
        pendingId = radio.value;
        paintOptions();
      });
    });
  };

  paintOptions();
  commercialApiKeyInput.value = state.provider.apiKey || '';

  saveProviderBtn.onclick = () => {
    state.provider = {
      id: pendingId,
      apiKey: commercialApiKeyInput.value.trim()
    };
    const chosen = providers.find((p) => p.id === pendingId);
    activeProviderBadge.textContent =
      pendingId === 'osm-valhalla'
        ? 'OSM · Valhalla Truck'
        : chosen?.name.split(' ').slice(0, 2).join(' ') || pendingId;
    providerModal.classList.add('hidden');
  };
}

// =========================================================================
// Corridor Loader & Event Wiring
// =========================================================================
function loadCorridorPreset(corridorId) {
  const corridor = state.bootstrap?.corridors.find((c) => c.id === corridorId);
  if (!corridor) return;

  state.stops = corridor.stopIds
    .map((id) => state.bootstrap.hubs.find((h) => h.id === id))
    .filter(Boolean)
    .map((h) => ({ name: h.name, short: h.short, lat: h.lat, lon: h.lon }));

  renderStops();
  calculateRoute();
}

function wireEvents() {
  document.querySelectorAll('.dispatch-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.dispatchMode = btn.dataset.dispatchMode;
      if (state.dispatchMode === 'loaded-empties') {
        state.tripMode = 'round-trip';
      }
      setCalculating(false);
      syncDispatchUi();
      schedulePhysicsRecalc();
    });
  });

  document.querySelectorAll('.leg-dir-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.tripMode = btn.dataset.tripMode;
      setCalculating(false);
      syncDispatchUi();
      if (state.lastResult) calculateRoute();
    });
  });

  [emptiesRatioBtn, emptiesZeroBtn].forEach((btn) => {
    btn.addEventListener('click', () => {
      state.emptiesPreset = btn.dataset.emptiesPreset;
      syncDispatchUi();
      if (state.tripMode === 'round-trip') schedulePhysicsRecalc();
    });
  });

  emptiesCargoInput.addEventListener('input', () => {
    state.emptiesPreset = 'custom';
    syncDispatchUi();
  });
  emptiesCargoInput.addEventListener('change', () => {
    state.emptiesPreset = 'custom';
    syncDispatchUi();
    if (state.tripMode === 'round-trip') schedulePhysicsRecalc();
  });

  dieselPriceInput?.addEventListener('input', () => {
    if (state.lastResult) renderResults(state.lastResult, { preserveZoom: true });
  });

  fleetFuelRateInput?.addEventListener('input', () => {
    syncDispatchUi();
    if (state.lastResult) renderResults(state.lastResult, { preserveZoom: true });
  });
  fleetFuelRateInput?.addEventListener('change', () => {
    syncDispatchUi();
    schedulePhysicsRecalc();
  });

  resetPlantBtn.addEventListener('click', () => {
    const plant = state.bootstrap?.hubs.find((h) => h.id === 'onitsha-plant');
    if (!plant) return;
    if (!state.stops.length) state.stops.push({});
    state.stops[0] = { name: plant.name, short: plant.short, lat: plant.lat, lon: plant.lon };
    corridorSelectEl.value = '';
    renderStops();
    syncStopPinsToMap(0, 14);
    setStatus('Origin A pinned to Plant · Niger Bridge Layout, Onitsha, Anambra.');
    if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
      calculateRoute();
    }
  });

  addStopBtn.addEventListener('click', () => {
    if (state.stops.length >= 12) return;
    state.stops.splice(state.stops.length - 1, 0, { name: '', short: '', lat: null, lon: null });
    renderStops();
  });

  reverseStopsBtn.addEventListener('click', () => {
    state.stops.reverse();
    renderStops();
    syncStopPinsToMap(-1);
    if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
      calculateRoute();
    }
  });

  pinModeBtn.addEventListener('click', () => {
    const next = !state.pinMode;
    togglePinMode(next);
    if (next && gmapsTagPanel) {
      gmapsTagPanel.classList.add('hidden');
      gmapsTagBtn?.classList.remove('active');
    }
  });

  document.querySelectorAll('#pin-target-pills [data-pin-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pinTargetMode = btn.dataset.pinTarget;
      document.querySelectorAll('#pin-target-pills [data-pin-target]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  const setGmapsFeedback = (msg, isError = false) => {
    if (!gmapsPanelFeedback) return;
    if (!msg) {
      gmapsPanelFeedback.classList.add('hidden');
      gmapsPanelFeedback.textContent = '';
      return;
    }
    gmapsPanelFeedback.classList.remove('hidden');
    gmapsPanelFeedback.classList.toggle('error', isError);
    gmapsPanelFeedback.textContent = msg;
  };

  gmapsTagBtn?.addEventListener('click', () => {
    if (!gmapsTagPanel) return;
    const isHidden = gmapsTagPanel.classList.contains('hidden');
    gmapsTagPanel.classList.toggle('hidden', !isHidden);
    gmapsTagBtn.classList.toggle('active', isHidden);
    if (isHidden) {
      togglePinMode(false);
      setGmapsFeedback('');
      gmapsLinkInput?.focus();
    }
  });

  gmapsCloseBtn?.addEventListener('click', () => {
    gmapsTagPanel?.classList.add('hidden');
    gmapsTagBtn?.classList.remove('active');
  });

  document.querySelectorAll('#gmaps-target-pills [data-gmaps-target]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.gmapsTargetMode = btn.dataset.gmapsTarget;
      document.querySelectorAll('#gmaps-target-pills [data-gmaps-target]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  gmapsOpenBtn?.addEventListener('click', () => {
    const targetIdx = state.gmapsTargetMode === '0' ? 0 : Math.max(0, state.stops.length - 1);
    const stop = state.stops[targetIdx];
    let url = 'https://www.google.com/maps/@6.145,6.785,14z';
    if (stop && Number.isFinite(stop.lat) && Number.isFinite(stop.lon)) {
      url = `https://www.google.com/maps/@${stop.lat.toFixed(6)},${stop.lon.toFixed(6)},17z`;
    } else if (stop?.name && stop.name.trim().length >= 2) {
      url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${stop.name.trim()}, Nigeria`)}`;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
  });

  const applyGmapsTagValue = async () => {
    const raw = (gmapsLinkInput?.value || '').trim();
    if (!raw || raw.length < 3) {
      setGmapsFeedback('Paste a Google Maps share link, Plus Code, or coordinates first.', true);
      return;
    }
    if (gmapsApplyBtn) {
      gmapsApplyBtn.disabled = true;
      gmapsApplyBtn.textContent = 'Resolving…';
    }
    setGmapsFeedback('Extracting exact Google Maps location…');
    try {
      const res = await fetch('/api/resolve-maps-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ input: raw }),
      });
      const data = await res.json();
      if (!res.ok || !Number.isFinite(data.lat) || !Number.isFinite(data.lon)) {
        setGmapsFeedback(data.error || 'Could not resolve that Google Maps link.', true);
        return;
      }

      while (state.stops.length < 2) state.stops.push({});
      const targetIdx = state.gmapsTargetMode === '0' ? 0 : state.stops.length - 1;
      const stopLabel = targetIdx === 0 ? 'Origin A' : 'Destination B';
      state.stops[targetIdx] = {
        name: data.name,
        short: data.short || data.name,
        lat: data.lat,
        lon: data.lon,
      };
      renderStops();
      syncStopPinsToMap(targetIdx, 17);
      setGmapsFeedback(`✓ Tagged ${stopLabel}: ${data.short || data.name} (${data.lat.toFixed(5)}, ${data.lon.toFixed(5)})`);
      setStatus(`Google Maps tag pinned for ${stopLabel}: ${data.name}`);
      if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
        calculateRoute();
      }
    } catch {
      setGmapsFeedback('Network error resolving link. Try coordinates (lat, lon).', true);
    } finally {
      if (gmapsApplyBtn) {
        gmapsApplyBtn.disabled = false;
        gmapsApplyBtn.textContent = 'Pin Tag';
      }
    }
  };

  gmapsApplyBtn?.addEventListener('click', applyGmapsTagValue);
  gmapsLinkInput?.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      applyGmapsTagValue();
    }
  });
  gmapsLinkInput?.addEventListener('paste', () => {
    setTimeout(() => {
      const val = (gmapsLinkInput.value || '').trim();
      if (/google\.|goo\.gl|^\s*-?\d+\.\d+\s*[,;\s]\s*-?\d+\.\d+\s*$|^[23456789CFGHJMPQRVWX]{2,8}\+/i.test(val)) {
        applyGmapsTagValue();
      }
    }, 30);
  });

  corridorSelectEl.addEventListener('change', () => {
    if (corridorSelectEl.value) loadCorridorPreset(corridorSelectEl.value);
  });

  calculateBtn.addEventListener('click', () => calculateRoute());

  [calClimbSlider, calDescentSlider, calSlowdownSlider].forEach((sl) => {
    sl.addEventListener('input', () => {
      calPresetTag.textContent = 'Custom';
      calPresetsEl.querySelectorAll('.preset-pill').forEach((b) => b.classList.remove('active'));
      syncCalibrationLabels();
      schedulePhysicsRecalc();
    });
  });

  [gvwInput, cargoInput, hpInput, speedInput].forEach((inp) => {
    inp.addEventListener('change', () => {
      syncDispatchUi();
      schedulePhysicsRecalc();
    });
  });

  document.querySelectorAll('.map-base-btn').forEach((btn) => {
    btn.addEventListener('click', () => setMapBaseLayer(btn.dataset.layer));
  });

  document.querySelectorAll('.map-mode-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapColorMode = btn.dataset.mode;
      document.querySelectorAll('.map-mode-btn').forEach((b) => b.classList.toggle('active', b === btn));
      updateLegend();
      if (state.lastResult) renderMapPolylines(state.lastResult, { preserveZoom: true });
    });
  });

  document.querySelectorAll('.map-dir-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mapDirectionFilter = btn.dataset.dir;
      document.querySelectorAll('.map-dir-btn').forEach((b) => b.classList.toggle('active', b === btn));
      if (state.lastResult) renderMapPolylines(state.lastResult, { preserveZoom: true });
    });
  });

  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.toggle('active', p.id === `tab-${target}`));
    });
  });

  document.querySelectorAll('#zone-filter-pills .filter-pill').forEach((pill) => {
    pill.addEventListener('click', () => {
      state.zoneFilter = pill.dataset.filter;
      document.querySelectorAll('#zone-filter-pills .filter-pill').forEach((p) => p.classList.toggle('active', p === pill));
      if (state.lastResult) {
        renderSlowdownZonesTable(state.lastResult.slowdownZones, state.lastResult.tripMode === 'round-trip');
      }
    });
  });

  zoneSortSelect.addEventListener('change', () => {
    state.zoneSort = zoneSortSelect.value;
    if (state.lastResult) {
      renderSlowdownZonesTable(state.lastResult.slowdownZones, state.lastResult.tripMode === 'round-trip');
    }
  });

  exportCsvBtn.addEventListener('click', exportCsvReport);
  printReportBtn.addEventListener('click', () => window.print());

  openProviderModalBtn.addEventListener('click', () => {
    renderProviderModal();
    providerModal.classList.remove('hidden');
  });
  closeProviderModalBtn.addEventListener('click', () => providerModal.classList.add('hidden'));
  cancelProviderBtn.addEventListener('click', () => providerModal.classList.add('hidden'));
  providerModal.addEventListener('click', (e) => {
    if (e.target === providerModal) providerModal.classList.add('hidden');
  });

  // Saved Locations & Road Refinement Handlers
  openSaveLocBtn?.addEventListener('click', () => openSaveLocationPanel(null));
  saveLocCloseBtn?.addEventListener('click', () => saveLocPanel?.classList.add('hidden'));
  saveLocCancelBtn?.addEventListener('click', () => saveLocPanel?.classList.add('hidden'));

  document.querySelectorAll('#save-source-pills [data-save-source]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.saveSourceStopMode = btn.dataset.saveSource;
      document.querySelectorAll('#save-source-pills [data-save-source]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      if (!state.editingSavedId) {
        const idx = state.saveSourceStopMode === '0' ? 0 : Math.max(0, state.stops.length - 1);
        const stop = state.stops[idx];
        if (stop?.name && saveLocNameInput) saveLocNameInput.value = stop.name;
      }
    });
  });

  document.querySelectorAll('#save-road-status-pills [data-road-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      state.saveRoadStatus = btn.dataset.roadStatus;
      document.querySelectorAll('#save-road-status-pills [data-road-status]').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
      if (saveLocSpeedInput && btn.dataset.defaultSpeed) {
        saveLocSpeedInput.value = btn.dataset.defaultSpeed;
      }
    });
  });

  saveLocSubmitBtn?.addEventListener('click', submitSaveLocation);
}

function setSaveLocFeedback(msg, isError = false) {
  if (!saveLocFeedback) return;
  if (!msg) {
    saveLocFeedback.classList.add('hidden');
    saveLocFeedback.textContent = '';
    return;
  }
  saveLocFeedback.classList.remove('hidden');
  saveLocFeedback.classList.toggle('error', isError);
  saveLocFeedback.textContent = msg;
}

function selectRoadStatusPill(statusKey) {
  state.saveRoadStatus = statusKey || 'rough';
  document.querySelectorAll('#save-road-status-pills [data-road-status]').forEach((b) => {
    b.classList.toggle('active', b.dataset.roadStatus === state.saveRoadStatus);
  });
}

function openSaveLocationPanel(existingLoc = null) {
  if (!saveLocPanel) return;
  saveLocPanel.classList.remove('hidden');
  setSaveLocFeedback('');

  if (existingLoc) {
    state.editingSavedId = existingLoc.id;
    if (saveLocPanelTitle) saveLocPanelTitle.textContent = `Refine Road: ${existingLoc.name}`;
    if (saveLocTargetRow) saveLocTargetRow.classList.add('hidden');
    if (saveLocNameInput) saveLocNameInput.value = existingLoc.name;
    selectRoadStatusPill(existingLoc.roadStatus);
    if (saveLocSpeedInput) saveLocSpeedInput.value = existingLoc.refinedSpeedKmh ?? 20;
    if (saveLocDelayInput) saveLocDelayInput.value = existingLoc.refinedDelayMinutes ?? 0;
    if (saveLocRadiusInput) saveLocRadiusInput.value = existingLoc.impactRadiusKm ?? 2.0;
    if (saveLocNoteInput) saveLocNoteInput.value = existingLoc.note || '';
    if (saveLocSubmitBtn) saveLocSubmitBtn.textContent = 'Log Trip & Refine Road';
  } else {
    state.editingSavedId = null;
    if (saveLocPanelTitle) saveLocPanelTitle.textContent = 'Save Location & Road Condition';
    if (saveLocTargetRow) saveLocTargetRow.classList.remove('hidden');
    const idx = state.saveSourceStopMode === '0' ? 0 : Math.max(0, state.stops.length - 1);
    const stop = state.stops[idx];
    if (saveLocNameInput) saveLocNameInput.value = stop?.short || stop?.name || '';
    selectRoadStatusPill('rough');
    if (saveLocSpeedInput) saveLocSpeedInput.value = '20';
    if (saveLocDelayInput) saveLocDelayInput.value = '0';
    if (saveLocRadiusInput) saveLocRadiusInput.value = '2.0';
    if (saveLocNoteInput) saveLocNoteInput.value = '';
    if (saveLocSubmitBtn) saveLocSubmitBtn.textContent = 'Save & Refine Routes';
  }
}

async function submitSaveLocation() {
  const name = (saveLocNameInput?.value || '').trim();
  if (!name) {
    setSaveLocFeedback('Enter a name for this saved customer or road spot.', true);
    return;
  }
  const payload = {
    name,
    roadStatus: state.saveRoadStatus,
    observedSpeedKmh: Number(saveLocSpeedInput?.value) || 20,
    delayMinutes: Number(saveLocDelayInput?.value) || 0,
    impactRadiusKm: Number(saveLocRadiusInput?.value) || 2.0,
    note: (saveLocNoteInput?.value || '').trim(),
  };

  if (saveLocSubmitBtn) {
    saveLocSubmitBtn.disabled = true;
  }

  try {
    let url = '/api/saved-locations';
    if (state.editingSavedId) {
      url = `/api/saved-locations/${encodeURIComponent(state.editingSavedId)}/refine`;
    } else {
      const idx = state.saveSourceStopMode === '0' ? 0 : Math.max(0, state.stops.length - 1);
      const stop = state.stops[idx];
      if (!stop || !Number.isFinite(stop.lat) || !Number.isFinite(stop.lon)) {
        setSaveLocFeedback('Pin or select a location on Stop A or Stop B first.', true);
        return;
      }
      payload.address = stop.name || name;
      payload.lat = stop.lat;
      payload.lon = stop.lon;
    }

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setSaveLocFeedback(data.error || 'Could not save location.', true);
      return;
    }

    state.savedLocations = data.locations || [];
    renderSavedLocations();

    const loc = data.location;
    const actionTxt = state.editingSavedId || data.action === 'refined' ? 'Road refined' : 'Location saved';
    setSaveLocFeedback(
      `✓ ${actionTxt}: ${loc.roadShortLabel} (${loc.refinedSpeedKmh} km/h · Verified ${loc.reportCount}x, ${loc.confidencePct}% conf)`
    );
    state.editingSavedId = null;
    if (saveLocSubmitBtn) saveLocSubmitBtn.textContent = 'Save & Refine Routes';
    setStatus(`${actionTxt} for ${loc.name} — recalculating route with field road status…`);

    if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
      await calculateRoute({ preserveZoom: true });
    }
  } catch {
    setSaveLocFeedback('Failed to reach server while saving.', true);
  } finally {
    if (saveLocSubmitBtn) saveLocSubmitBtn.disabled = false;
  }
}

function renderSavedLocations() {
  if (!savedLocationsListEl) return;
  const items = state.savedLocations || [];
  if (savedCountTag) {
    savedCountTag.textContent = `${items.length} saved`;
  }
  if (!items.length) {
    savedLocationsListEl.innerHTML =
      '<div class="saved-empty-note">No saved locations yet. Click <strong>★ Save Stop B</strong> to bookmark a customer/depot and record road conditions for future trips.</div>';
    return;
  }

  savedLocationsListEl.innerHTML = items
    .map((loc) => {
      const delayTxt = loc.refinedDelayMinutes > 0 ? ` · +${loc.refinedDelayMinutes}m` : '';
      const noteTxt = loc.note ? ` · “${escapeHtml(loc.note)}”` : '';
      return `
        <div class="saved-loc-card" data-saved-id="${escapeHtml(loc.id)}">
          <div class="saved-loc-top">
            <span class="saved-loc-name" title="${escapeHtml(loc.address || loc.name)}">${escapeHtml(loc.name)}</span>
            <span class="saved-road-badge status-${escapeHtml(loc.roadStatus)}">${escapeHtml(loc.roadShortLabel || loc.roadLabel)} · ${loc.refinedSpeedKmh} km/h</span>
          </div>
          <div class="saved-loc-meta">
            Verified ${loc.reportCount}x (${loc.confidencePct}% conf) · ${loc.impactRadiusKm} km corridor${delayTxt}${noteTxt}
          </div>
          <div class="saved-loc-actions">
            <button type="button" class="saved-act-btn primary" data-saved-use="${escapeHtml(loc.id)}">→ Stop B</button>
            <button type="button" class="saved-act-btn" data-saved-refine="${escapeHtml(loc.id)}">↻ Refine Road</button>
            <button type="button" class="saved-act-btn del" data-saved-del="${escapeHtml(loc.id)}" title="Remove saved location">✕</button>
          </div>
        </div>`;
    })
    .join('');

  savedLocationsListEl.querySelectorAll('[data-saved-use]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const loc = state.savedLocations.find((l) => l.id === btn.dataset.savedUse);
      if (!loc) return;
      while (state.stops.length < 2) state.stops.push({});
      const targetIdx = state.stops.length - 1;
      state.stops[targetIdx] = {
        name: loc.name,
        short: loc.name,
        lat: loc.lat,
        lon: loc.lon,
      };
      corridorSelectEl.value = '';
      renderStops();
      syncStopPinsToMap(targetIdx, 15);
      setStatus(`Loaded saved location: ${loc.name} (${loc.roadShortLabel} · ${loc.refinedSpeedKmh} km/h)`);
      if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
        calculateRoute();
      }
    });
  });

  savedLocationsListEl.querySelectorAll('[data-saved-refine]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const loc = state.savedLocations.find((l) => l.id === btn.dataset.savedRefine);
      if (loc) openSaveLocationPanel(loc);
    });
  });

  savedLocationsListEl.querySelectorAll('[data-saved-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const id = btn.dataset.savedDel;
      try {
        const res = await fetch(`/api/saved-locations/${encodeURIComponent(id)}`, { method: 'DELETE' });
        const data = await res.json();
        if (res.ok) {
          state.savedLocations = data.locations || [];
          renderSavedLocations();
          if (state.stops.filter((s) => Number.isFinite(s.lat)).length >= 2) {
            calculateRoute({ preserveZoom: true });
          }
        }
      } catch {}
    });
  });
}

async function init() {
  initMap();
  chart = new TelemetryChart(
    document.getElementById('telemetry-canvas'),
    document.getElementById('chart-tooltip'),
    document.getElementById('chart-hover-readout'),
    {
      onHoverSegment: (seg) => {
        if (!seg) {
          if (map.hasLayer(hoverCursorMarker)) map.removeLayer(hoverCursorMarker);
          return;
        }
        hoverCursorMarker.setLatLng([seg.midLat, seg.midLon]);
        if (!map.hasLayer(hoverCursorMarker)) hoverCursorMarker.addTo(map);
      },
      onClickSegment: (seg) => {
        if (!seg) return;
        map.flyTo([seg.midLat, seg.midLon], 13, { duration: 0.5 });
      }
    }
  );

  wireEvents();

  const res = await fetch('/api/bootstrap');
  state.bootstrap = await res.json();
  state.savedLocations = state.bootstrap?.savedLocations || [];
  renderSavedLocations();

  // Populate corridor presets
  state.bootstrap.corridors.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.id;
    opt.textContent = `${c.name} (${c.tag})`;
    corridorSelectEl.appendChild(opt);
  });

  // Populate truck preset buttons
  truckPresetsEl.innerHTML = state.bootstrap.truckPresets
    .map(
      (p) => `<button type="button" class="preset-pill" data-id="${p.id}" title="${escapeHtml(p.description)}">${escapeHtml(p.shortName)}</button>`
    )
    .join('');
  truckPresetsEl.querySelectorAll('.preset-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyTruckPreset(btn.dataset.id);
      schedulePhysicsRecalc();
    });
  });

  // Populate calibration preset pills
  calPresetsEl.innerHTML = state.bootstrap.calibrationPresets
    .map(
      (p) => `<button type="button" class="preset-pill" data-id="${p.id}" title="${escapeHtml(p.description)}">${escapeHtml(p.name.split(' ')[0])}</button>`
    )
    .join('');
  calPresetsEl.querySelectorAll('.preset-pill').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyCalibrationPreset(btn.dataset.id);
      schedulePhysicsRecalc();
    });
  });

  if (state.bootstrap?.defaultDiesel) {
    if (dieselPriceInput) dieselPriceInput.value = state.bootstrap.defaultDiesel.pricePerLiterNgn;
    if (fleetFuelRateInput) fleetFuelRateInput.value = Number(state.bootstrap.defaultDiesel.fleetRateLPerKm).toFixed(2);
  }

  applyTruckPreset('faw-j5p-sevan');
  applyCalibrationPreset('standard');
  setCalculating(false);

  // Auto-load Plant dispatch corridor (Niger Bridge Layout, Onitsha -> Enugu 9th Mile)
  corridorSelectEl.value = 'onitsha-enugu';
  loadCorridorPreset('onitsha-enugu');
}

init().catch((err) => {
  setStatus(`Initialization failed: ${err.message}`, true);
});
