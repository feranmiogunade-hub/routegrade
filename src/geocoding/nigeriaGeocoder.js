const ARCGIS_GEOCODE_URL = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/findAddressCandidates';
const ARCGIS_SUGGEST_URL = 'https://geocode.arcgis.com/arcgis/rest/services/World/GeocodeServer/suggest';
const OPEN_METEO_GEO_URL = 'https://geocoding-api.open-meteo.com/v1/search';

const METRO_ALIASES = {
  onitsha: ['onitsha', 'nkpor', 'obosi', 'umuodjo', 'fegge', 'bridge head', 'bridgehead', 'ogbaru', 'woliwo', 'awada', 'okpoko'],
  nnewi: ['nnewi', 'otolo', 'uruagu', 'umudim', 'nnewichi'],
  nnobi: ['nnobi', 'ojoto', 'alor', 'idemili'],
  awka: ['awka', 'amawbia', 'okpuno', 'nibo', 'unizik'],
  aba: ['aba', 'eziama', 'ariaria', 'ogbor', 'osisioma', 'abayi'],
  'port harcourt': ['port harcourt', 'amadi', 'trans-amadi', 'trans amadi', 'rumuodomaya', 'rumuokoro', 'obio-akpor', 'eliozu', 'eleme', 'woji', 'diobu', 'borokiri'],
  enugu: ['enugu', '9th mile', 'abakpa', 'emene', 'new haven', 'independence layout', 'uwani', 'ogbete', 'ogbeite', 'coal camp'],
  owerri: ['owerri', 'orji', 'nekede', 'irete', 'amakaohia'],
  asaba: ['asaba', 'okpanam', 'okwe'],
  lagos: ['lagos', 'ikeja', 'apapa', 'surulere', 'lekki', 'victoria island', 'ikoyi', 'yaba', 'festac', 'alaba', 'ojo', 'oshodi', 'mushin', 'agege', 'isolo', 'amuwo'],
  abuja: ['abuja', 'federal capital territory', 'fct', 'wuse', 'garki', 'maitama', 'utako', 'gwarinpa', 'kubwa', 'nyanya', 'asokoro', 'jabi'],
  kano: ['kano', 'sabon gari', 'nassarawa', 'fagge', 'bompai', 'tarauni'],
  kaduna: ['kaduna', 'kakuri', 'barnawa', 'tudun wada', 'kawo'],
  ibadan: ['ibadan', 'bodija', 'challenge', 'ring road', 'agodi', 'dugbe', 'akobo', 'ojo'],
  benin: ['benin', 'benin city', 'ugbowo', 'sapele road', 'uselu', 'ikpoba'],
  warri: ['warri', 'effurun', 'ekpan', 'uvwie'],
  idah: ['idah', 'kogi', 'sabongari'],
  lokoja: ['lokoja', 'felele', 'ganaja'],
};

const CITY_CENTROIDS = {
  onitsha: [6.145, 6.785],
  nnewi: [6.020, 6.917],
  nnobi: [6.048, 6.948],
  awka: [6.210, 7.072],
  aba: [5.107, 7.367],
  'port harcourt': [4.815, 7.030],
  enugu: [6.440, 7.495],
  owerri: [5.484, 7.035],
  asaba: [6.198, 6.731],
  lagos: [6.524, 3.379],
  abuja: [9.069, 7.465],
  kano: [12.002, 8.592],
  kaduna: [10.511, 7.417],
  ibadan: [7.378, 3.947],
  benin: [6.335, 5.604],
  warri: [5.554, 5.793],
  calabar: [4.976, 8.341],
  uyo: [5.038, 7.913],
  umuahia: [5.525, 7.492],
  idah: [7.114, 6.743],
  lokoja: [7.802, 6.733],
  makurdi: [7.732, 8.539],
  jos: [9.897, 8.858],
  ilorin: [8.497, 4.542],
  akure: [7.257, 5.206],
  abeokuta: [7.148, 3.362],
};

// Curated Nigeria markets, malls, industrial estates, and beverage distribution hubs
// grounded in verified OSM / ArcGIS coordinates.
const CURATED_DELIVERY_POINTS = [
  {
    id: 'onitsha-main-market',
    name: 'Onitsha Main Market / Venn Road, Onitsha, Anambra',
    subtitle: 'Major Wholesale Market · Street/Hub Access · Anambra',
    lat: 6.14697,
    lon: 6.77343,
    keywords: ['main market', 'onitsha main market', 'venn road', 'bright street', 'sokoto road'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'bridgehead-onitsha',
    name: 'Bridge Head (Head Bridge) / Fegge Layout, Onitsha, Anambra',
    subtitle: 'Industrial & Timber Market · Next to Niger Bridge Plant · Anambra',
    lat: 6.1304,
    lon: 6.783,
    keywords: ['bridgehead', 'head bridge', 'bridge head', 'fegge'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'ochanja-onitsha',
    name: 'Ochanja Market / Upper Iweka Approach, Onitsha, Anambra',
    subtitle: 'Major Commercial Market · Zik Avenue / Ochanja · Anambra',
    lat: 6.13889,
    lon: 6.77552,
    keywords: ['ochanja', 'ochanja market', 'zik avenue', 'iweka', 'upper iweka'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'limca-rd-onitsha',
    name: 'Limca Road Industrial / Commercial Strip, Nkpor, Onitsha, Anambra',
    subtitle: 'Street & Depot Corridor · Limca Road / Old Limca Road · Anambra',
    lat: 6.1476,
    lon: 6.83012,
    keywords: ['limca road', 'limca', 'old limca', 'nkpor'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 1,
  },
  {
    id: 'awka-rd-onitsha',
    name: 'Awka Road Commercial Corridor, Onitsha, Anambra',
    subtitle: 'Street Corridor · Awka Road / Onitsha-Enugu Expressway Junction · Anambra',
    lat: 6.12816,
    lon: 6.77519,
    keywords: ['awka road', 'awka rd', 'modebe', 'dmgs'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 1,
  },
  {
    id: 'onitsha-mall-shoprite',
    name: 'Onitsha Mall (Shoprite), GRA / Modebe Junction, Onitsha, Anambra',
    subtitle: 'Major Retail Delivery Hub · Onitsha, Anambra',
    lat: 6.15855,
    lon: 6.78606,
    keywords: ['shoprite onitsha', 'onitsha mall', 'park road onitsha', 'gra onitsha'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'nkwo-nnobi-market',
    name: 'Nkwo Nnobi Market, Nnobi, Anambra',
    subtitle: 'Major Regional Market · Nnobi, Idemili South, Anambra',
    lat: 6.04764,
    lon: 6.94865,
    keywords: ['nnobi market', 'nkwo nnobi', 'nnobi', 'afor nnobi'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'nkwo-nnewi-market',
    name: 'Nkwo Nnewi Market / Triangle, Nnewi, Anambra',
    subtitle: 'Major Auto & Trade Market · Nnewi, Anambra',
    lat: 6.01946,
    lon: 6.91693,
    keywords: ['nkwo nnewi', 'nnewi market', 'nkwo market'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'eke-awka-market',
    name: 'Eke Awka Market / Zik Avenue, Awka, Anambra',
    subtitle: 'Major Market · Awka Central, Anambra',
    lat: 6.2105,
    lon: 7.0725,
    keywords: ['eke awka', 'awka market', 'aroma', 'ziks avenue awka'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'ogbete-enugu',
    name: 'Ogbete Main Market, Kingsway Road, Enugu',
    subtitle: 'Major Wholesale Market · Enugu Central, Enugu',
    lat: 6.43732,
    lon: 7.48089,
    keywords: ['ogbete', 'ogbete market', 'ogbete main market', 'kingsway road enugu'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'ariaria-aba',
    name: 'Ariaria International Market, Aba, Abia',
    subtitle: 'Major Trade Market · Faulks Road / Ariaria · Abia',
    lat: 5.10636,
    lon: 7.33232,
    keywords: ['ariaria', 'ariaria market', 'faulks road'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'azikiwe-rd-aba',
    name: 'Azikiwe Road / Aba Commercial Center, Aba, Abia',
    subtitle: 'Central Street Corridor · Azikiwe Rd / Asa Rd / Port Harcourt Rd · Abia',
    lat: 5.10749,
    lon: 7.36765,
    keywords: ['azikiwe road aba', 'azikiwe rd aba', 'asa road aba', 'aba town'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 1,
  },
  {
    id: 'trans-amadi-ph',
    name: 'Trans-Amadi Industrial Layout, Port Harcourt, Rivers',
    subtitle: 'Major Industrial & Brewery Zone · Port Harcourt, Rivers',
    lat: 4.80785,
    lon: 7.01223,
    keywords: ['trans amadi', 'trans-amadi', 'amadi industrial'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 1,
  },
  {
    id: 'wuse-market-abuja',
    name: 'Wuse Market, Wuse Zone 5, Abuja, FCT',
    subtitle: 'Major Market · Abuja, Federal Capital Territory',
    lat: 9.06903,
    lon: 7.46519,
    keywords: ['wuse market', 'wuse zone 5'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
  {
    id: 'idah-town-market',
    name: 'Idah Central Market / Town, Idah, Kogi',
    subtitle: 'Commercial Center · Idah, Kogi',
    lat: 7.11365,
    lon: 6.74345,
    keywords: ['idah market', 'idah kogi', 'idah town', 'sabongari road idah'],
    source: 'Nigeria Delivery Atlas',
    precisionRank: 2,
  },
];

const STOP_WORDS = new Set([
  'road', 'rd', 'street', 'st', 'avenue', 'ave', 'lane', 'ln', 'close', 'cl', 'crescent', 'cres',
  'expressway', 'expwy', 'expy', 'highway', 'hwy', 'way', 'drive', 'dr', 'layout', 'estate',
  'phase', 'plot', 'block', 'blk', 'no', 'number', 'suite', 'opp', 'opposite', 'near', 'beside',
  'along', 'by', 'off', 'km', 'nga', 'nigeria', 'state', 'lga', 'town', 'city', 'market', 'mkt',
]);

function haversineMeters(lat1, lon1, lat2, lon2) {
  const toRad = (d) => (d * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

function normalizeSpace(s) {
  return String(s || '').replace(/\s+/g, ' ').trim();
}

function normalizeForMatch(s) {
  return String(s || '')
    .toLowerCase()
    .replace(/[-_./,]/g, ' ')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractLeadingPrefix(rawQuery) {
  const m = normalizeSpace(rawQuery).match(
    /^((?:no\.?\s*\d+[a-z]?|plot\s+[a-z0-9-]+|blk\s+[a-z0-9-]+|block\s+[a-z0-9-]+|suite\s+\d+[a-z]?|km\.?\s*\d+(?:\.\d+)?|\d+[a-z]?))(?:\s*,\s*|\s+)(.+)$/i
  );
  if (!m) return { prefix: '', rest: normalizeSpace(rawQuery) };
  return { prefix: m[1].trim(), rest: m[2].trim() };
}

function expandNigerianAbbreviations(text) {
  return String(text || '')
    .replace(/\brd\.?\b/gi, 'Road')
    .replace(/\bst\.?\b/gi, 'Street')
    .replace(/\bave\.?\b/gi, 'Avenue')
    .replace(/\bexpy\.?\b|\bexpwy\.?\b/gi, 'Expressway')
    .replace(/\bopp\.?\b/gi, '')
    .replace(/\bmkt\.?\b/gi, 'Market')
    .replace(/\bphc?\b/gi, 'Port Harcourt')
    .replace(/\s+/g, ' ')
    .trim();
}

const OLC_ALPHABET = '23456789CFGHJMPQRVWX';
const OLC_PAIR_RESOLUTIONS = [20.0, 1.0, 0.05, 0.0025, 0.000125];
const ALLOWED_GOOGLE_HOSTS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'g.co',
  'share.google',
  'maps.google.com',
  'maps.google.com.ng',
  'www.google.com',
  'google.com',
  'www.google.com.ng',
]);

function isTrustedGoogleUrl(rawUrl) {
  try {
    const u = new URL(rawUrl);
    if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
    return ALLOWED_GOOGLE_HOSTS.has(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

function encodeOlcPairPrefix(lat, lon) {
  let y = Math.min(Math.max(lat + 90, 0), 179.999999);
  let x = ((lon + 180) % 360 + 360) % 360;
  let out = '';
  for (let i = 0; i < 4; i++) {
    const res = OLC_PAIR_RESOLUTIONS[i];
    const latDigit = Math.floor(y / res);
    const lonDigit = Math.floor(x / res);
    y -= latDigit * res;
    x -= lonDigit * res;
    out += OLC_ALPHABET[latDigit] + OLC_ALPHABET[lonDigit];
  }
  return out;
}

function decodeFullPlusCode(code) {
  const clean = code.toUpperCase().replace(/\+/g, '').replace(/0+$/, '');
  if (clean.length < 2) return null;
  let latLo = -90;
  let lonLo = -180;
  let latRes = 400;
  let lonRes = 400;

  const pairLen = Math.min(clean.length, 10);
  for (let i = 0; i < pairLen; i += 2) {
    const latCh = OLC_ALPHABET.indexOf(clean[i]);
    const lonCh = OLC_ALPHABET.indexOf(clean[i + 1]);
    if (latCh < 0 || lonCh < 0) return null;
    const res = OLC_PAIR_RESOLUTIONS[i / 2];
    latLo += latCh * res;
    lonLo += lonCh * res;
    latRes = res;
    lonRes = res;
  }

  for (let i = 10; i < Math.min(clean.length, 15); i++) {
    const ch = OLC_ALPHABET.indexOf(clean[i]);
    if (ch < 0) return null;
    latRes /= 5;
    lonRes /= 4;
    latLo += Math.floor(ch / 4) * latRes;
    lonLo += (ch % 4) * lonRes;
  }

  return {
    lat: Number((latLo + latRes / 2).toFixed(6)),
    lon: Number((lonLo + lonRes / 2).toFixed(6)),
    latRes,
    lonRes,
  };
}

function decodePlusCode(rawInput) {
  const trimmed = normalizeSpace(rawInput);
  // Matches full or short Plus Codes e.g. "6FR54QXH+5M" or "4QXH+5M Onitsha"
  const m = trimmed.match(/^([23456789CFGHJMPQRVWX]{2,8}\+[23456789CFGHJMPQRVWX]{2,3})(?:[\s,]+(.*))?$/i);
  if (!m) return null;

  const code = m[1].toUpperCase();
  const localityText = normalizeForMatch(m[2] || '');
  const plusIdx = code.indexOf('+');

  if (plusIdx === 8) {
    const decoded = decodeFullPlusCode(code);
    if (!decoded) return null;
    return { type: 'coords', lat: decoded.lat, lon: decoded.lon, source: 'Google Plus Code' };
  }

  if (plusIdx >= 2 && plusIdx < 8 && plusIdx % 2 === 0) {
    // Recover nearest coordinates around cited Nigerian city (default Onitsha)
    let [refLat, refLon] = CITY_CENTROIDS.onitsha;
    if (localityText) {
      for (const [city, coords] of Object.entries(CITY_CENTROIDS)) {
        const aliases = METRO_ALIASES[city] || [city];
        if (localityText.includes(city) || aliases.some((a) => localityText.includes(a))) {
          [refLat, refLon] = coords;
          break;
        }
      }
    }
    const padLen = 8 - plusIdx;
    const prefix = encodeOlcPairPrefix(refLat, refLon).slice(0, padLen);
    const full = prefix + code;
    const decoded = decodeFullPlusCode(full);
    if (!decoded) return null;

    const areaRes = OLC_PAIR_RESOLUTIONS[padLen / 2 - 1];
    let lat = decoded.lat;
    let lon = decoded.lon;
    if (lat - refLat > areaRes / 2) lat -= areaRes;
    else if (lat - refLat < -areaRes / 2) lat += areaRes;
    if (lon - refLon > areaRes / 2) lon -= areaRes;
    else if (lon - refLon < -areaRes / 2) lon += areaRes;

    return {
      type: 'coords',
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      source: 'Google Plus Code',
    };
  }

  return null;
}

function parseLatLonOrMapUrl(q) {
  const trimmed = normalizeSpace(q);
  if (!trimmed) return null;

  // Bare coordinates: "6.1325, 6.7795" or "6.1325 6.7795"
  const bare = trimmed.match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (bare) {
    const lat = Number(bare[1]);
    const lon = Number(bare[2]);
    if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
      return { type: 'coords', lat, lon, source: 'Exact Coordinates' };
    }
  }

  // Google Plus Code (full or short with city/locality)
  const plusCode = decodePlusCode(trimmed);
  if (plusCode) return plusCode;

  // Decode %213d...%214d... safely if URL-encoded
  let urlCandidate = trimmed;
  try {
    if (/%213d|%2C/i.test(trimmed)) {
      urlCandidate = trimmed.replace(/%21/gi, '!');
    }
  } catch {}

  // Priority: exact tagged POI (!3dlat!4dlon) BEFORE camera center (@lat,lon)
  const patterns = [
    /!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/,
    /[?&](?:q|query|ll|sll|center|destination|daddr)=(-?\d{1,2}\.\d+)(?:%2C|,|\s)+(-?\d{1,3}\.\d+)/i,
    /@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/,
    /^geo:(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/i,
  ];
  for (const re of patterns) {
    const m = urlCandidate.match(re);
    if (m) {
      const lat = Number(m[1]);
      const lon = Number(m[2]);
      if (Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) {
        return { type: 'coords', lat, lon, source: 'Google Maps Pin' };
      }
    }
  }

  // Short Google Maps URLs requiring server-side redirect expansion
  if (/^https?:\/\/(?:maps\.app\.goo\.gl|goo\.gl\/maps|g\.co\/|share\.google\/)/i.test(trimmed)) {
    return { type: 'shortGoogleUrl', url: trimmed };
  }

  // Google Maps place/search text URL without inline coordinates
  if (isTrustedGoogleUrl(trimmed)) {
    const pathMatch = trimmed.match(/\/maps\/(?:place|search)\/([^/?@#]+)/i);
    if (pathMatch) {
      try {
        const text = decodeURIComponent(pathMatch[1].replace(/\+/g, ' ')).trim();
        if (text && text.length >= 2) {
          return { type: 'extractedQuery', query: text };
        }
      } catch {}
    }
    try {
      const u = new URL(trimmed);
      const qParam = u.searchParams.get('q') || u.searchParams.get('query') || u.searchParams.get('destination');
      if (qParam && qParam.trim().length >= 2) {
        return { type: 'extractedQuery', query: qParam.trim() };
      }
    } catch {}
  }

  return null;
}

async function expandShortGoogleMapsUrl(rawUrl) {
  let currentUrl = normalizeSpace(rawUrl);
  if (!isTrustedGoogleUrl(currentUrl)) return null;

  for (let hop = 0; hop < 5; hop++) {
    try {
      const res = await fetch(currentUrl, {
        method: 'GET',
        redirect: 'manual',
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; RouteGradeTruckCalc/1.0)',
        },
        signal: AbortSignal.timeout(3000),
      });
      const loc = res.headers.get('location');
      if (loc && res.status >= 300 && res.status < 400) {
        const nextUrl = new URL(loc, currentUrl).toString();
        if (!isTrustedGoogleUrl(nextUrl)) return currentUrl;
        currentUrl = nextUrl;
        const parsed = parseLatLonOrMapUrl(currentUrl);
        if (parsed && parsed.type === 'coords') return currentUrl;
        continue;
      }

      if (res.ok) {
        const ct = res.headers.get('content-type') || '';
        if (ct.includes('text/html')) {
          const html = (await res.text()).slice(0, 60000);
          const embedded =
            html.match(/https:\/\/(?:www|maps)\.google\.[^"'\s<>]*\/maps[^"'\s<>]*/i)?.[0] ||
            html.match(/!3d(-?\d{1,2}\.\d+)!4d(-?\d{1,3}\.\d+)/)?.[0];
          if (embedded) {
            return embedded.startsWith('http') ? embedded.replace(/&amp;/g, '&') : `${currentUrl}${embedded}`;
          }
        }
      }
      return currentUrl;
    } catch {
      return currentUrl;
    }
  }
  return currentUrl;
}

function parseQueryIntent(rawQuery) {
  const expanded = expandNigerianAbbreviations(rawQuery);
  const { prefix, rest } = extractLeadingPrefix(expanded);
  const stripped = rest || expanded;
  const parts = stripped
    .split(',')
    .map((p) => normalizeForMatch(p))
    .filter(Boolean);

  const normFull = normalizeForMatch(stripped);
  const detectedCities = [];

  for (const city of Object.keys(CITY_CENTROIDS)) {
    const aliases = METRO_ALIASES[city] || [city];
    if (normFull.includes(city) || aliases.some((a) => a.length >= 4 && new RegExp(`\\b${a}\\b`).test(normFull))) {
      detectedCities.push(city);
    }
  }

  // Primary target city: prefer comma-last segment city match (e.g. "145 Awka Road, Onitsha" -> Onitsha, NOT Awka!)
  let targetCity = null;
  if (parts.length > 1) {
    const lastSeg = parts[parts.length - 1];
    for (const city of Object.keys(CITY_CENTROIDS)) {
      if (lastSeg.includes(city) || (METRO_ALIASES[city] || []).some((a) => lastSeg.includes(a))) {
        targetCity = city;
        break;
      }
    }
  }
  if (!targetCity && detectedCities.length > 0) {
    // Prefer the city that appears furthest to the right in the query ("Awka Road, Onitsha" -> Onitsha beats Awka)
    let bestPos = -1;
    for (const city of detectedCities) {
      const pos = normFull.lastIndexOf(city);
      if (pos > bestPos) {
        bestPos = pos;
        targetCity = city;
      }
    }
  }

  const tokens = normFull
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const streetPart = parts.length > 1 ? parts.slice(0, -1).join(' ') : normFull;
  const streetTokens = streetPart
    .split(/\s+/)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && (!targetCity || !targetCity.includes(t)));

  return {
    raw: normalizeSpace(rawQuery),
    expanded,
    prefix,
    stripped,
    normFull,
    targetCity,
    tokens,
    streetTokens,
    wantsMarket: /\bmarket|mkt\b/i.test(rawQuery),
  };
}

function classifyArcGisType(addrType) {
  if (!addrType) return { label: 'Place', rank: 4 };
  if (/PointAddress|StreetAddress|Subaddress/i.test(addrType)) return { label: 'Exact Street Address', rank: 1 };
  if (/StreetName|StreetInt/i.test(addrType)) return { label: 'Street', rank: 2 };
  if (/POI|Feature/i.test(addrType)) return { label: 'Site / POI', rank: 3 };
  if (/Locality|Postal|Neighborhood|District|Admin/i.test(addrType)) return { label: 'Town / Area', rank: 4 };
  return { label: addrType, rank: 4 };
}

function textLocalityScore(candidateTextRaw, intent) {
  const txt = normalizeForMatch(candidateTextRaw);
  let score = 0;

  if (intent.targetCity) {
    const aliases = METRO_ALIASES[intent.targetCity] || [intent.targetCity];
    const hitsTarget = aliases.some((a) => txt.includes(a));
    if (hitsTarget) {
      score += 85;
    } else {
      // Check if candidate explicitly sits in a DIFFERENT major Nigerian city/state
      for (const [otherCity, otherAliases] of Object.entries(METRO_ALIASES)) {
        if (otherCity === intent.targetCity) continue;
        // Avoid treating "Awka Road, Onitsha" street prefix on Onitsha text as wrong city if Awka was street name
        if (otherAliases.some((a) => a.length >= 4 && new RegExp(`\\b${a}\\b`).test(txt))) {
          score -= 70;
          break;
        }
      }
    }
  }

  for (const st of intent.streetTokens) {
    if (st.length >= 3 && txt.includes(st)) {
      score += 34;
    }
  }

  for (const tok of intent.tokens) {
    if (tok.length >= 3 && txt.includes(tok)) {
      score += 12;
    }
  }

  if (intent.wantsMarket && /\bmarket\b/.test(txt)) {
    score += 35;
  }

  return score;
}

function scoreFinalCandidate(item, intent) {
  const combinedText = `${item.name || ''} ${item.subtitle || ''}`;
  let score = textLocalityScore(combinedText, intent);

  // Precision bonus — only give full boost if not heavily penalized by wrong city!
  const rank = Number(item.precisionRank ?? 4);
  if (score >= 0) {
    if (rank <= 1) score += 26;
    else if (rank === 2) score += 20;
    else if (rank === 3) score += 15;
    else score += 6;
  }

  if (item.source === 'Onitsha Plant' || item.source === 'Nigeria Delivery Atlas' || item.source === 'Nigeria Hubs') {
    score += 18;
  }

  // Distance sanity check when targetCity has a known centroid
  // Fixes broken upstream geocoder entries (e.g. ArcGIS placing "Ogbete Main Market, Enugu" at Abuja lat 9.04)
  if (intent.targetCity && CITY_CENTROIDS[intent.targetCity] && Number.isFinite(item.lat) && Number.isFinite(item.lon)) {
    const [cLat, cLon] = CITY_CENTROIDS[intent.targetCity];
    const distKm = haversineMeters(cLat, cLon, item.lat, item.lon) / 1000;
    if (distKm <= 25) score += 35;
    else if (distKm <= 55) score += 10;
    else if (distKm > 90) score -= 120;
  }

  return score;
}

function formatArcGisCandidate(cand, intent, forcedRank = null) {
  const lat = cand?.location?.y;
  const lon = cand?.location?.x;
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return null;

  const addrType = cand.attributes?.Addr_type || '';
  const typeInfo = classifyArcGisType(addrType);
  const precisionRank = forcedRank ?? typeInfo.rank;
  const rawName = normalizeSpace(cand.address || cand.attributes?.Place_addr || 'Pinned Location');
  const city = cand.attributes?.City || cand.attributes?.Subregion || '';
  const region = cand.attributes?.Region || '';
  const placeSummary = [city, region].filter(Boolean).join(', ');
  const isTownOnly = typeInfo.rank >= 4;

  // Preserve the user's house/plot number gently when matched to the street/corridor
  let displayName = rawName;
  let subtitle = `${typeInfo.label}${placeSummary ? ` · ${placeSummary}` : ''} · Exact Map Pin`;
  if (intent.prefix && precisionRank <= 3 && !normalizeForMatch(rawName).startsWith(normalizeForMatch(intent.prefix))) {
    subtitle = `Matched near ${intent.prefix} · ${typeInfo.label}${placeSummary ? ` · ${placeSummary}` : ''}`;
  } else if (isTownOnly && intent.streetTokens.length > 0) {
    subtitle = `Town/Area center (drag map pin or add cross-street for exact gate)${placeSummary ? ` · ${placeSummary}` : ''}`;
  }

  return {
    name: displayName,
    subtitle,
    lat,
    lon,
    source: isTownOnly ? 'Town / Area' : typeInfo.label,
    precisionRank,
    addrType,
  };
}

async function fetchJsonWithTimeout(url, timeoutMs) {
  const res = await fetch(url, {
    headers: { 'User-Agent': 'RouteGradeTruckCalc/1.0' },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

async function searchNigeriaPlaces({ query, countryCode = 'ng', nigeriaHubs = [], reverseGeocodeFn = null }) {
  const trimmed = normalizeSpace(query);
  if (!trimmed) return [];

  // 1) Coordinates, Plus Code, or Google Maps share link (including maps.app.goo.gl)
  let parsedDirect = parseLatLonOrMapUrl(trimmed);
  if (parsedDirect?.type === 'shortGoogleUrl') {
    const expandedUrl = await expandShortGoogleMapsUrl(parsedDirect.url);
    parsedDirect = expandedUrl ? parseLatLonOrMapUrl(expandedUrl) : null;
  }
  if (parsedDirect?.type === 'coords') {
    const rev = reverseGeocodeFn
      ? await reverseGeocodeFn(parsedDirect.lat, parsedDirect.lon).catch(() => null)
      : null;
    const label = rev?.name || `${parsedDirect.lat.toFixed(5)}, ${parsedDirect.lon.toFixed(5)}`;
    const shortLabel = rev?.short || label;
    return [
      {
        name: label,
        short: shortLabel,
        subtitle: `${parsedDirect.source} (${parsedDirect.lat.toFixed(5)}, ${parsedDirect.lon.toFixed(5)})`,
        lat: parsedDirect.lat,
        lon: parsedDirect.lon,
        source: parsedDirect.source,
        precisionRank: 0,
      },
    ];
  }

  const effectiveQuery = parsedDirect?.type === 'extractedQuery' ? parsedDirect.query : trimmed;
  const intent = parseQueryIntent(effectiveQuery);
  const countryParam = countryCode === 'ng' ? '&countryCode=NGA' : '';
  const openMeteoCountry = countryCode === 'ng' ? '&countryCode=NG' : '';

  // Local instant matches (Plant + Hubs + Delivery Landmarks)
  const localMatches = [];
  const normQuery = normalizeForMatch(effectiveQuery);
  const isPlantSearch = /niger\s*bridge|onitsha\s*plant|plant.*onitsha|beverage\s*plant|depot/i.test(effectiveQuery);

  for (const hub of nigeriaHubs) {
    const hubName = hub.name || hub.label || '';
    const hubShort = hub.short || hubName;
    const text = normalizeForMatch(`${hubName} ${hubShort} ${hub.state || ''} ${(hub.keywords || []).join(' ')}`);
    const tokensMatch =
      normQuery.length >= 2 &&
      (text.includes(normQuery) ||
        (hub.id === 'onitsha-plant' && isPlantSearch) ||
        (intent.tokens.length > 0 && intent.tokens.every((t) => text.includes(t))));
    if (tokensMatch) {
      const fullName =
        hub.id === 'onitsha-plant'
          ? 'Plant · Niger Bridge Layout, Onitsha, Anambra'
          : `${hubName}${hub.state && !hubName.includes(hub.state) ? `, ${hub.state}` : ''}`;
      localMatches.push({
        id: hub.id,
        name: fullName,
        short: fullName,
        subtitle: hub.id === 'onitsha-plant' ? 'Your Plant Origin · Niger Bridge Layout' : `${hub.state || 'Nigeria'} Dispatch Hub`,
        lat: hub.lat,
        lon: hub.lon,
        source: hub.id === 'onitsha-plant' ? 'Plant' : 'Nigeria Hubs',
        precisionRank: hub.id === 'onitsha-plant' ? 0 : 2,
      });
    }
  }

  for (const landmark of CURATED_DELIVERY_POINTS) {
    const searchHay = normalizeForMatch(`${landmark.name} ${landmark.keywords.join(' ')}`);
    const kwHit = landmark.keywords.some((kw) => normQuery.includes(normalizeForMatch(kw)) || normalizeForMatch(kw).includes(normQuery));
    const tokenHit =
      intent.tokens.length > 0 &&
      intent.tokens.every((t) => searchHay.includes(t));
    if (kwHit || tokenHit) {
      const displayLabel =
        intent.prefix && landmark.precisionRank <= 2
          ? `${intent.prefix} · ${landmark.name}`
          : landmark.name;
      localMatches.push({
        id: landmark.id,
        name: displayLabel,
        short: displayLabel,
        subtitle: landmark.subtitle,
        lat: landmark.lat,
        lon: landmark.lon,
        source: landmark.source,
        precisionRank: landmark.precisionRank,
      });
    }
  }

  // Parallel upstream searches: ArcGIS candidates + suggest (on both expanded & stripped query) + Open-Meteo
  const queriesForArc = [intent.expanded];
  if (intent.stripped && normalizeForMatch(intent.stripped) !== normalizeForMatch(intent.expanded)) {
    queriesForArc.push(intent.stripped);
  }

  // Center location hint if a target city is detected
  const centroid = intent.targetCity ? CITY_CENTROIDS[intent.targetCity] : null;
  const locationHintParam = centroid ? `&location=${centroid[1]},${centroid[0]}` : '';

  const requests = [];
  for (const qText of queriesForArc) {
    requests.push(
      fetchJsonWithTimeout(
        `${ARCGIS_GEOCODE_URL}?SingleLine=${encodeURIComponent(qText)}${countryParam}${locationHintParam}&maxLocations=8&outFields=Addr_type,Place_addr,City,Subregion,Region,StAddr&f=json`,
        1750
      )
        .then((d) => ({ kind: 'cand', data: d }))
        .catch(() => null)
    );
    requests.push(
      fetchJsonWithTimeout(
        `${ARCGIS_SUGGEST_URL}?text=${encodeURIComponent(qText)}${countryParam}${locationHintParam}&maxSuggestions=10&f=json`,
        1400
      )
        .then((d) => ({ kind: 'sug', data: d }))
        .catch(() => null)
    );
  }

  const cityFallbackQuery = intent.stripped.split(',')[0].trim();
  requests.push(
    fetchJsonWithTimeout(
      `${OPEN_METEO_GEO_URL}?name=${encodeURIComponent(cityFallbackQuery)}&count=5&language=en&format=json${openMeteoCountry}`,
      1150
    )
      .then((d) => ({ kind: 'meteo', data: d }))
      .catch(() => null)
  );

  const wave1 = await Promise.all(requests);
  const candidates = [...localMatches];
  const rawSuggestions = [];

  for (const res of wave1) {
    if (!res) continue;
    if (res.kind === 'cand' && Array.isArray(res.data?.candidates)) {
      for (const c of res.data.candidates) {
        const formatted = formatArcGisCandidate(c, intent);
        if (formatted) candidates.push(formatted);
      }
    } else if (res.kind === 'sug' && Array.isArray(res.data?.suggestions)) {
      for (const s of res.data.suggestions) {
        if (s?.magicKey && s?.text) rawSuggestions.push(s);
      }
    } else if (res.kind === 'meteo' && Array.isArray(res.data?.results)) {
      for (const r of res.data.results) {
        if (!Number.isFinite(r.latitude) || !Number.isFinite(r.longitude)) continue;
        const parts = [r.name, r.admin2, r.admin1, r.country].filter(Boolean);
        candidates.push({
          name: parts.slice(0, 3).join(', '),
          subtitle: `Town / Area${r.admin1 ? ` · ${r.admin1}` : ''} · Open-Meteo Gazetteer`,
          lat: r.latitude,
          lon: r.longitude,
          source: 'Town / Area',
          precisionRank: 4,
        });
      }
    }
  }

  // Dedupe & pre-score ArcGIS suggest items BEFORE fetching magicKey coordinates!
  const seenSugTexts = new Set();
  const rankedSuggestions = rawSuggestions
    .filter((s) => {
      const key = normalizeForMatch(s.text);
      if (seenSugTexts.has(key)) return false;
      seenSugTexts.add(key);
      return true;
    })
    .map((s) => ({
      ...s,
      preScore:
        textLocalityScore(s.text, intent) +
        (s.text.split(',').length >= 3 ? 12 : 0),
    }))
    .filter((s) => s.preScore >= 0)
    .sort((a, b) => b.preScore - a.preScore)
    .slice(0, 3);

  if (rankedSuggestions.length > 0) {
    const resolvedSug = await Promise.all(
      rankedSuggestions.map((s) =>
        fetchJsonWithTimeout(
          `${ARCGIS_GEOCODE_URL}?magicKey=${encodeURIComponent(s.magicKey)}&maxLocations=1&outFields=Addr_type,Place_addr,City,Subregion,Region,StAddr&f=json`,
          950
        )
          .then((d) => ({ sug: s, cand: d?.candidates?.[0] }))
          .catch(() => null)
      )
    );
    for (const item of resolvedSug) {
      if (!item?.cand) continue;
      // Preserve suggest label when findAddressCandidates omits the street prefix (common with POI sub-addresses)
      const enrichedCand = {
        ...item.cand,
        address:
          item.sug.text && item.sug.text.replace(/,\s*NGA$/i, '').length > (item.cand.address || '').length
            ? item.sug.text.replace(/,\s*NGA$/i, '')
            : item.cand.address,
      };
      const formatted = formatArcGisCandidate(enrichedCand, intent);
      if (formatted) candidates.push(formatted);
    }
  }

  // Score all candidates using locality, street keywords, precision, and centroid sanity check
  const scored = candidates
    .map((c) => ({ ...c, _score: scoreFinalCandidate(c, intent) }))
    .sort((a, b) => b._score - a._score || (a.precisionRank ?? 4) - (b.precisionRank ?? 4));

  // Deduplicate within 220m, keeping the highest-scoring / cleanest entry
  const deduped = [];
  for (const item of scored) {
    const nearExisting = deduped.find((d) => haversineMeters(d.lat, d.lon, item.lat, item.lon) < 220);
    if (nearExisting) continue;
    const { _score, ...clean } = item;
    deduped.push(clean);
    if (deduped.length >= 8) break;
  }

  return deduped;
}

async function resolveGoogleMapsInput(rawInput, { nigeriaHubs = [], reverseGeocodeFn = null } = {}) {
  const results = await searchNigeriaPlaces({
    query: rawInput,
    countryCode: 'ng',
    nigeriaHubs,
    reverseGeocodeFn,
  });
  return results[0] || null;
}

export {
  decodePlusCode,
  isTrustedGoogleUrl,
  parseLatLonOrMapUrl,
  parseQueryIntent,
  resolveGoogleMapsInput,
  searchNigeriaPlaces,
  CURATED_DELIVERY_POINTS,
};
