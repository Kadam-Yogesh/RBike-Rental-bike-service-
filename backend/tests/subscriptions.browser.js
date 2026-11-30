// Run against the local server: node backend/tests/subscriptions.browser.js
// Checkout and account responses are simulated; this makes no purchases or account changes.
const assert = require('node:assert/strict');
const { chromium } = require('../../mobile/node_modules/@playwright/test');
const path = require('node:path');
const os = require('node:os');
const origin = process.env.BROWSER_TEST_ORIGIN || 'http://localhost:5000';
(async () => {
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        await page.goto(`${origin}/subscriptions.html`);
        await page.getByRole('heading', { name: 'Rider Monthly', exact: true }).waitFor();
        await page.selectOption('#audience', 'passenger'); await page.selectOption('#period', 'yearly');
        await page.getByRole('heading', { name: 'Passenger Yearly', exact: true }).waitFor();
        assert.match(await page.locator('#plans').innerText(), /15%/);
        await page.screenshot({ path: path.join(os.tmpdir(), 'rbike-memberships-desktop.png'), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        const brand = await page.locator('.membership-nav > a').boundingBox();
        const nav = await page.locator('.membership-nav nav').boundingBox(); assert.ok(nav.x >= brand.x + brand.width);
        await page.screenshot({ path: path.join(os.tmpdir(), 'rbike-memberships-mobile.png'), fullPage: true });
        const plan = { _id: 'rider-monthly', name: 'Rider Monthly', audience: 'rider', period: 'monthly', price: 299, rideLimit: 30, discountPercent: 0, enabled: true };
        let memberships = []; let saves = 0; let verifications = 0;
        await page.route('**/api/subscriptions/**', async route => {
            const request = route.request(); const url = new URL(request.url());
            let data;
            if (url.pathname.endsWith('/mine')) data = memberships;
            else if (url.pathname.endsWith('/checkout')) { assert.equal(request.postDataJSON().planId, plan._id); data = { keyId: 'rzp_test_simulated', orderId: 'order_simulated', amount: 29900, currency: 'INR', name: plan.name }; }
            else if (request.method() === 'PUT') { Object.assign(plan, request.postDataJSON()); saves++; data = plan; }
            else data = { plans: [plan], paymentConfigured: true };
            await route.fulfill({ json: data });
        });
        await page.route('**/api/payments/verify', async route => {
            assert.equal(route.request().postDataJSON().razorpay_order_id, 'order_simulated'); verifications++;
            memberships = [{ ...plan, _id: 'sub_simulated', planId: plan._id, status: 'active', ridesRemaining: 30, expiresAt: '2027-01-01' }];
            await route.fulfill({ json: { status: 'captured' } });
        });
        await page.route('https://checkout.razorpay.com/**', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
        await page.addInitScript(() => {
            localStorage.setItem('user', JSON.stringify({ fullname: 'Browser Test', email: 'test@example.invalid', role: 'admin', token: 'simulated' }));
            window.Razorpay = class { constructor(options) { this.options = options; } on() {} open() { this.options.handler({ razorpay_order_id: this.options.order_id, razorpay_payment_id: 'pay_simulated', razorpay_signature: 'simulated' }); } };
        });
        await page.reload(); await page.getByRole('heading', { name: 'Manage membership plans' }).waitFor();
        const form = page.locator('#admin-list form'); await form.locator('[name=price]').fill('349'); await form.getByRole('button', { name: 'Save plan' }).click();
        await page.getByRole('status').filter({ hasText: 'Plan saved' }).waitFor(); assert.equal(saves, 1); assert.equal(plan.price, 349);
        await page.getByRole('button', { name: 'Subscribe securely' }).click();
        await page.getByRole('status').filter({ hasText: 'Payment verified' }).waitFor();
        await page.getByRole('button', { name: 'Membership active' }).waitFor();
        assert.equal(verifications, 1); assert.match(await page.locator('#my-memberships').innerText(), /30 of 30/);
        assert.deepEqual(errors, []); console.log('Browser checks passed: desktop, mobile, plan selection, admin save, simulated checkout and membership activation.');
    } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
