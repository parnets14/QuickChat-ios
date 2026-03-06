import { Alert, Linking } from 'react-native';
import api from './api';

class PaymentService {
  constructor() {
    this.isProcessing = false;
  }

  // Add money to wallet using PhonePe payment gateway
  async addMoneyToWallet(amount, userId, username, mobile) {
    if (this.isProcessing) {
      throw new Error('Payment already in progress');
    }

    try {
      this.isProcessing = true;
      console.log('💳 Initiating PhonePe payment:', { amount, userId, username, mobile });

      // Validate amount
      if (amount < 1) {
        throw new Error('Minimum recharge amount is ₹1');
      }
      if (amount > 100000) {
        throw new Error('Maximum recharge amount is ₹1,00,000');
      }

      // Get the auth token
      const token = api.defaults.headers.common.Authorization?.replace('Bearer ', '');

      // Initiate PhonePe payment (same as web app)
      const response = await api.post('/phonepe/addpaymentphonepay', {
        userId: userId,
        username: username || 'Mobile User',
        Mobile: mobile || '9999999999',
        orderId: `WALLET_${Date.now()}`,
        amount: parseFloat(amount),
        platform: 'mobile', // Indicate this is from mobile app
        config: JSON.stringify({
          method: 'post',
          url: `${api.defaults.baseURL}/earnings/add-money`,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          data: {
            userId: userId,
            amount: parseFloat(amount),
            description: 'Wallet Recharge via PhonePe',
          },
        }),
      });

      console.log('📡 PhonePe response:', response.data);

      if (response.data.url && response.data.url.url) {
        console.log('✅ PhonePe payment URL generated');
        return {
          success: true,
          paymentUrl: response.data.url.url,
          transactionId: response.data.id,
          message: 'Payment initiated successfully',
        };
      } else {
        throw new Error(
          response.data.error || 'Failed to initiate PhonePe payment',
        );
      }
    } catch (error) {
      console.error('❌ PhonePe payment error:', error);
      throw error;
    } finally {
      this.isProcessing = false;
    }
  }

  // Check PhonePe payment status
  async checkPaymentStatus(transactionId, userId) {
    try {
      console.log('🔍 Checking payment status:', { transactionId, userId });

      const response = await api.get(
        `/phonepe/checkPayment/${transactionId}/${userId}`,
      );

      console.log('📊 Payment status response:', response.data);

      if (response.data.success) {
        return {
          success: true,
          status: response.data.success.status,
          data: response.data.success,
        };
      } else {
        throw new Error('Failed to check payment status');
      }
    } catch (error) {
      console.error('❌ Error checking payment status:', error);
      throw error;
    }
  }

  // Get supported payment methods
  getSupportedPaymentMethods() {
    return [
      {
        id: 'manual',
        name: 'Manual Recharge',
        icon: 'card',
        description: 'Add money manually (admin approval)',
        enabled: true,
      },
      {
        id: 'phonepe',
        name: 'PhonePe',
        icon: 'card',
        description: 'Pay using PhonePe UPI (Coming Soon)',
        enabled: false,
      },
      {
        id: 'upi',
        name: 'UPI',
        icon: 'qr-code',
        description: 'Pay using any UPI app (Coming Soon)',
        enabled: false,
      },
      {
        id: 'card',
        name: 'Credit/Debit Card',
        icon: 'card',
        description: 'Pay using your card (Coming Soon)',
        enabled: false,
      },
    ];
  }

  // Request withdrawal using earnings service (matching web app)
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

      // Use earnings service endpoint (same as web app)
      const response = await api.post('/earnings/withdraw', {
        amount: parseFloat(amount),
        bankAccountId: bankDetails.id || 'default', // Web app uses bankAccountId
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

  // Get withdrawal history using earnings service (matching web app)
  async getWithdrawalHistory(page = 1, limit = 20) {
    try {
      const response = await api.get('/earnings/withdrawals', {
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

  // Get earnings overview (matching web app)
  async getEarningsOverview() {
    try {
      const response = await api.get('/earnings/overview');
      return response.data;
    } catch (error) {
      console.error('❌ Error fetching earnings overview:', error);
      throw error;
    }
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
