import { Alert, Linking } from 'react-native';
import api from './api';

class PaymentService {
  constructor() {
    this.isProcessing = false;
  }

  // Add money to wallet using earnings service (matching web app)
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

      // Use earnings service endpoint (same as web app)
      const response = await api.post('/earnings/add-money', {
        amount: parseFloat(amount),
        description: 'Mobile Wallet Recharge',
      });

      if (response.data.success) {
        console.log('✅ Money added to wallet successfully');
        return {
          success: true,
          message: `₹${amount} added to wallet successfully!`,
          newBalance: response.data.data.newBalance,
        };
      } else {
        throw new Error(
          response.data.message || 'Failed to add money to wallet',
        );
      }
    } catch (error) {
      console.error('❌ Payment error:', error);
      throw error;
    } finally {
      this.isProcessing = false;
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
