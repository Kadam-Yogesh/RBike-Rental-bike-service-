const Razorpay = require('razorpay');

function getPaymentProvider() {
    return (process.env.PAYMENT_PROVIDER || 'RAZORPAY').trim().toUpperCase();
}

function isRazorpayConfigured() {
    return getPaymentProvider() === 'RAZORPAY'
        && Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
}

function getRazorpayClient() {
    if (getPaymentProvider() !== 'RAZORPAY') {
        throw new Error('Unsupported payment provider. Set PAYMENT_PROVIDER=RAZORPAY.');
    }

    if (!isRazorpayConfigured()) {
        throw new Error('Razorpay is not configured. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.');
    }

    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });
}

module.exports = { getRazorpayClient, isRazorpayConfigured, getPaymentProvider };
