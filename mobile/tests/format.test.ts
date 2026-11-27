import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateDuration, getPersona, safeReturnPath } from '../utils/format';

test('rental duration accepts whole units within booking limits', () => {
  for (const value of [1, '24', 365]) assert.equal(validateDuration(value), Number(value));
  for (const value of [0, -1, 366, 1.5, '', 'abc', Infinity, null]) assert.throws(() => validateDuration(value));
});
test('owner application approval determines owner navigation', () => {
  assert.equal(getPersona(null), 'customer');
  assert.equal(getPersona({ role: 'user', ownerStatus: 'pending' }), 'customer');
  assert.equal(getPersona({ role: 'user', ownerStatus: 'approved' }), 'owner');
  assert.equal(getPersona({ role: 'admin' }), 'admin');
});
test('return paths reject external URLs and privileged destinations', () => {
  for (const path of ['/rentals', '/rides', '/bookings/123', '/profile']) assert.equal(safeReturnPath(path), path);
  for (const path of ['https://example.com', '//example.com', '/admin', undefined, '/rentals?next=/admin']) assert.equal(safeReturnPath(path), '/');
});
