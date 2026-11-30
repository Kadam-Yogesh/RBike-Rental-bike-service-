// Run with: node --test backend/tests/portal.browser.js (requires mobile dev dependencies and Chrome).
const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const express = require('express');
const { chromium } = require('../../mobile/node_modules/@playwright/test');
let browser, server, origin;
before(async () => {
    const app = express(); app.use(express.static(path.join(__dirname, '../../frontend')));
    server = app.listen(0, '127.0.0.1'); await new Promise(resolve => server.once('listening', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
    browser = await chromium.launch({ headless: true, channel: 'chrome' });
});
after(async () => { if (browser) await browser.close(); if (server) await new Promise(resolve => server.close(resolve)); });
async function newPage(t, width = 390) {
    const page = await browser.newPage({ viewport: { width, height: 900 } });
    page.setDefaultTimeout(8000);
    const errors = []; page.on('pageerror', error => errors.push(error.message));
    await page.route('https://fonts.googleapis.com/**', route => route.abort());
    t.after(async () => { await page.close(); assert.deepEqual(errors, []); });
    return page;
}
async function noOverflow(page) {
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
}
test('welcome and auth show three accessible portal choices on desktop and mobile', async t => {
    for (const width of [390, 1440]) {
        const page = await newPage(t, width);
        await page.goto(`${origin}/index.html`);
        assert.equal(await page.locator('.role-card').count(), 3); await noOverflow(page);
        await page.locator('.role-owner').click();
        await page.locator('#register-form.active').waitFor();
        assert.equal(await page.locator('[data-portal="owner"]').getAttribute('aria-pressed'), 'true');
        await noOverflow(page);
        await page.goto(`${origin}/auth.html`);
        assert.equal(await page.locator('[data-portal]').count(), 3);
        assert.equal(await page.locator('#auth-workspace').isVisible(), false);
        await page.locator('[data-portal="admin"]').click();
        assert.equal(await page.locator('#register-form').isVisible(), false);
        assert.equal(await page.locator('#auth-tabs').isVisible(), false);
        assert.equal(await page.locator('#admin-help').isVisible(), true);
        await noOverflow(page);
    }
});
for (const portal of ['user', 'owner', 'admin']) {
    test(`${portal}: register where available, login through selected portal and open dedicated dashboard`, async t => {
        const page = await newPage(t);
        const user = { _id: 'person-1', fullname: 'Test Person', email: 'person@example.com', role: portal === 'admin' ? 'admin' : 'user', accountType: portal === 'owner' ? 'owner' : 'user', ownerStatus: 'none', token: 'test-token' };
        await page.route('**/api/**', async route => {
            const url = new URL(route.request().url());
            let data = [];
            if (url.pathname === '/api/auth/register') { assert.equal(route.request().postDataJSON().accountType, portal); data = user; }
            if (url.pathname === '/api/auth/login') { assert.equal(route.request().postDataJSON().portal, portal); data = user; }
            if (url.pathname === '/api/mobile/me') data = user;
            if (url.pathname === '/api/account/owner') data = { bikes: [], bookings: [] };
            if (url.pathname === '/api/admin/stats') data = { users: 12, bikes: 3, revenue: 0 };
            if (url.pathname.startsWith('/api/rides/')) data = { rides: [], requests: [] };
            await route.fulfill({ json: data });
        });
        await page.goto(`${origin}/auth.html?role=${portal}&mode=register`);
        if (portal !== 'admin') {
            assert.equal(await page.locator('#registration-terms').getAttribute('href'), portal === 'owner' ? 'terms-owner.html' : 'terms-user.html');
            for (const [id, value] of Object.entries({ 'reg-name': 'Test Person', 'reg-email': 'person@example.com', 'reg-phone': '9876543210', 'reg-password': 'password123' })) await page.locator(`#${id}`).fill(value);
            await page.locator('#terms-checkbox').check(); await page.locator('#register-form button').click();
            await page.locator('#login-form.active').waitFor();
            assert.equal(await page.locator('#login-identifier').inputValue(), 'person@example.com');
        } else await page.locator('#login-identifier').fill('person@example.com');
        await page.locator('#login-password').fill('password123'); await page.locator('#login-form button').click();
        await page.waitForURL(`**/${portal === 'user' ? 'dashboard' : portal === 'owner' ? 'partner' : 'admin'}.html`);
        if (portal === 'user') { assert.equal(await page.getByText('+ Add My Bike').count(), 0); await page.locator('#dashboard-bike-grid .empty-state').waitFor(); }
        if (portal === 'owner') { await page.getByText('Start your application', { exact: true }).waitFor(); assert.equal(await page.locator('#add-bike-action').isVisible(), false); }
        if (portal === 'admin') { await page.locator('.sidebar-toggle-btn').click(); await page.getByRole('button', { name: 'Owner Applications', exact: true }).click(); await page.getByText('All caught up. No owner applications awaiting review.').waitFor(); }
        await noOverflow(page);
    });
}
test('owner workspace tracks pending and approved application states', async t => {
    for (const ownerStatus of ['pending', 'approved']) {
        const page = await newPage(t);
        const user = { _id: 'owner-1', fullname: 'Bike Partner', role: 'user', accountType: 'owner', ownerStatus, token: 'test' };
        await page.addInitScript(value => localStorage.setItem('user', JSON.stringify(value)), user);
        await page.route('**/api/mobile/me', route => route.fulfill({ json: user }));
        await page.route('**/api/account/owner', route => route.fulfill({ json: { bikes: [], bookings: [] } }));
        await page.goto(`${origin}/partner.html`); await page.locator('#owner-bike-count').getByText('0', { exact: true }).waitFor();
        assert.equal(await page.locator('#add-bike-action').isVisible(), ownerStatus === 'approved');
        assert.equal(await page.locator('#application').isVisible(), false);
        if (ownerStatus === 'pending') await page.getByText('Under review', { exact: true }).waitFor();
        await noOverflow(page);
    }
});
test('login rejection is shown inline without persisting a session', async t => {
    const page = await newPage(t);
    await page.route('**/api/auth/login', route => route.fulfill({ status: 403, json: { message: 'This account belongs to the user portal.' } }));
    await page.goto(`${origin}/auth.html?role=admin`);
    await page.locator('#login-identifier').fill('person@example.com'); await page.locator('#login-password').fill('password123'); await page.locator('#login-form button').click();
    await page.getByText('This account belongs to the user portal.').waitFor();
    assert.equal(await page.evaluate(() => localStorage.getItem('user')), null);
});

test('owner submits an application and sees review status with listing actions gated', async t => {
    const page = await newPage(t);
    const user = { fullname: 'New Owner', accountType: 'owner', role: 'user', ownerStatus: 'none', token: 'test' };
    await page.addInitScript(value => localStorage.setItem('user', JSON.stringify(value)), user);
    await page.route('**/api/mobile/me', route => route.fulfill({ json: user }));
    await page.route('**/api/account/owner', route => route.fulfill({ json: { bikes: [], bookings: [] } }));
    await page.route('**/api/mobile/owner/application', async route => {
        assert.equal(route.request().postDataJSON().city, 'Pune'); user.ownerStatus = 'pending';
        await route.fulfill({ status: 201, json: { ownerStatus: 'pending' } });
    });
    await page.goto(`${origin}/partner.html`);
    await page.locator('[name="businessName"]').fill('City Bikes'); await page.locator('[name="city"]').fill('Pune');
    await page.locator('#application button').click(); await page.getByText('Under review', { exact: true }).waitFor();
    assert.equal(await page.locator('#application').isVisible(), false);
    assert.equal(await page.locator('#add-bike-action').isVisible(), false);
});

test('admin approves an owner in the admin workspace and clears the reviewed application', async t => {
    const page = await newPage(t, 1440);
    await page.addInitScript(() => localStorage.setItem('user', JSON.stringify({ role: 'admin', token: 'test' })));
    let approved = false;
    await page.route('**/api/**', async route => {
        const url = new URL(route.request().url());
        if (url.pathname.endsWith('/owner-applications/owner-1')) {
            assert.equal(route.request().method(), 'PUT'); assert.equal(route.request().postDataJSON().decision, 'approved'); approved = true;
            await route.fulfill({ json: { message: 'Owner application approved.' } }); return;
        }
        const data = url.pathname.endsWith('/owner-applications') ? approved ? [] : [{ _id: 'owner-1', fullname: 'City Bikes Owner', email: 'owner@example.com', ownerApplication: { businessName: 'City Bikes', city: 'Pune' } }] : url.pathname.endsWith('/stats') ? { users: 1, bikes: 0 } : [];
        await route.fulfill({ json: data });
    });
    await page.goto(`${origin}/admin.html`);
    await page.getByRole('button', { name: 'Owner Applications', exact: true }).click();
    await page.getByRole('button', { name: 'Approve owner', exact: true }).click();
    await page.getByText('All caught up. No owner applications awaiting review.').waitFor();
    assert.equal(approved, true);
});
