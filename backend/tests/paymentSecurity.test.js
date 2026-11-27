const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const { toPaise, verifyHmac } = require('../services/paymentSecurity');

test('converts approved booking amounts to safe INR paise', () => {
    assert.equal(toPaise(125.5), 12550);
    assert.throws(() => toPaise(0));
    assert.throws(() => toPaise(Number.MAX_VALUE));
});

test('validates payment signatures and rejects altered input', () => {
    const secret = 'test-secret';
    const signature = crypto.createHmac('sha256', secret).update('order_123|pay_456').digest('hex');
    assert.equal(verifyHmac('order_123|pay_456', signature, secret), true);
    assert.equal(verifyHmac('order_123|pay_456', signature, 'wrong-secret'), false);
    assert.equal(verifyHmac('order_123|pay_457', signature, secret), false);
    assert.equal(verifyHmac('order_123|pay_456', 'not-a-signature', secret), false);
});
