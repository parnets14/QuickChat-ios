import { Alert, Linking } from 'react-native';
import { apiService } from './api';

class PaymentService {
  constructor() {
    this.isProcessing = false;
  }

  // Add money to wallet using PhonePe
  async addMoneyToWallet(amount, userId) {
    if (this.isProcessing) {
      throw new Error('Payment already in progress');
    }

    try {
      this.isProcessing = true;
      console.log('💳 Initiating wallet recharge:', { amount, userId });

      // Validate amount
      if (amount < 100) {
        throw new Error('Minimum recharge amount is ₹100');
      }
      if (amount > 50000) {
        throw new Error('Maximum recharge amount is ₹50,000');
      }

      // Create payment order
      const orderResponse = await apiService.post(
        '/wallet/create-payment-order',
        {
          amount: parseFloat(amount),
          currency: 'INR',
          purpose: 'wallet_recharge',
        },
      );

      if (!orderResponse.data.success) {
        throw new Error(
          orderResponse.data.message || 'Failed to create payment order',
        );
      }

      const { orderId, paymentUrl, transactionId } = orderResponse.data.data;
      console.log('📝 Payment order created:', { orderId, transactionId });

      // For now, simulate PhonePe payment (in production, integrate actual PhonePe SDK)
      const paymentResult = await this.simulatePhonePePayment(
        amount,
        orderId,
        paymentUrl,
      );

      if (paymentResult.success) {
        // Verify payment on backend
        const verificationResponse = await apiService.post(
          '/wallet/verify-payment',
          {
            orderId,
            transactionId,
            paymentId: paymentResult.paymentId,
            signature: paymentResult.signature,
          },
        );

        if (verificationResponse.data.success) {
          console.log('✅ Payment verified and wallet updated');
          return {
            success: true,
            message: `₹${amount} added to wallet successfully!`,
            transactionId,
            newBalance: verificationResponse.data.data.newBalance,
          };
        } else {
          throw new Error('Payment verification failed');
        }
      } else {
        throw new Error(paymentResult.error || 'Payment failed');
      }
    } catch (error) {
      console.error('❌ Payment error:', error);
      throw error;
    } finally {
      this.isProcessing = false;
    }
  }

  // Simulate PhonePe payment (replace with actual PhonePe SDK in production)
  async simulatePhonePePayment(amount, orderId, paymentUrl) {
    return new Promise(resolve => {
      Alert.alert(
        'PhonePe Payment',
        `Pay ₹${amount} using PhonePe?\n\nOrder ID: ${orderId}`,
        [
          {
            text: 'Cancel',
            style: 'cancel',
            onPress: () =>
              resolve({ success: false, error: 'Payment cancelled by user' }),
          },
          {
            text: 'Pay Now',
            onPress: () => {
              // Simulate successful payment
              setTimeout(() => {
                resolve({
                  success: true,
                  paymentId: `pay_${Date.now()}`,
                  signature: `sig_${Date.now()}`,
                  orderId,
                });
              }, 2000);
            },
          },
        ],
      );
    });
  }

  // Request withdrawal
  async requestWithdrawal(amount, bankDetails, userId) {
    try {
      console.log('💸 Requesting withdrawal:', { amount, userId });

      // Validate amount
      if (amount < 100) {
        throw new Error('Minimum withdrawal amount is ₹100');
      }
      if (amount > 50000) {
        throw new Error('Maximum withdrawal amount is ₹50,000');
      }

      // Validate bank details
      if (
        !bankDetails.accountNumber ||
        !bankDetails.ifscCode ||
        !bankDetails.accountHolderName ||
        !bankDetails.bankName
      ) {
        throw new Error('Please provide complete bank details');
      }

      const response = await apiService.post('/wallet/request-withdrawal', {
        amount: parseFloat(amount),
        bankDetails,
        purpose: 'earnings_withdrawal',
      });

      if (response.data.success) {
        console.log('✅ Withdrawal request submitted');
        return {
          success: true,
          message: `Withdrawal request for ₹${amount} submitted successfully!`,
          withdrawalId: response.data.data.withdrawalId,
          estimatedTime: '2-3 business days',
        };
      } else {
        throw new Error(
          response.data.message || 'Failed to submit withdrawal request',
        );
      }
    } catch (error) {
      console.error('❌ Withdrawal error:', error);
      throw error;
    }
  }

  // Get withdrawal history
  async getWithdrawalHistory(page = 1, limit = 20) {
    try {
      const response = await apiService.get('/wallet/withdrawal-history', {
        params: { page, limit },
      });

      if (response.data.success) {
        return response.data.data;
      } else {
        throw new Error(
          response.data.message || 'Failed to fetch withdrawal history',
        );
      }
    } catch (error) {
      console.error('❌ Error fetching withdrawal history:', error);
      throw error;
    }
  }

  // Check payment status
  async checkPaymentStatus(orderId) {
    try {
      const response = await apiService.get(
        `/wallet/payment-status/${orderId}`,
      );
      return response.data;
    } catch (error) {
      console.error('❌ Error checking payment status:', error);
      throw error;
    }
  }

  // Get supported payment methods
  getSupportedPaymentMethods() {
    return [
      {
        id: 'phonepe',
        name: 'PhonePe',
        icon: 'card',
        description: 'Pay using PhonePe UPI',
        enabled: true,
      },
      {
        id: 'upi',
        name: 'UPI',
        icon: 'qr-code',
        description: 'Pay using any UPI app',
        enabled: true,
      },
      {
        id: 'card',
        name: 'Credit/Debit Card',
        icon: 'card',
        description: 'Pay using your card',
        enabled: false, // Disabled for now
      },
      {
        id: 'netbanking',
        name: 'Net Banking',
        icon: 'globe',
        description: 'Pay using net banking',
        enabled: false, // Disabled for now
      },
    ];
  }

  // Format currency
  formatCurrency(amount) {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  }

  // Validate bank details
  validateBankDetails(bankDetails) {
    const errors = [];

    if (!bankDetails.accountNumber || bankDetails.accountNumber.length < 9) {
      errors.push('Account number must be at least 9 digits');
    }

    if (
      !bankDetails.ifscCode ||
      !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(bankDetails.ifscCode)
    ) {
      errors.push('Invalid IFSC code format (e.g., SBIN0001234)');
    }

    if (
      !bankDetails.accountHolderName ||
      bankDetails.accountHolderName.trim().length < 2
    ) {
      errors.push('Account holder name is required');
    }

    if (!bankDetails.bankName || bankDetails.bankName.trim().length < 2) {
      errors.push('Bank name is required');
    }

    return {
      isValid: errors.length === 0,
      errors,
    };
  }
}

export default new PaymentService();
