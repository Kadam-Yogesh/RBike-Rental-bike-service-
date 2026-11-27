const { test } = require('node:test');
const assert = require('node:assert/strict');
const { computeRideRoute } = require('../services/googleRoutes');

test('omits route previews when the server key is not configured', async () => {
    const originalKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
    delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
    try {
        assert.equal(await computeRideRoute('Pune', 'Mumbai'), null);
    } finally {
        if (originalKey === undefined) delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
        else process.env.GOOGLE_MAPS_SERVER_API_KEY = originalKey;
    }
});

test('requests a two-wheeler route and returns preview metadata', async () => {
    const originalKey = process.env.GOOGLE_MAPS_SERVER_API_KEY;
    const originalFetch = global.fetch;
    process.env.GOOGLE_MAPS_SERVER_API_KEY = 'test-key';
    global.fetch = async (url, options) => {
        assert.equal(url, 'https://routes.googleapis.com/directions/v2:computeRoutes');
        assert.equal(options.headers['X-Goog-Api-Key'], 'test-key');
        assert.equal(JSON.parse(options.body).travelMode, 'TWO_WHEELER');
        return {
            ok: true,
            json: async () => ({
                routes: [{
                    distanceMeters: 1500,
                    duration: '180s',
                    polyline: { encodedPolyline: 'abc' },
                    legs: [{
                        startLocation: { latLng: { latitude: 18.52, longitude: 73.85 } },
                        endLocation: { latLng: { latitude: 19.07, longitude: 72.87 } }
                    }]
                }]
            })
        };
    };

    try {
        assert.deepEqual(await computeRideRoute('Pune', 'Mumbai'), {
            encodedPolyline: 'abc',
            distanceMeters: 1500,
            durationSeconds: 180,
            origin: { latitude: 18.52, longitude: 73.85 },
            destination: { latitude: 19.07, longitude: 72.87 }
        });
    } finally {
        global.fetch = originalFetch;
        if (originalKey === undefined) delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
        else process.env.GOOGLE_MAPS_SERVER_API_KEY = originalKey;
    }
});
