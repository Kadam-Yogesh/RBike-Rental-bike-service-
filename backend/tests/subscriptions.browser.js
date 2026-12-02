// Browser regression check for membership display and the client Razorpay endpoints.
// All API responses and the Razorpay widget are simulated; no payment is made.
const assert = require('node:assert/strict');
const { chromium } = require('../../mobile/node_modules/@playwright/test');
const express = require('express');
const path = require('node:path');
const os = require('node:os');

(async () => {
    const app = express();
    app.use(express.static(path.join(__dirname, '../../frontend')));
    const server = app.listen(0, '127.0.0.1');
    await new Promise(resolve => server.once('listening', resolve));
    const origin = `http://127.0.0.1:${server.address().port}`;
    const browser = await chromium.launch({ channel: 'msedge', headless: true });
    try {
        const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
        const errors = []; page.on('pageerror', error => errors.push(error.message));
        const plans = [
            { _id: 'rider-monthly', name: 'Rider Monthly', audience: 'rider', period: 'monthly', price: 299, rideLimit: 30, discountPercent: 0, enabled: true },
            { _id: 'rider-yearly', name: 'Rider Yearly', audience: 'rider', period: 'yearly', price: 2999, rideLimit: 360, discountPercent: 0, enabled: true },
            { _id: 'passenger-monthly', name: 'Passenger Monthly', audience: 'passenger', period: 'monthly', price: 199, rideLimit: 0, discountPercent: 10, enabled: true },
            { _id: 'passenger-yearly', name: 'Passenger Yearly', audience: 'passenger', period: 'yearly', price: 1999, rideLimit: 0, discountPercent: 15, enabled: true }
        ];
        let memberships = []; let saves = 0; let verifications = 0;
        await page.route('**/api/mobile/me', route => route.fulfill({ json: { role: 'admin', accountType: 'user', fullname: 'Browser Test' } }));
        await page.route('**/api/subscriptions/**', async route => {
            const request = route.request(); const url = new URL(request.url());
            let data;
            if (url.pathname.endsWith('/mine')) data = memberships;
            else if (url.pathname.endsWith('/checkout')) {
                const plan = plans.find(item => item._id === request.postDataJSON().planId);
                assert.ok(plan); data = { keyId: 'rzp_test_simulated', orderId: `order_${plan._id}`, amount: plan.price * 100, currency: 'INR', name: plan.name };
            } else if (request.method() === 'PUT') {
                const plan = plans.find(item => url.pathname.endsWith(item._id));
                assert.ok(plan); Object.assign(plan, request.postDataJSON()); saves++; data = plan;
            } else data = { plans, paymentConfigured: true };
            await route.fulfill({ json: data });
        });
        await page.route('**/api/payments/verify', async route => {
            const result = route.request().postDataJSON(); assert.match(result.razorpay_order_id, /^order_/); verifications++;
            const plan = plans.find(item => `order_${item._id}` === result.razorpay_order_id);
            memberships = [{ ...plan, _id: 'sub_simulated', planId: plan._id, status: 'active', ridesRemaining: 30, expiresAt: '2027-01-01' }];
            await route.fulfill({ json: { status: 'captured' } });
        });
        await page.route('https://checkout.razorpay.com/**', route => route.fulfill({ contentType: 'application/javascript', body: '' }));
        await page.addInitScript(() => {
            localStorage.setItem('user', JSON.stringify({ fullname: 'Browser Test', email: 'test@example.invalid', role: 'admin', token: 'simulated' }));
            window.Razorpay = class { constructor(options) { this.options = options; } on() {} open() { this.options.handler({ razorpay_order_id: this.options.order_id, razorpay_payment_id: 'pay_simulated', razorpay_signature: 'simulated' }); } };
        });
        await page.goto(`${origin}/subscriptions.html`);
        await page.waitForTimeout(1000);
        if (!await page.getByRole('heading', { name: 'User Monthly', exact: true }).count()) console.log('Membership page diagnostics:', page.url(), await page.locator('body').innerText(), errors);
        await page.getByRole('heading', { name: 'User Monthly', exact: true }).waitFor({ timeout: 5000 });
        await page.getByRole('heading', { name: 'User Yearly', exact: true }).waitFor();
        await page.getByRole('heading', { name: 'Passenger Monthly', exact: true }).waitFor();
        await page.getByRole('heading', { name: 'Passenger Yearly', exact: true }).waitFor();
        assert.match(await page.locator('#plans').innerText(), /15%/);
        await page.screenshot({ path: path.join(os.tmpdir(), 'rbike-memberships-desktop.png'), fullPage: true });
        await page.setViewportSize({ width: 390, height: 844 });
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false);
        const payButton = await page.getByRole('button', { name: 'Pay with Razorpay' }).first().boundingBox();
        assert.ok(payButton.height >= 44);
        await page.screenshot({ path: path.join(os.tmpdir(), 'rbike-memberships-mobile.png'), fullPage: true });
        const form = page.locator('#admin-list form').first(); await form.locator('[name=price]').fill('349'); await form.getByRole('button', { name: 'Save plan' }).click();
        await page.getByRole('status').filter({ hasText: 'Plan saved' }).waitFor(); assert.equal(saves, 1); assert.equal(plans[0].price, 349);
        await page.getByRole('button', { name: 'Pay with Razorpay' }).first().click();
        await page.getByRole('status').filter({ hasText: 'Payment verified' }).waitFor();
        await page.getByRole('button', { name: 'Membership active' }).first().waitFor();
        assert.equal(verifications, 1); assert.match(await page.locator('#my-memberships').innerText(), /30 of 30/);
        assert.deepEqual(errors, []);
        console.log('Browser checks passed: four plans, desktop/mobile layout, admin plan save, Razorpay order/verify endpoints and membership activation.');
    } finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
})().catch(error => { console.error(error); process.exitCode = 1; });
