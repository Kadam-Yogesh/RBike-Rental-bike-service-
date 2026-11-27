const { test } = require('node:test');
const assert = require('node:assert/strict');
const Payment = require('../models/Payment');
const JoinRequest = require('../models/JoinRequest');
const { adminRejectRequest } = require('../controllers/adminController');
const { getAdminPayments, getMyPayments } = require('../controllers/paymentController');
const { approvedOwner } = require('../middleware/authMiddleware');

test('bike-owner access requires approval, except for administrators', () => {
    for (const user of [{ ownerStatus: 'pending' }, undefined]) {
        let nextCalled = false;
        const res = response();
        approvedOwner({ user }, res, () => { nextCalled = true; });
        assert.equal(res.code, 403);
        assert.equal(nextCalled, false);
    }

    for (const user of [{ ownerStatus: 'approved' }, { role: 'admin' }]) {
        let nextCalled = false;
        approvedOwner({ user }, response(), () => { nextCalled = true; });
        assert.equal(nextCalled, true);
    }
});

test('customer payment history is scoped to the signed-in user and bounded', async (t) => {
    const records = [{ _id: 'payment-1' }];
    const query = queryChain(records);
    t.mock.method(Payment, 'find', filter => {
        assert.deepEqual(filter, { user: 'user-1' });
        return query;
    });

    const res = response();
    await getMyPayments({ user: { _id: 'user-1' } }, res);

    assert.equal(res.code, 200);
    assert.deepEqual(res.body, records);
    assert.equal(query.limitValue, 50);
    assert.match(query.selectedFields, /booking amount currency status/);
    assert.doesNotMatch(query.selectedFields, /failureCode/);
});

test('administrator payment history is bounded and includes account context', async (t) => {
    const records = [{ _id: 'payment-1' }];
    const query = queryChain(records);
    t.mock.method(Payment, 'find', filter => {
        assert.deepEqual(filter, {});
        return query;
    });

    const res = response();
    await getAdminPayments({}, res);

    assert.equal(res.code, 200);
    assert.deepEqual(res.body, records);
    assert.equal(query.limitValue, 100);
    assert.equal(query.populatedPaths.includes('user'), true);
});

test('administrator reject only changes driver-approved requests', async (t) => {
    t.mock.method(JoinRequest, 'findOneAndUpdate', async (filter, update) => {
        assert.deepEqual(filter, { _id: 'request-1', status: 'driver_approved' });
        assert.deepEqual(update, { $set: { status: 'rejected' } });
        return { _id: 'request-1', status: 'rejected' };
    });

    const res = response();
    await adminRejectRequest({ params: { id: 'request-1' } }, res);

    assert.equal(res.code, 200);
    assert.equal(res.body.request.status, 'rejected');
});

test('administrator reject reports missing and already-reviewed requests', async (t) => {
    t.mock.method(JoinRequest, 'findOneAndUpdate', async () => null);
    let exists = true;
    t.mock.method(JoinRequest, 'exists', async () => exists ? { _id: 'request-1' } : null);

    const alreadyReviewed = response();
    await adminRejectRequest({ params: { id: 'request-1' } }, alreadyReviewed);
    assert.equal(alreadyReviewed.code, 409);

    exists = false;
    const missing = response();
    await adminRejectRequest({ params: { id: 'request-1' } }, missing);
    assert.equal(missing.code, 404);
});

function queryChain(records) {
    return {
        selectedFields: '',
        populatedPaths: [],
        limitValue: 0,
        select(fields) { this.selectedFields = fields; return this; },
        populate(path) { this.populatedPaths.push(path); return this; },
        sort() { return this; },
        limit(value) { this.limitValue = value; return Promise.resolve(records); }
    };
}

function response() {
    return {
        code: 200,
        status(code) { this.code = code; return this; },
        json(body) { this.body = body; return this; }
    };
}
