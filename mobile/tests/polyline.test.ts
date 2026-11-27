import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decodePolyline } from '../utils/polyline';

test('decodes an encoded Google route polyline', () => {
  const points = decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  assert.deepEqual(points, [
    { latitude: 38.5, longitude: -120.2 },
    { latitude: 40.7, longitude: -120.95 },
    { latitude: 43.252, longitude: -126.453 }
  ]);
});

test('rejects truncated or invalid encoded route data', () => {
  assert.throws(() => decodePolyline('_'));
  assert.throws(() => decodePolyline(' '));
});
