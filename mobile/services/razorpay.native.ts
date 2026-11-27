import RazorpayCheckout from 'react-native-razorpay';
import type { CheckoutOptions, CheckoutResult } from './razorpayTypes';

export async function openRazorpayCheckout(options: CheckoutOptions): Promise<CheckoutResult> {
  return RazorpayCheckout.open(options);
}
