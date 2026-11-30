const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const PaymentWebhookEvent = require('../models/PaymentWebhookEvent');
const { getRazorpayClient, isRazorpayConfigured } = require('../services/razorpayClient');
const { toPaise, verifyHmac } = require('../services/paymentSecurity');
const { activateSubscription } = require('../services/subscriptions');

function orderResponse(payment) {
    return {
        paymentId: payment._id,
        orderId: payment.orderId,
        amount: payment.amount,
        currency: payment.currency,
        keyId: process.env.RAZORPAY_KEY_ID,
        status: payment.status
    };
}

async function markCaptured(payment, providerPayment) {
    if (payment.subscription) {
        await activateSubscription(payment, providerPayment);
    }
    await Payment.updateOne({ _id: payment._id }, { $set: { paymentId: providerPayment.id, status: 'captured', active: false } });
    if (payment.booking) await Booking.updateOne(
        { _id: payment.booking, user: payment.user },
        { $set: { paymentStatus: 'paid' } }
    );
}

exports.createOrder = async (req, res) => {
    const { bookingId } = req.body;
    if (!bookingId) return res.status(400).json({ message: 'A booking ID is required.' });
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
        const captured = await Payment.findOne({ booking: booking._id, status: 'captured' }).sort({ createdAt: -1 });
        if (captured) return res.json(orderResponse(captured));

        const existing = await Payment.findOne({ booking: booking._id, active: true });
        if (existing) {
            if (existing.status === 'creating') {
                return res.status(409).json({ message: 'Payment order creation is already in progress. Please retry shortly.' });
            }
            if (existing.amount !== amount) {
                return res.status(409).json({ message: 'The booking amount changed. Contact support before paying.' });
            }
            return res.json(orderResponse(existing));
        }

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
            const inProgress = await Payment.findOne({ booking: booking._id, active: true });
            if (inProgress && inProgress.orderId) return res.json(orderResponse(inProgress));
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
    const { razorpay_order_id: orderId, razorpay_payment_id: paymentId, razorpay_signature: signature } = req.body;
    if (!orderId || !paymentId || !signature) {
        return res.status(400).json({ message: 'Razorpay payment verification details are required.' });
    }
    if (!isRazorpayConfigured()) {
        return res.status(503).json({ message: 'Razorpay is not configured on the backend yet.' });
    }

    try {
        const payment = await Payment.findOne({ orderId, user: req.user._id });
        if (!payment) return res.status(404).json({ message: 'Payment order not found.' });
        if (!verifyHmac(`${orderId}|${paymentId}`, signature, process.env.RAZORPAY_KEY_SECRET)) {
            return res.status(400).json({ message: 'Payment signature is invalid.' });
        }
        if (payment.status === 'captured') {
            await markCaptured(payment, { id: payment.paymentId });
            return res.json({ status: 'captured' });
        }

        const providerPayment = await getRazorpayClient().payments.fetch(paymentId);
        if (providerPayment.order_id !== orderId ||
            providerPayment.amount !== payment.amount ||
            providerPayment.currency !== payment.currency) {
            return res.status(400).json({ message: 'Payment details do not match this order.' });
        }

        if (providerPayment.status === 'captured') {
            await markCaptured(payment, providerPayment);
            return res.json({ status: 'captured' });
        }
        if (providerPayment.status === 'failed') {
            await Payment.updateOne({ _id: payment._id, status: { $ne: 'captured' } }, { $set: { status: 'failed', active: Boolean(payment.subscription), failureCode: providerPayment.error_code } });
            return res.json({ status: 'failed' });
        }

        const status = providerPayment.status === 'authorized' ? 'authorized' : 'created';
        await Payment.updateOne({ _id: payment._id, status: { $ne: 'captured' } }, { $set: { status } });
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
        const payment = await Payment.findOne({ booking: booking._id }).sort({ createdAt: -1 }).select('status amount currency createdAt');
        res.json({ paymentStatus: booking.paymentStatus || 'unpaid', payment });
    } catch (error) {
        if (error.name === 'CastError') return res.status(400).json({ message: 'Invalid booking ID.' });
        console.error('Payment status lookup failed:', error.name);
        res.status(500).json({ message: 'Unable to load payment status.' });
    }
};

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

        const payment = await Payment.findOne({ orderId: entity.order_id });
        if (!payment) return res.status(404).json({ message: 'Payment order is not registered.' });
        if (entity.amount !== payment.amount || entity.currency !== payment.currency) {
            return res.status(400).json({ message: 'Webhook payment amount does not match the order.' });
        }

        if (eventType === 'payment.captured') {
            await markCaptured(payment, entity);
        } else if (eventType === 'payment.authorized') {
            await Payment.updateOne({ _id: payment._id, status: { $ne: 'captured' } }, { $set: { paymentId: entity.id, status: 'authorized' } });
        } else if (payment.status !== 'captured') {
            await Payment.updateOne({ _id: payment._id, status: { $ne: 'captured' } }, { $set: { paymentId: entity.id, status: 'failed', active: Boolean(payment.subscription), failureCode: entity.error_code } });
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

