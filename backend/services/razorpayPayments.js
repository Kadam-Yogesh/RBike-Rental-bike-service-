const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const { getRazorpayClient } = require('./razorpayClient');
const { activateSubscription } = require('./subscriptions');

function matchesOrder(payment, attempt) {
    return typeof attempt?.id === 'string' && attempt.id.length > 0 &&
        attempt.order_id === payment.orderId &&
        attempt.amount === payment.amount &&
        attempt.currency === payment.currency;
}

async function markCaptured(payment, attempt) {
    if (payment.subscription) await activateSubscription(payment, attempt);

    await Payment.updateOne(
        { _id: payment._id, status: { $nin: ['captured', 'refunded'] } },
        { $set: { paymentId: attempt.id, status: 'captured', active: false }, $unset: { failureCode: 1 } }
    );
    if (payment.booking) {
        await Booking.updateOne({ _id: payment.booking, user: payment.user }, { $set: { paymentStatus: 'paid' } });
    }
}

async function refreshOrderStatus(payment) {
    if (payment.status === 'captured') {
        await markCaptured(payment, { id: payment.paymentId });
        return 'captured';
    }
    if (payment.status === 'refunded') return 'refunded';

    const { items } = await getRazorpayClient().orders.fetchPayments(payment.orderId);
    const attempts = items.filter(attempt => matchesOrder(payment, attempt));
    const captured = attempts.find(attempt => attempt.status === 'captured');
    if (captured) {
        await markCaptured(payment, captured);
        return 'captured';
    }
    if (attempts.some(attempt => attempt.status === 'refunded')) return 'refunded';
    if (attempts.some(attempt => attempt.status === 'authorized')) return 'authorized';
    if (attempts.some(attempt => attempt.status === 'failed')) return 'failed';
    return 'created';
}

module.exports = { matchesOrder, markCaptured, refreshOrderStatus };
