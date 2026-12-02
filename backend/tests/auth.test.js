const { test } = require('node:test');
const assert = require('node:assert/strict');
const User = require('../models/User');
const { register, login } = require('../controllers/authController');

const details = { fullname: 'Test Rider', email: 'rider@example.com', phone: '9876543210', password: 'password123', termsAccepted: true };
function response() {
    return { code: 200, status(code) { this.code = code; return this; }, json(body) { this.body = body; return this; } };
}

test('user email validation accepts demo addresses and requires a domain suffix', async () => {
    for (const email of ['partner@rbike.demo', 'partner2@rbike.demo', 'rider@rbike.demo', 'rider@example.co.in']) {
        await new User({ ...details, email }).validate();
    }

    for (const email of ['partner@rbike', 'partner@rbike.d']) {
        await assert.rejects(new User({ ...details, email }).validate(), error => error.errors?.email?.kind === 'regexp');
    }
});

for (const accountType of [undefined, 'user', 'owner']) {
    test(`registration persists ${accountType || 'default user'} without granting owner or admin access`, async t => {
        const originalSecret = process.env.JWT_SECRET;
        process.env.JWT_SECRET = 'auth-test-secret';
        t.after(() => { if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret; });
        t.mock.method(User, 'findOne', async () => null);
        let saved;
        t.mock.method(User, 'create', async data => {
            saved = new User(data);
            assert.equal(saved.validateSync(), undefined);
            return saved;
        });
        const res = response();
        await register({ body: { ...details, ...(accountType ? { accountType } : {}), role: 'admin', ownerStatus: 'approved' } }, res);
        assert.equal(res.code, 201);
        assert.equal(saved.accountType, accountType || 'user');
        assert.equal(saved.role, 'user');
        assert.equal(saved.ownerStatus, 'none');
        assert.equal(res.body.accountType, accountType || 'user');
        assert.ok(res.body.token);
    });
}

test('registration rejects invalid account types before database access', async t => {
    t.mock.method(User, 'findOne', () => assert.fail('Invalid account type reached database'));
    for (const accountType of ['admin', '', null, {}, ['owner']]) {
        const res = response();
        await register({ body: { ...details, accountType } }, res);
        assert.equal(res.code, 400);
    }
});

test('login returns the saved account type and defaults legacy accounts to user', async t => {
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'auth-test-secret';
    t.after(() => { if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret; });
    let accountType = 'owner';
    t.mock.method(User, 'findOne', async () => ({ _id: 'test-id', role: 'user', accountType, comparePassword: async () => true }));
    for (const expected of ['owner', 'user']) {
        const res = response();
        await login({ body: { email: details.email, password: details.password } }, res);
        assert.equal(res.code, 200);
        assert.equal(res.body.accountType, expected);
        assert.equal(res.body.ownerStatus, 'none');
        accountType = undefined;
    }
});

test('each login portal accepts only its own account type and issues no token on mismatch', async t => {
    const originalSecret = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'auth-test-secret';
    t.after(() => { if (originalSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = originalSecret; });
    let account;
    t.mock.method(User, 'findOne', async query => {
        assert.deepEqual(query, { email: details.email });
        return { _id: 'test-id', comparePassword: async () => true, ...account };
    });
    for (const [expected, data] of [
        ['user', { role: 'user' }],
        ['user', { role: 'user', accountType: 'user' }],
        ['owner', { role: 'user', accountType: 'owner', ownerStatus: 'none' }],
        ['owner', { role: 'user', accountType: 'user', ownerStatus: 'pending' }],
        ['owner', { role: 'user', ownerStatus: 'approved' }],
        ['admin', { role: 'admin', accountType: 'owner' }]
    ]) {
        account = data;
        for (const portal of ['user', 'owner', 'admin']) {
            const res = response();
            await login({ body: { email: ' RIDER@EXAMPLE.COM ', password: details.password, portal } }, res);
            assert.equal(res.code, portal === expected ? 200 : 403);
            assert.equal(Boolean(res.body.token), portal === expected);
        }
    }
});

test('invalid portal and missing password fail before database access', async t => {
    t.mock.method(User, 'findOne', () => assert.fail('Invalid login reached database'));
    for (const body of [{ portal: 'root', password: details.password }, { portal: 'user' }, { portal: {} }]) {
        const res = response();
        await login({ body: { email: details.email, ...body } }, res);
        assert.equal(res.code, 400);
    }
});

test('wrong credentials never issue a token, including in the admin portal', async t => {
    t.mock.method(User, 'findOne', async () => ({ role: 'admin', comparePassword: async () => false }));
    const res = response();
    await login({ body: { email: details.email, password: 'incorrect', portal: 'admin' } }, res);
    assert.equal(res.code, 401);
    assert.equal(res.body.token, undefined);
});
