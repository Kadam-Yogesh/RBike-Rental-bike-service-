const Razorpay = require('razorpay');

function getPaymentProvider() {
    return (process.env.PAYMENT_PROVIDER || 'RAZORPAY').trim().toUpperCase();
}

function getRazorpaySetupIssue() {
    if (getPaymentProvider() !== 'RAZORPAY') {
        return 'Set PAYMENT_PROVIDER=RAZORPAY in the server environment.';
    }

    const missing = ['RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET'].filter(key => !process.env[key]?.trim());
    return missing.length ? `Set ${missing.join(' and ')} in the server environment.` : null;
}

function isRazorpayConfigured() {
    return getRazorpaySetupIssue() === null;
}

function getRazorpayClient() {
    const issue = getRazorpaySetupIssue();
    if (issue) throw new Error(issue);

    return new Razorpay({
        key_id: process.env.RAZORPAY_KEY_ID,
        key_secret: process.env.RAZORPAY_KEY_SECRET
    });
}

module.exports = { getRazorpayClient, isRazorpayConfigured, getPaymentProvider, getRazorpaySetupIssue };
