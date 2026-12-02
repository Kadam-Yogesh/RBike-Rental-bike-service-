// Explicit integration suite: isolated temporary database, simulated gateway, no real charges.
// node --test backend/tests/subscriptions.integration.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs/promises');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');

test('membership checkout, verification, webhooks, discounts and concurrent publishing limits', async t => {
    const dbName = `rbike_subscription_test_${crypto.randomBytes(8).toString('hex')}`;
    // Never use the application's database for this suite.
    await mongoose.connect(process.env.MONGO_URI, { dbName });
    process.env.JWT_SECRET = 'isolated-membership-test-secret';
    process.env.RAZORPAY_KEY_ID = 'rzp_test_simulated';
    process.env.RAZORPAY_KEY_SECRET = 'simulated-key-secret';
    process.env.RAZORPAY_WEBHOOK_SECRET = 'simulated-webhook-secret';
    delete process.env.GOOGLE_MAPS_SERVER_API_KEY;
    const gateway = require('../services/razorpayClient');
    const orders = new Map(); const providerPayments = new Map(); let failNextOrder = false;
    t.mock.method(gateway, 'getRazorpayClient', () => ({
        orders: {
            create: async body => { if (failNextOrder) { failNextOrder = false; throw new Error('Simulated provider outage'); } const order = { ...body, id: `order_${crypto.randomUUID()}` }; orders.set(order.id, order); return order; },
            fetchPayments: async id => ({ items: [...providerPayments.values()].filter(payment => payment.order_id === id) })
        },
        payments: { fetch: async id => providerPayments.get(id) }
    }));
    const app = require('../app');
    const User = require('../models/User'); const Plan = require('../models/SubscriptionPlan');
    const Subscription = require('../models/Subscription'); const Payment = require('../models/Payment');
    const Booking = require('../models/Booking'); const Bike = require('../models/Bike'); const Ride = require('../models/Ride');
    const { ensurePlans, reserveRide } = require('../services/subscriptions');
    await Promise.all([Subscription.init(), Payment.init(), User.init(), Bike.init()]);
    const server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}`;
    const uploads = [];
    async function request(path, method = 'GET', body, token) {
        const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, data: await response.json() };
    }
    const sign = (message, secret) => crypto.createHmac('sha256', secret).update(message).digest('hex');
    async function verify(order, token, status = 'captured') {
        const id = `pay_${crypto.randomUUID()}`;
        providerPayments.set(id, { id, order_id: order.orderId, amount: order.amount, currency: 'INR', status, created_at: Math.floor(Date.now() / 1000) });
        const body = { razorpay_order_id: order.orderId, razorpay_payment_id: id, razorpay_signature: sign(`${order.orderId}|${id}`, process.env.RAZORPAY_KEY_SECRET) };
        return { result: await request('/api/payments/verify', 'POST', body, token), body, entity: providerPayments.get(id) };
    }
    async function webhook(entity, eventId, secret = process.env.RAZORPAY_WEBHOOK_SECRET, event = 'payment.captured') {
        const body = JSON.stringify({ event, payload: { payment: { entity } } });
        return fetch(`${base}/api/payments/webhook`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-razorpay-event-id': eventId, 'x-razorpay-signature': sign(body, secret) }, body });
    }
    try {
        const register = await request('/api/auth/register', 'POST', { fullname: 'Membership Test', email: 'member@example.com', phone: '9999999999', password: 'TestPassword123!', termsAccepted: true });
        assert.equal(register.status, 201); const token = register.data.token; const userId = register.data._id;
        const other = await User.create({ fullname: 'Other Test', email: 'other@example.com', phone: '8888888888', password: 'TestPassword123!', role: 'admin' });
        const adminToken = require('jsonwebtoken').sign({ id: other._id }, process.env.JWT_SECRET);
        await ensurePlans();
        await t.test('catalog, auth and administrator validation', async () => {
            assert.equal((await request('/api/subscriptions/plans')).data.plans.length, 4);
            assert.equal((await request('/api/subscriptions/mine')).status, 401);
            assert.equal((await request('/api/subscriptions/admin/plans', 'GET', null, token)).status, 403);
            assert.equal((await request('/api/subscriptions/admin/plans/rider-monthly', 'PUT', { name: 'Rider Monthly', price: 299, rideLimit: 2, discountPercent: 0, enabled: true }, adminToken)).status, 200);
            assert.equal((await request('/api/subscriptions/admin/plans/rider-monthly', 'PUT', { price: -1 }, adminToken)).status, 400);
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: { $ne: '' } }, token)).status, 400);
            const savedKey = process.env.RAZORPAY_KEY_SECRET; delete process.env.RAZORPAY_KEY_SECRET;
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: 'rider-monthly' }, token)).status, 503);
            process.env.RAZORPAY_KEY_SECRET = savedKey;
        });
        await t.test('provider order failures can retry without a second payment record', async () => {
            failNextOrder = true;
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: 'passenger-monthly' }, adminToken)).status, 502);
            const retry = await request('/api/subscriptions/checkout', 'POST', { planId: 'passenger-monthly' }, adminToken);
            assert.equal(retry.status, 201);
            assert.equal(await Payment.countDocuments({ subscription: retry.data.subscriptionId }), 1);
        });
        let riderOrder;
        await t.test('server pricing, reusable checkout and signature/ownership checks', async () => {
            const order = await request('/api/subscriptions/checkout', 'POST', { planId: 'rider-monthly', amount: 1, rideLimit: 999 }, token);
            assert.equal(order.status, 201); riderOrder = order.data; assert.equal(order.data.amount, 29900);
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: 'rider-monthly' }, token)).data.orderId, riderOrder.orderId);
            assert.equal((await request('/api/payments/verify', 'POST', { razorpay_order_id: riderOrder.orderId, razorpay_payment_id: 'bad', razorpay_signature: 'bad' }, token)).status, 400);
            assert.equal((await verify(riderOrder, adminToken)).result.status, 404);
            assert.equal(await reserveRide(userId), null);
            const failed = await verify(riderOrder, token, 'failed');
            assert.equal(failed.result.data.status, 'failed');
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: 'rider-monthly' }, token)).data.orderId, riderOrder.orderId);
            const mismatch = await verify(riderOrder, token, 'authorized');
            mismatch.entity.amount = 1;
            assert.equal((await request('/api/payments/verify', 'POST', mismatch.body, token)).status, 400);
            assert.equal(await reserveRide(userId), null);
        });
        await t.test('activation, immutable benefits and replay-safe verification/webhook', async () => {
            await Plan.updateOne({ _id: 'rider-monthly' }, { $set: { rideLimit: 100 } });
            const { result, body, entity } = await verify(riderOrder, token);
            assert.equal(result.data.status, 'captured');
            const sub = await Subscription.findById(riderOrder.subscriptionId); assert.equal(sub.rideLimit, 2);
            const expires = sub.expiresAt.toISOString();
            assert.equal((await request('/api/payments/verify', 'POST', body, token)).data.status, 'captured');
            assert.equal((await webhook(entity, 'evt_capture')).status, 200);
            assert.equal((await (await webhook(entity, 'evt_capture')).json()).duplicate, true);
            assert.equal((await webhook(entity, 'evt_bad', 'wrong')).status, 400);
            assert.equal((await Subscription.findById(sub._id)).expiresAt.toISOString(), expires);
            assert.equal((await request('/api/subscriptions/checkout', 'POST', { planId: 'rider-yearly' }, token)).status, 409);
        });
        let bike, approved;
        await t.test('concurrent ride publication respects the allowance', async () => {
            bike = await Bike.create({ title: 'Test bike', category: 'City', pricing: { hourly: 100, daily: 500, weekly: 2000, monthly: 5000 }, imageUrl: '/test.png', owner: other._id, bikeNumber: 'TEST-MEMBER', model: 'Test', location: 'Pune', status: 'approved' });
            approved = await Booking.create({ user: userId, bike: bike._id, status: 'approved', pricingType: 'daily', duration: 1, totalPrice: 500, licenseNumber: 'TEST', licenseImage: 'test', aadhaarImage: 'test', phoneNumber: '9999999999' });
            const body = { from: 'Pune', to: 'Alandi', date: '2027-01-01', time: '09:30', seats: 1, pricePerSeat: 100 };
            const responses = await Promise.all(Array.from({ length: 7 }, () => request('/api/rides', 'POST', body, token)));
            assert.equal(responses.filter(r => r.status === 201).length, 2);
            assert.equal(responses.filter(r => r.status === 403).length, 5);
            assert.equal(await Ride.countDocuments({ driver: userId }), 2);
            assert.equal((await Subscription.findById(riderOrder.subscriptionId)).ridesUsed, 2);
        });
        await t.test('failed publication returns its reserved credit', async () => {
            await Subscription.updateOne({ _id: riderOrder.subscriptionId }, { $set: { ridesUsed: 1 } });
            const original = Ride.create;
            Ride.create = async () => { throw new Error('Simulated write failure'); };
            try {
                const response = await request('/api/rides', 'POST', { from: 'Pune', to: 'Alandi', date: '2027-01-01', time: '09:30', seats: 1, pricePerSeat: 100 }, token);
                assert.equal(response.status, 500);
                // The HTTP response can arrive just before the finally block's database write.
                await new Promise(resolve => setTimeout(resolve, 50));
                assert.equal((await Subscription.findById(riderOrder.subscriptionId)).ridesUsed, 1);
            } finally { Ride.create = original; }
        });
        let passengerOrder;
        await t.test('passenger discount activates only after capture and is persisted on shared requests', async () => {
            const order = await request('/api/subscriptions/checkout', 'POST', { planId: 'passenger-yearly' }, token);
            assert.equal(order.status, 201); passengerOrder = order.data;
            const auth = await verify(passengerOrder, token, 'authorized'); assert.equal(auth.result.status, 202);
            const { passengerPrice } = require('../services/subscriptions'); assert.equal((await passengerPrice(userId, 100)).totalPrice, 100);
            const ride = await Ride.create({ driver: other._id, bike: bike._id, booking: approved._id, bikeDetails: { model: 'Test', number: 'TEST' }, from: 'Pune', to: 'Alandi', date: '2027-01-01', time: '09:00', seatsTotal: 1, seatsAvailable: 1, pricePerSeat: 100, adminStatus: 'approved' });
            auth.entity.status = 'captured'; assert.equal((await webhook(auth.entity, 'evt_passenger')).status, 200);
            const join = await request(`/api/rides/${ride._id}/request`, 'POST', { seatsRequested: 1, totalPrice: 1 }, token);
            assert.equal(join.status, 201); assert.equal(join.data.request.totalPrice, 85); assert.equal(join.data.request.discountAmount, 15);
            assert.equal((await request('/api/payments/my-payments', 'GET', null, token)).data.length, 2);
        });
        await t.test('rental checkout uses the stored discount, not client amounts', async () => {
            const form = new FormData();
            Object.entries({ bikeId: String(bike._id), pricingType: 'hourly', duration: '2', licenseNumber: 'TEST', phoneNumber: '9999999999', totalPrice: '1' }).forEach(([key, value]) => form.append(key, value));
            const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aRZkAAAAASUVORK5CYII=', 'base64');
            for (const field of ['licenseImage', 'aadhaarImage']) form.append(field, new Blob([png], { type: 'image/png' }), 'test.png');
            const response = await fetch(`${base}/api/bookings`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: form });
            const booking = await response.json(); assert.equal(response.status, 201); uploads.push(booking.licenseImage, booking.aadhaarImage);
            assert.equal(booking.subtotal, 200); assert.equal(booking.discountAmount, 30); assert.equal(booking.totalPrice, 170);
            await Booking.updateOne({ _id: booking._id }, { $set: { status: 'approved' } });
            const order = await request('/api/payments/orders', 'POST', { bookingId: booking._id, amount: 1 }, token);
            assert.equal(order.data.amount, 17000);
            const failed = await verify(order.data, token, 'failed');
            assert.equal(failed.result.data.status, 'failed');
            assert.equal((await webhook(failed.entity, 'evt_rental_failed', undefined, 'payment.failed')).status, 200);
            const retry = await request('/api/payments/orders', 'POST', { bookingId: booking._id }, token);
            assert.equal(retry.data.orderId, order.data.orderId);
            const auth = await verify(order.data, token, 'authorized');
            assert.equal(auth.result.status, 202);
            assert.equal((await request('/api/payments/orders', 'POST', { bookingId: booking._id }, token)).data.status, 'authorized');
            auth.entity.status = 'captured';
            const refreshed = await request(`/api/payments/booking/${booking._id}?refresh=true`, 'GET', null, token);
            assert.equal(refreshed.data.paymentStatus, 'paid');
            assert.equal((await webhook(failed.entity, 'evt_rental_late_failure', undefined, 'payment.failed')).status, 200);
            assert.equal(await Payment.countDocuments({ booking: booking._id }), 1);
            assert.equal((await Booking.findById(booking._id)).paymentStatus, 'paid');
        });
        await t.test('expiry stops discounts and credits, and allows a new term', async () => {
            await Subscription.updateMany({ user: userId }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
            assert.equal(await reserveRide(userId), null);
            assert.equal((await require('../services/subscriptions').passengerPrice(userId, 100)).totalPrice, 100);
            const mine = await request('/api/subscriptions/mine', 'GET', null, token); assert.ok(mine.data.every(sub => sub.status === 'expired'));
            const checkouts = await Promise.all(Array.from({ length: 5 }, () => request('/api/subscriptions/checkout', 'POST', { planId: 'rider-yearly' }, token)));
            assert.equal(checkouts.filter(result => result.status === 201).length, 1);
            const purchase = checkouts.find(result => result.status === 201).data;
            assert.equal(await Payment.countDocuments({ subscription: purchase.subscriptionId }), 1);
        });
    } finally {
        await new Promise(resolve => server.close(resolve));
        await Promise.all(uploads.filter(Boolean).map(path => fs.unlink(path).catch(() => {})));
        assert.match(mongoose.connection.name, /^rbike_subscription_test_[a-f0-9]{16}$/);
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
    }
});
