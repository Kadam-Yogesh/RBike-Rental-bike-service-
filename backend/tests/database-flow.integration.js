// Run explicitly against the configured local database and running API:
// node --test backend/tests/database-flow.integration.js
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
require('dotenv').config({ path: require('node:path').join(__dirname, '../.env'), quiet: true });
const mongoose = require('mongoose');
const User = require('../models/User');
const Bike = require('../models/Bike');
const AuditLog = require('../models/AuditLog');

test('database flow: register, login, apply, approve owner, submit and publish bike', async () => {
    assert.ok(process.env.MONGO_URI, 'Configure the local database first');
    const base = 'http://127.0.0.1:5000';
    const suffix = randomUUID();
    const email = `integration-${suffix}@example.com`;
    const phone = `9${String(Date.now()).slice(-9)}`;
    const password = `Test-${suffix}`;
    let ownerId, adminId, bikeId;
    async function request(path, method = 'GET', body, token) {
        const response = await fetch(base + path, { method, headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
        return { status: response.status, data: await response.json() };
    }
    await mongoose.connect(process.env.MONGO_URI);
    try {
        const registered = await request('/api/auth/register', 'POST', { fullname: 'Integration Owner', email, phone, password, termsAccepted: true });
        assert.equal(registered.status, 201);
        ownerId = registered.data._id;
        assert.ok(await User.exists({ _id: ownerId, email }));
        const login = await request('/api/auth/login', 'POST', { email, password });
        assert.equal(login.status, 200);
        const token = login.data.token;
        assert.equal((await request('/api/mobile/owner/application', 'POST', { businessName: 'Integration Bikes', city: 'Pune' }, token)).status, 201);
        const admin = await User.create({ fullname: 'Temporary Integration Admin', email: `admin-${suffix}@example.com`, phone: `8${phone.slice(1)}`, password, role: 'admin' });
        adminId = admin._id;
        const adminLogin = await request('/api/auth/login', 'POST', { email: admin.email, password });
        assert.equal(adminLogin.status, 200);
        const adminToken = adminLogin.data.token;
        assert.equal((await request(`/api/mobile/admin/owner-applications/${ownerId}`, 'PUT', { decision: 'approved' }, adminToken)).status, 200);
        const submitted = await request('/api/bikes/add', 'POST', {
            title: 'Integration bike', bikeNumber: `TEST-${suffix}`, model: 'Test model', category: 'City', location: 'Pune',
            imageUrl: 'https://example.com/test-bike.png', pricing: { hourly: 50, daily: 299, weekly: 1500, monthly: 5000 },
            details: { brand: 'Test', year: 2025, odometer: 1200, description: 'Temporary integration listing', fuel: 'Petrol', transmission: 'Automatic' },
            rentalPolicy: { deposit: 1000, kilometres: 100, extraKm: 5, lateCharge: 200 }, pickup: { city: 'Pune', hours: '09:00–18:00' }
        }, token);
        assert.equal(submitted.status, 201);
        bikeId = submitted.data.bike._id;
        const saved = await Bike.findById(bikeId);
        assert.equal(saved.details.odometer, 1200);
        assert.equal(saved.rentalPolicy.deposit, 1000);
        assert.equal(saved.pickup.city, 'Pune');
        const before = await request('/api/bikes');
        assert.ok(!before.data.some(b => b._id === bikeId));
        assert.equal((await request(`/api/admin/bikes/${bikeId}/approve`, 'PUT', {}, adminToken)).status, 200);
        const after = await request('/api/bikes');
        assert.equal(after.data.find(b => b._id === bikeId).rentalPolicy.extraKm, 5);
        const overview = await request('/api/mobile/owner/overview', 'GET', undefined, token);
        assert.equal(overview.status, 200);
        assert.ok(overview.data.bikes.some(b => b._id === bikeId));
    } finally {
        // Remove only records created by this explicit test.
        if (bikeId) await Bike.deleteOne({ _id: bikeId, bikeNumber: `TEST-${suffix}` });
        if (adminId) await AuditLog.deleteMany({ actor: adminId });
        if (ownerId) await User.deleteOne({ _id: ownerId, email });
        if (adminId) await User.deleteOne({ _id: adminId, email: `admin-${suffix}@example.com` });
        await mongoose.disconnect();
    }
});
