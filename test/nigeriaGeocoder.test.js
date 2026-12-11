import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decodePlusCode,
  isTrustedGoogleUrl,
  parseLatLonOrMapUrl,
  parseQueryIntent,
} from '../src/geocoding/nigeriaGeocoder.js';

test('parseLatLonOrMapUrl parses bare coordinates and Google Maps links', () => {
  assert.deepEqual(parseLatLonOrMapUrl('6.1325, 6.7795'), {
    type: 'coords',
    lat: 6.1325,
    lon: 6.7795,
    source: 'Exact Coordinates',
  });

  // Viewport @lat,lon only
  const mapsAt = parseLatLonOrMapUrl('https://www.google.com/maps/place/Nnobi/@6.04764,6.94865,16z');
  assert.equal(mapsAt.type, 'coords');
  assert.equal(mapsAt.lat, 6.04764);
  assert.equal(mapsAt.lon, 6.94865);
  assert.equal(mapsAt.source, 'Google Maps Pin');

  // Exact tagged POI !3dlat!4dlon MUST take priority over viewport @lat,lon
  const mapsTagged = parseLatLonOrMapUrl(
    'https://www.google.com/maps/place/Some+Depot/@6.14000,6.78000,15z/data=!3m1!4b1!4m5!3m4!1s0x0:0x0!8m2!3d6.14761!4d6.83012'
  );
  assert.equal(mapsTagged.type, 'coords');
  assert.equal(mapsTagged.lat, 6.14761);
  assert.equal(mapsTagged.lon, 6.83012);

  // Short share link detection
  const shortLink = parseLatLonOrMapUrl('https://maps.app.goo.gl/AbCdEf123456');
  assert.equal(shortLink.type, 'shortGoogleUrl');

  // SSRF / host allowlist check
  assert.equal(isTrustedGoogleUrl('https://maps.app.goo.gl/xyz'), true);
  assert.equal(isTrustedGoogleUrl('https://www.google.com/maps'), true);
  assert.equal(isTrustedGoogleUrl('http://127.0.0.1:3456/secret'), false);
  assert.equal(isTrustedGoogleUrl('https://evil.example.com/maps'), false);

  const mapsQ = parseLatLonOrMapUrl('https://maps.google.com/?q=6.1476,6.8301');
  assert.equal(mapsQ.type, 'coords');
  assert.equal(mapsQ.lat, 6.1476);
  assert.equal(mapsQ.lon, 6.8301);

  const mapsText = parseLatLonOrMapUrl('https://www.google.com/maps/search/24+Limca+Road+Onitsha');
  assert.deepEqual(mapsText, {
    type: 'extractedQuery',
    query: '24 Limca Road Onitsha',
  });
});

test('decodePlusCode decodes full and city-scoped Google Plus Codes accurately', () => {
  // Full 10-char OLC at Niger Bridge Layout, Onitsha (6.1325, 6.7795 -> 6FR84QMH+2R)
  const full = decodePlusCode('6FR84QMH+2R');
  assert.equal(full.type, 'coords');
  assert.ok(full.lat > 6.12 && full.lat < 6.15);
  assert.ok(full.lon > 6.76 && full.lon < 6.79);

  // Short code recovered near Onitsha
  const shortOnitsha = decodePlusCode('4QMH+2R Onitsha');
  assert.equal(shortOnitsha.type, 'coords');
  assert.ok(Math.abs(shortOnitsha.lat - full.lat) < 0.001);
  assert.ok(Math.abs(shortOnitsha.lon - full.lon) < 0.001);
});

test('parseQueryIntent strips house/plot prefixes and resolves comma-last target city', () => {
  const awkaOnitsha = parseQueryIntent('145 Awka Road, Onitsha');
  assert.equal(awkaOnitsha.prefix, '145');
  assert.equal(awkaOnitsha.stripped, 'Awka Road, Onitsha');
  assert.equal(awkaOnitsha.targetCity, 'onitsha');
  assert.ok(awkaOnitsha.streetTokens.includes('awka'));

  const transAmadi = parseQueryIntent('Plot 45 Trans Amadi, Port Harcourt');
  assert.equal(transAmadi.prefix, 'Plot 45');
  assert.equal(transAmadi.stripped, 'Trans Amadi, Port Harcourt');
  assert.equal(transAmadi.targetCity, 'port harcourt');

  const nnobiMarket = parseQueryIntent('Nnobi mkt');
  assert.equal(nnobiMarket.wantsMarket, true);
  assert.equal(nnobiMarket.targetCity, 'nnobi');
});
