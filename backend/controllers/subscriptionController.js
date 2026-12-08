const jwt = require('jsonwebtoken');
const Plan = require('../models/SubscriptionPlan');
const Subscription = require('../models/Subscription');
const Payment = require('../models/Payment');
const User = require('../models/User');
const { ALLOWED_PLAN_IDS, ensurePlans } = require('../services/subscriptions');
const { getRazorpayClient, isRazorpayConfigured } = require('../services/razorpayClient');
const { toPaise } = require('../services/paymentSecurity');
const { refreshOrderStatus } = require('../services/razorpayPayments');

function isOwnerAccount(user) {
    return Boolean(user && (user.accountType === 'owner' || ['pending', 'approved'].includes(user.ownerStatus)));
}

async function resolveOptionalUser(req) {
    if (req.user) return req.user;
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
    try {
        const decoded = jwt.verify(authHeader.split(' ')[1], process.env.JWT_SECRET);
        return await User.findById(decoded.id).select('-password');
    } catch {
        return null;
    }
}

exports.plans = async (req, res) => {
    await ensurePlans();
    const user = await resolveOptionalUser(req);
    const paymentConfigured = isRazorpayConfigured();
    const isAdmin = user?.role === 'admin';
    const filter = { _id: { $in: ALLOWED_PLAN_IDS }, ...(isAdmin ? {} : { enabled: true }) };
    if (user && !isAdmin) {
        filter.audience = isOwnerAccount(user) ? 'owner' : 'rider';
    }
    const plans = await Plan.find(filter).sort({ audience: 1, price: 1 });
    res.set('Cache-Control', 'no-store').json({
        plans,
        roleAudience: isAdmin ? 'all' : user ? (isOwnerAccount(user) ? 'owner' : 'rider') : 'all',
        paymentConfigured,
        paymentMode: paymentConfigured ? (process.env.RAZORPAY_KEY_ID.trim().startsWith('rzp_test_') ? 'test' : 'live') : 'unconfigured'
    });
};

exports.mine = async (req, res) => {
    const now = new Date();
    const subscriptions = await Subscription.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(50);
    res.json(subscriptions.map(sub => ({
        ...sub.toObject(),
        status: sub.status === 'active' && sub.expiresAt && sub.expiresAt <= now ? 'expired' : sub.status,
        ridesRemaining: Math.max(0, sub.rideLimit - sub.ridesUsed)
    })));
};

exports.updatePlan = async (req, res) => {
    const { name, price, rideLimit, discountPercent, enabled } = req.body;
    if (typeof name !== 'string' || !name.trim() || name.length > 80 || !Number.isFinite(price) || price < 1 || price > 100000 || !Number.isSafeInteger(rideLimit) || rideLimit < 0 || rideLimit > 100000 || !Number.isFinite(discountPercent) || discountPercent < 0 || discountPercent > 50 || typeof enabled !== 'boolean') {
        return res.status(400).json({ message: 'Provide a name, price (1–100000), whole ride allowance, discount (0–50%) and enabled flag.' });
    }
    await ensurePlans();
    if (!ALLOWED_PLAN_IDS.includes(req.params.id)) return res.status(404).json({ message: 'Plan not found.' });
    const plan = await Plan.findById(req.params.id);
    if (!plan) return res.status(404).json({ message: 'Plan not found.' });
    if ((plan.audience === 'rider' || plan.audience === 'owner') && rideLimit < 1) {
        return res.status(400).json({ message: 'Publishing plans need at least one publishing credit.' });
    }
    Object.assign(plan, {
        name: name.trim(),
        price: Math.round(price * 100) / 100,
        rideLimit: plan.audience === 'rider' || plan.audience === 'owner' ? rideLimit : 0,
        discountPercent: plan.audience === 'passenger' ? discountPercent : 0,
        enabled
    });
    await plan.save();
    res.json(plan);
};

exports.checkout = async (req, res) => {
    if (!isRazorpayConfigured()) return res.status(503).json({ message: 'Membership payments will be available once Razorpay credentials are configured.' });
    await ensurePlans();
    if (typeof req.body?.planId !== 'string' || !ALLOWED_PLAN_IDS.includes(req.body.planId)) {
        return res.status(400).json({ message: 'Select an available User or Bike Owner membership plan.' });
    }
    const plan = await Plan.findOne({ _id: req.body.planId, enabled: true });
    if (!plan) return res.status(404).json({ message: 'Plan is unavailable.' });

    if (req.user.role !== 'admin') {
        const expectedAudience = isOwnerAccount(req.user) ? 'owner' : 'rider';
        if (plan.audience !== expectedAudience) {
            return res.status(403).json({
                message: expectedAudience === 'owner'
                    ? 'Bike Owner accounts can subscribe to Bike Owner Monthly or Yearly plans.'
                    : 'User accounts can subscribe to User Monthly or Yearly plans.'
            });
        }
    }

    const now = new Date();
    // Close expired active memberships and retired legacy plan holds so users can subscribe to current plans while keeping history intact.
    await Subscription.updateMany(
        {
            user: req.user._id,
            audience: plan.audience,
            open: true,
            $or: [
                { status: 'active', expiresAt: { $lte: now } },
                { planId: { $nin: ALLOWED_PLAN_IDS } }
            ]
        },
        { $set: { open: false } }
    );

    let sub = await Subscription.findOne({ user: req.user._id, audience: plan.audience, open: true });
    if (sub?.status === 'active') return res.status(409).json({ message: 'Your membership is active. Renew after it expires.' });
    if (sub && sub.planId !== plan._id) {
        return res.status(409).json({ message: 'You have a pending checkout for another plan. Complete it before choosing a different plan.' });
    }
    if (!sub) {
        try {
            sub = await Subscription.create({
                user: req.user._id,
                planId: plan._id,
                name: plan.name,
                audience: plan.audience,
                period: plan.period,
                price: plan.price,
                rideLimit: plan.rideLimit,
                discountPercent: plan.discountPercent
            });
        } catch (error) {
            if (error.code === 11000) return res.status(409).json({ message: 'Checkout already in progress. Please retry.' });
            throw error;
        }
    }
    let payment = await Payment.findOne({ subscription: sub._id });
    if (payment?.status === 'captured' || payment?.orderId) {
        try {
            const status = await refreshOrderStatus(payment);
            if (status === 'refunded') return res.status(409).json({ message: 'This payment was refunded. Contact support before paying again.' });
            return res.json(response(payment, sub, status));
        } catch (error) {
            console.error('Razorpay membership payment lookup failed:', error.name);
            return res.status(502).json({ message: 'Could not check the existing Razorpay order. Please retry.' });
        }
    }
    if (payment) {
        payment = await Payment.findOneAndUpdate({ _id: payment._id, status: 'failed', orderId: { $exists: false } }, { $set: { status: 'creating', active: true } }, { returnDocument: 'after' });
        if (!payment) return res.status(409).json({ message: 'Order creation is in progress. Please retry shortly.' });
    } else {
        try {
            payment = await Payment.create({ subscription: sub._id, user: req.user._id, amount: toPaise(sub.price) });
        } catch (error) {
            if (error.code === 11000) return res.status(409).json({ message: 'Order creation is in progress. Please retry shortly.' });
            throw error;
        }
    }
    try {
        const order = await getRazorpayClient().orders.create({ amount: payment.amount, currency: 'INR', receipt: `sub-${sub._id}`, notes: { subscriptionId: String(sub._id), userId: String(req.user._id) } });
        payment.orderId = order.id;
        payment.status = 'created';
        await payment.save();
        res.status(201).json(response(payment, sub));
    } catch (error) {
        payment.status = 'failed'; payment.active = false; await payment.save();
        res.status(502).json({ message: 'Could not create the Razorpay order. Please retry.' });
    }
};

function response(payment, sub, status = payment.status) {
    return { orderId: payment.orderId, amount: payment.amount, currency: payment.currency, keyId: process.env.RAZORPAY_KEY_ID, subscriptionId: sub._id, name: sub.name, status };
}
