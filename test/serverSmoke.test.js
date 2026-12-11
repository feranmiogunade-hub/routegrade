import test from 'node:test';
import assert from 'node:assert/strict';
import app from '../server.js';

test('server.js imports src/data/nigeriaPresets.js cleanly and serves /api/health & /api/bootstrap', async () => {
  const server = await new Promise((resolve) => {
    const s = app.listen(0, '127.0.0.1', () => resolve(s));
  });

  try {
    const { port } = server.address();
    const healthRes = await fetch(`http://127.0.0.1:${port}/api/health`);
    assert.equal(healthRes.status, 200);
    const health = await healthRes.json();
    assert.equal(health.status, 'ok');

    const bootRes = await fetch(`http://127.0.0.1:${port}/api/bootstrap`);
    assert.equal(bootRes.status, 200);
    const boot = await bootRes.json();
    assert.ok(boot.truckPresets.some((p) => p.id === 'faw-j5p-sevan'));
    assert.ok(boot.hubs.some((h) => h.id === 'onitsha-plant'));
    assert.equal(boot.defaultDiesel.pricePerLiterNgn, 987);
    assert.equal(boot.defaultDiesel.fleetRateLPerKm, 0.5);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});
