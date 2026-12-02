'use strict';

(function attachRazorpayCheckout(global) {
    let checkoutScript;

    async function loadCheckout() {
        if (global.Razorpay) return;
        if (!checkoutScript) {
            checkoutScript = new Promise((resolve, reject) => {
                const script = document.createElement('script');
                script.src = 'https://checkout.razorpay.com/v1/checkout.js';
                script.async = true;
                script.onload = () => {
                    if (global.Razorpay) resolve();
                    else {
                        checkoutScript = undefined;
                        reject(new Error('Razorpay Checkout is unavailable.'));
                    }
                };
                script.onerror = () => {
                    checkoutScript = undefined;
                    reject(new Error('Unable to load Razorpay Checkout. Check your connection and retry.'));
                };
                document.head.append(script);
            });
        }
        await checkoutScript;
    }

    async function open(options) {
        await loadCheckout();
        return new Promise((resolve, reject) => {
            let settled = false;
            const finish = (callback, value) => {
                if (settled) return;
                settled = true;
                callback(value);
            };
            const checkout = new global.Razorpay({
                ...options,
                retry: { enabled: false },
                handler: result => finish(resolve, result),
                modal: { ondismiss: () => finish(reject, new Error('Checkout closed. You can retry.')) }
            });
            checkout.on('payment.failed', event => finish(reject, new Error(event.error?.description || 'Payment failed. Please retry.')));
            checkout.open();
        });
    }

    global.RBikeCheckout = { open };
})(window);
