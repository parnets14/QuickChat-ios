// Payment Gateway Configuration
// Add your payment gateway credentials here

export const paymentConfig = {
  // PhonePe Configuration
  phonepe: {
    merchantId: 'your-phonepe-merchant-id',
    appId: 'your-phonepe-app-id',
    environment: 'SANDBOX', // or "PRODUCTION"
  },

  // Razorpay Configuration
  razorpay: {
    keyId: 'your-razorpay-key-id',
    keySecret: 'your-razorpay-key-secret',
  },

  // Common settings
  currency: 'INR',
  minAmount: 100,
  maxAmount: 50000,
};
