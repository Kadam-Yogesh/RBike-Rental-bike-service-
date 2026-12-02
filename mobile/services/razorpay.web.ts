import type { CheckoutOptions, CheckoutResult } from './razorpayTypes';

declare global {
  interface Window {
    Razorpay?: new (options: CheckoutOptions & {
      handler: (result: CheckoutResult) => void;
      modal: { ondismiss: () => void };
      retry: { enabled: boolean };
    }) => {
      open: () => void;
      on: (event: string, handler: (event: { error?: { description?: string } }) => void) => void;
    };
  }
}

let checkoutScript: Promise<void> | undefined;

async function loadCheckout(): Promise<void> {
  if (window.Razorpay) return;
  if (!checkoutScript) {
    checkoutScript = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => {
        checkoutScript = undefined;
        reject(new Error('Unable to load Razorpay Checkout.'));
      };
      document.head.appendChild(script);
    });
  }
  await checkoutScript;
}

export async function openRazorpayCheckout(options: CheckoutOptions): Promise<CheckoutResult> {
  await loadCheckout();
  if (!window.Razorpay) throw new Error('Razorpay Checkout is unavailable in this browser.');

  return new Promise((resolve, reject) => {
    const checkout = new window.Razorpay!({
      ...options,
      retry: { enabled: false },
      handler: resolve,
      modal: { ondismiss: () => reject(new Error('Payment checkout was closed.')) }
    });
    checkout.on('payment.failed', event => reject(new Error(event.error?.description || 'Payment failed.')));
    checkout.open();
  });
}
