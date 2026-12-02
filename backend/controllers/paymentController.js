const Booking = require('../models/Booking');
const { isObjectIdOrHexString } = require('mongoose');
const Payment = require('../models/Payment');
const PaymentWebhookEvent = require('../models/PaymentWebhookEvent');
const { getRazorpayClient, isRazorpayConfigured } = require('../services/razorpayClient');
const { toPaise, verifyHmac } = require('../services/paymentSecurity');
const { matchesOrder, markCaptured, refreshOrderStatus } = require('../services/razorpayPayments');

function orderResponse(payment, status = payment.status) {
    return {
        paymentId: payment._id,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        status
    };
}

function findBookingOrder(scope) {
    // Older failed attempts may have released the active flag even though Razorpay can still accept the order.
    return Payment.findOne({ ...scope, $or: [{ active: true }, { orderId: { $exists: true } }] })
        .sort({ active: -1, createdAt: -1 });
}

async function reuseBookingOrder(res, payment, amount) {
    if (!payment.orderId) {
        return res.status(409).json({ message: 'Payment order creation is already in progress. Please retry shortly.' });
    }
    if (payment.amount !== amount) {
        return res.status(409).json({ message: 'The booking amount changed. Contact support before paying.' });
    }
    const status = await refreshOrderStatus(payment);
    if (status === 'refunded') {
        return res.status(409).json({ message: 'This payment was refunded. Contact support before paying again.' });
    }
    return res.json(orderResponse(payment, status));
}

exports.createOrder = async (req, res) => {
    const { bookingId } = req.body ?? {};
    if (!isObjectIdOrHexString(bookingId)) return res.status(400).json({ message: 'A valid booking ID is required.' });
    if (!isRazorpayConfigured()) {
        return res.status(503).json({ message: 'Razorpay is not configured on the backend yet.' });
    }

    try {
        const booking = await Booking.findOne({ _id: bookingId, user: req.user._id });
        if (!booking) return res.status(404).json({ message: 'Booking not found.' });
        if (booking.status !== 'approved') {
            return res.status(409).json({ message: 'The booking must be approved before payment.' });
        }
        if (booking.paymentStatus === 'paid') {
            return res.status(409).json({ message: 'This booking has already been paid.' });
        }

        const amount = toPaise(booking.totalPrice);
        const scope = { booking: booking._id, user: req.user._id };
        const captured = await Payment.findOne({ ...scope, status: 'captured' });
        if (captured) {
            await refreshOrderStatus(captured);
            return res.json(orderResponse(captured));
        }

        const existing = await findBookingOrder(scope);
        if (existing) return await reuseBookingOrder(res, existing, amount);

        let payment;
        try {
            payment = await Payment.create({
                booking: booking._id,
                user: req.user._id,
                amount,
                currency: 'INR',
                status: 'creating',
                active: true
            });
        } catch (error) {
            if (error.code !== 11000) throw error;
            const inProgress = await Payment.findOne({ ...scope, active: true });
            if (inProgress) return await reuseBookingOrder(res, inProgress, amount);
            return res.status(409).json({ message: 'Payment order creation is already in progress. Please retry shortly.' });
        }

        try {
            const order = await getRazorpayClient().orders.create({
                amount,
                currency: 'INR',
                receipt: `rb-${booking._id}`.slice(0, 40),
                notes: {
                    bookingId: booking._id.toString(),
                    userId: req.user._id.toString()
                }
            });
            payment.orderId = order.id;
            payment.status = 'created';
            await payment.save();
            return res.status(201).json(orderResponse(payment));
        } catch (error) {
            payment.status = 'failed';
            payment.active = false;
            await payment.save();
            console.error('Razorpay order creation failed:', error.name);
            return res.status(502).json({ message: 'Razorpay could not create a payment order. Please retry.' });
        }
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid booking ID.' });
        console.error('Payment order error:', error.name);
        return res.status(500).json({ message: 'Unable to create the payment order.' });
    }
};

exports.verifyPayment = async (req, res) => {
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body ?? {};
    if ([orderId, paymentId, signature].some(value => typeof value !== 'string' || !value)) {
        return res.status(400).json({ message: 'Razorpay payment verification details are required.' });
    }
    if (!isRazorpayConfigured()) {
        return res.status(503).json({ message: 'Razorpay is not configured on the backend yet.' });
    }

    try {
        const payment = await Payment.findOne({ orderId, user: req.user._id });
        if (!payment) return res.status(404).json({ message: 'Payment order not found.' });
        if (!verifyHmac(`${payment.orderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET)) {
            return res.status(400).json({ message: 'Payment signature is invalid.' });
        }
        if (payment.status === 'captured') {
            await refreshOrderStatus(payment);
            return res.json({ status: 'captured' });
        }
        if (payment.status === 'refunded') return res.status(409).json({ message: 'This payment was refunded.' });

        const providerPayment = await getRazorpayClient().payments.fetch(paymentId);
        if (!matchesOrder(payment, providerPayment) || providerPayment.id !== paymentId) {
            return res.status(400).json({ message: 'Payment details do not match this order.' });
        }

        if (providerPayment.status === 'captured') {
            await markCaptured(payment, providerPayment);
            return res.json({ status: 'captured' });
        }
        if (providerPayment.status === 'failed') {
            await recordFailedAttempt(payment, providerPayment);
            return res.json({ status: 'failed' });
        }
        if (providerPayment.status === 'refunded') return res.status(409).json({ message: 'This payment was refunded.' });

        const status = providerPayment.status === 'authorized' ? 'authorized' : 'created';
        if (status === 'authorized') await recordAuthorization(payment, providerPayment);
        return res.status(202).json({ status, message: 'Payment is awaiting capture confirmation.' });
    } catch (error) {
        console.error('Payment verification failed:', error.name);
        return res.status(502).json({ message: 'Unable to verify payment with Razorpay. Please check the booking status shortly.' });
    }
};

exports.getBookingPayment = async (req, res) => {
    try {
        const booking = await Booking.findOne({ _id: req.params.bookingId, user: req.user._id }).select('_id paymentStatus');
        if (!booking) return res.status(404).json({ message: 'Booking not found.' });
        const scope = { booking: booking._id, user: req.user._id };
        const payment = await Payment.findOne({ ...scope, status: 'captured' }) ||
            await findBookingOrder(scope) ||
            await Payment.findOne(scope).sort({ createdAt: -1 });
        let status = payment?.status;
        if (payment && req.query.refresh === 'true' &&
            (status === 'captured' || (payment.orderId && isRazorpayConfigured()))) {
            status = await refreshOrderStatus(payment);
        }
        res.set('Cache-Control', 'no-store').json({
            paymentStatus: status === 'captured' ? 'paid' : booking.paymentStatus || 'unpaid',
            payment: payment && { _id: payment._id, status, amount: payment.amount, currency: payment.currency, createdAt: payment.createdAt }
        });
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid booking ID.' });
        console.error('Payment status lookup failed:', error.name);
        res.status(500).json({ message: 'Unable to load payment status.' });
    }
};

function recordAuthorization(payment, attempt) {
    return Payment.updateOne(
        { _id: payment._id, status: { $nin: ['captured', 'refunded'] } },
        { $set: { paymentId: attempt.id, status: 'authorized' }, $unset: { failureCode: 1 } }
    );
}

function recordFailedAttempt(payment, attempt) {
    return Payment.updateOne(
        { _id: payment._id, status: { $nin: ['authorized', 'captured', 'refunded'] } },
        { $set: { status: 'failed', failureCode: attempt.error_code } }
    );
}

exports.getMyPayments = async (req, res) => {
    try {
        const payments = await Payment.find({ user: req.user._id })
            .select('booking amount currency status subscription orderId paymentId createdAt updatedAt')
            .populate('subscription', 'name audience period status startsAt expiresAt')
            .populate('booking', 'bikeTitle bikeModel totalPrice pricingType duration status bookingDate')
            .sort({ createdAt: -1 })
            .limit(50);
        res.json(payments);
    } catch (error) {
        console.error('Payment history lookup failed:', error.name);
        res.status(500).json({ message: 'Unable to load payment history.' });
    }
};

exports.getAdminPayments = async (req, res) => {
    try {
        const payments = await Payment.find({})
            .select('booking subscription user amount currency status orderId paymentId failureCode createdAt updatedAt')
            .populate('subscription', 'name audience period status startsAt expiresAt')
            .populate('booking', 'bikeTitle bikeModel totalPrice pricingType duration status bookingDate')
            .populate('user', 'fullname email')
            .sort({ createdAt: -1 })
            .limit(100);
        res.json(payments);
    } catch (error) {
        console.error('Admin payment history lookup failed:', error.name);
        res.status(500).json({ message: 'Unable to load payment records.' });
    }
};

exports.webhook = async (req, res) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.get('x-razorpay-signature');
    const eventId = req.get('x-razorpay-event-id');
    if (!webhookSecret) return res.status(503).json({ message: 'Razorpay webhooks are not configured.' });
    if (!Buffer.isBuffer(req.rawBody) || !verifyHmac(req.rawBody, signature, webhookSecret)) {
        return res.status(400).json({ message: 'Webhook signature is invalid.' });
    }
    if (!eventId || eventId.length > 200) return res.status(400).json({ message: 'Webhook event ID is required.' });

    try {
        if (await PaymentWebhookEvent.exists({ eventId })) return res.json({ received: true, duplicate: true });
        const eventType = req.body?.event;
        const entity = req.body?.payload?.payment?.entity;
        if (!['payment.captured', 'payment.authorized', 'payment.failed'].includes(eventType) || !entity) {
            await PaymentWebhookEvent.create({ eventId, eventType: eventType || 'unknown' });
            return res.json({ received: true });
        }

        if (typeof entity.order_id !== 'string' || !entity.order_id) {
            return res.status(400).json({ message: 'Webhook payment order ID is required.' });
        }
        const payment = await Payment.findOne({ orderId: entity.order_id });
        if (!payment) return res.status(404).json({ message: 'Payment order is not registered.' });
        if (!matchesOrder(payment, entity)) {
            return res.status(400).json({ message: 'Webhook payment details do not match the order.' });
        }

        if (eventType === 'payment.captured' && payment.status !== 'refunded') {
            await markCaptured(payment, entity);
        } else if (eventType === 'payment.authorized') {
            await recordAuthorization(payment, entity);
        } else if (eventType === 'payment.failed') {
            await recordFailedAttempt(payment, entity);
        }

        try {
            await PaymentWebhookEvent.create({ eventId, eventType });
        } catch (error) {
            if (error.code !== 11000) throw error;
        }
        return res.json({ received: true });
    } catch (error) {
        console.error('Razorpay webhook processing failed:', error.name);
        return res.status(500).json({ message: 'Webhook processing failed.' });
    }
};

