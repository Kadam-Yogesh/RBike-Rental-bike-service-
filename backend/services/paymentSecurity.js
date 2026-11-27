const crypto = require('node:crypto');

function toPaise(amountRupees) {
    const amount = Number(amountRupees);
    if (!Number.isFinite(amount) || amount <= 0) {
        throw new Error('Booking amount must be greater than zero.');
    }

    const paise = Math.round(amount * 100);
    if (!Number.isSafeInteger(paise) || paise <= 0) {
        throw new Error('Booking amount is outside the supported range.');
    }
    return paise;
}

function verifyHmac(message, signature, secret) {
    if (typeof signature !== 'string' || !/^[a-f\d]{64}$/i.test(signature) || !secret) {
        return false;
    }

    const expected = crypto.createHmac('sha256', secret).update(message).digest();
    const received = Buffer.from(signature, 'hex');
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
}

module.exports = { toPaise, verifyHmac };
