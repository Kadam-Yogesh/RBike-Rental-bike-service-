const Subscription = require('../models/Subscription');
const Plan = require('../models/SubscriptionPlan');

const ALLOWED_PLAN_IDS = ['rider-monthly', 'rider-yearly', 'owner-monthly', 'owner-yearly'];

const defaults = [
    { _id: 'rider-monthly', name: 'User Monthly', audience: 'rider', period: 'monthly', price: 299, rideLimit: 30, discountPercent: 0, enabled: true },
    { _id: 'rider-yearly', name: 'User Yearly', audience: 'rider', period: 'yearly', price: 2999, rideLimit: 360, discountPercent: 0, enabled: true },
    { _id: 'owner-monthly', name: 'Bike Owner Monthly', audience: 'owner', period: 'monthly', price: 299, rideLimit: 30, discountPercent: 0, enabled: true },
    { _id: 'owner-yearly', name: 'Bike Owner Yearly', audience: 'owner', period: 'yearly', price: 2999, rideLimit: 360, discountPercent: 0, enabled: true }
];

async function ensurePlans() {
    await Plan.bulkWrite([
        ...defaults.map(plan => ({ updateOne: { filter: { _id: plan._id }, update: { $setOnInsert: plan }, upsert: true } })),
        { updateMany: { filter: { _id: { $nin: ALLOWED_PLAN_IDS } }, update: { $set: { enabled: false } } } }
    ]);
}

function expiryDate(start, period) {
    const end = new Date(start);
    const day = end.getUTCDate();
    end.setUTCDate(1);
    if (period === 'yearly') end.setUTCFullYear(end.getUTCFullYear() + 1);
    else end.setUTCMonth(end.getUTCMonth() + 1);
    const lastDay = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0)).getUTCDate();
    end.setUTCDate(Math.min(day, lastDay));
    return end;
}

function activeFilter(user, audience, now = new Date()) {
    return { user, audience, status: 'active', startsAt: { $lte: now }, expiresAt: { $gt: now } };
}

function discountedPrice(amount, subscription) {
    const subtotal = Math.round(amount * 100);
    if (!Number.isSafeInteger(subtotal) || subtotal < 0) throw new Error('Invalid fare.');
    const discountPercent = subscription?.discountPercent || 0;
    const discount = Math.round(subtotal * discountPercent / 100);
    return { subtotal: subtotal / 100, discountAmount: discount / 100, discountPercent, totalPrice: (subtotal - discount) / 100, subscription: subscription?._id };
}

async function passengerPrice(user, amount) {
    return discountedPrice(amount, await Subscription.findOne(activeFilter(user, 'passenger')));
}

async function reserveRide(user) {
    const now = new Date();
    return Subscription.findOneAndUpdate(
        {
            user,
            audience: { $in: ['rider', 'owner'] },
            status: 'active',
            startsAt: { $lte: now },
            expiresAt: { $gt: now },
            $expr: { $lt: ['$ridesUsed', '$rideLimit'] }
        },
        { $inc: { ridesUsed: 1 } },
        { returnDocument: 'after' }
    );
}

async function activateSubscription(payment, providerPayment) {
    const startsAt = new Date((providerPayment.created_at || Math.floor(Date.now() / 1000)) * 1000);
    const sub = await Subscription.findById(payment.subscription);
    if (!sub) throw new Error('Subscription not found.');
    await Subscription.updateOne({ _id: sub._id, status: 'pending' }, { $set: { status: 'active', startsAt, expiresAt: expiryDate(startsAt, sub.period) } });
}

module.exports = { ALLOWED_PLAN_IDS, ensurePlans, expiryDate, activeFilter, discountedPrice, passengerPrice, reserveRide, activateSubscription };
