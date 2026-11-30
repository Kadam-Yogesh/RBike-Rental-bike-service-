const { test } = require('node:test');
const assert = require('node:assert/strict');
const { expiryDate, discountedPrice, activeFilter } = require('../services/subscriptions');

test('calendar membership expiry clamps month ends and leap days', () => {
    assert.equal(expiryDate('2028-01-31T12:30:00Z', 'monthly').toISOString(), '2028-02-29T12:30:00.000Z');
    assert.equal(expiryDate('2027-01-31T12:30:00Z', 'monthly').toISOString(), '2027-02-28T12:30:00.000Z');
    assert.equal(expiryDate('2028-02-29T12:30:00Z', 'yearly').toISOString(), '2029-02-28T12:30:00.000Z');
    assert.equal(expiryDate('2026-12-30T12:30:00Z', 'monthly').toISOString(), '2027-01-30T12:30:00.000Z');
});
test('discounts round to paise and preserve their membership reference', () => {
    assert.deepEqual(discountedPrice(99.99, { _id: 'member', discountPercent: 15 }), { subtotal: 99.99, discountPercent: 15, discountAmount: 15, totalPrice: 84.99, subscription: 'member' });
    assert.equal(discountedPrice(100).totalPrice, 100);
    assert.throws(() => discountedPrice(NaN));
    assert.throws(() => discountedPrice(-1));
});
test('membership eligibility is scoped to the user, audience and unexpired active term', () => {
    const now = new Date();
    assert.deepEqual(activeFilter('user', 'rider', now), { user: 'user', audience: 'rider', status: 'active', startsAt: { $lte: now }, expiresAt: { $gt: now } });
});
