declare module 'react-native-razorpay' {
  import type { CheckoutOptions, CheckoutResult } from '../services/razorpayTypes';

  const RazorpayCheckout: {
    open(options: CheckoutOptions): Promise<CheckoutResult>;
  };

  export default RazorpayCheckout;
}
