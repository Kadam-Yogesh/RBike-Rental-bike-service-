const { test } = require('node:test');
const assert = require('node:assert/strict');
process.env.SERVE_MOBILE_WEB = 'true';
process.env.NODE_ENV = 'production';
const app = require('../app');

test('production HTTP routing and readiness', async (t) => {
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    t.after(() => new Promise(resolve => server.close(resolve)));
    const base = `http://127.0.0.1:${server.address().port}`;
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 503);
    assert.deepEqual(await health.json(), { status: 'unavailable' });
    const missing = await fetch(`${base}/api/no-such-route`);
    assert.equal(missing.status, 404);
    assert.match(missing.headers.get('content-type'), /json/);
    const page = await fetch(`${base}/rentals`, { headers: { Accept: 'text/html' } });
    assert.equal(page.status, 200);
    assert.match(page.headers.get('content-type'), /html/);
    const asset = await fetch(`${base}/missing.js`);
    assert.equal(asset.status, 404);
    const privateFile = await fetch(`${base}/uploads/private.png`);
    assert.equal(privateFile.status, 404);
    const cors = await fetch(`${base}/api/health`, { headers: { Origin: 'https://untrusted.example' } });
    assert.equal(cors.headers.get('access-control-allow-origin'), null);
});
