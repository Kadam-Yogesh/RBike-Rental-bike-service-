const { test } = require('node:test');
const assert = require('node:assert/strict');
const Booking = require('../models/Booking');
const { approveBooking, rejectBooking } = require('../controllers/adminController');

for (const [handler, status] of [[approveBooking, 'approved'], [rejectBooking, 'rejected']]) {
    test(`${status}: only one concurrent review can change a pending booking`, async (t) => {
        let current = 'pending';
        t.mock.method(Booking, 'findOneAndUpdate', async (filter, update) => {
            assert.equal(filter.status, 'pending');
            if (current !== filter.status) return null;
            current = update.$set.status;
            return { _id: 'booking', status: current };
        });
        t.mock.method(Booking, 'exists', async () => ({ _id: 'booking' }));
        const responses = [response(), response()];
        await Promise.all(responses.map(res => handler({ params: { id: 'booking' } }, res)));
        assert.equal(current, status);
        assert.deepEqual(responses.map(res => res.code).sort(), [200, 409]);
    });
    for (const initial of ['approved', 'rejected', 'completed', 'cancelled', null]) {
        test(`${status}: refuses ${initial || 'missing'} booking`, async (t) => {
            t.mock.method(Booking, 'findOneAndUpdate', async () => null);
            t.mock.method(Booking, 'exists', async () => initial ? { _id: 'booking' } : null);
            const res = response();
            await handler({ params: { id: 'booking' } }, res);
            assert.equal(res.code, initial ? 409 : 404);
        });
    }
}
function response() {
    return { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}
