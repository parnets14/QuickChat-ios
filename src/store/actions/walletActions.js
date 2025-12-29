import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';

// Get wallet balance
export const getWalletBalance = createAsyncThunk(
  'wallet/getWalletBalance',
  async (_, { getState, rejectWithValue }) => {
    try {
      console.log('💰 Getting wallet balance...');
      const { auth } = getState();
      
      console.log('🔍 Auth state:', { 
        isGuest: auth.isGuest, 
        user: auth.user?.fullName,
        guest: auth.guest?.fullName 
      });
      
      if (auth.isGuest) {
        // Get guest wallet balance
        console.log('👤 Fetching guest wallet balance...');
        const response = await apiService.getGuestBalance();
        console.log('✅ Guest wallet response:', response.data);
        return {
          balance: response.data.data.balance,
          totalSpent: response.data.data.totalSpent,
          userName: response.data.data.userName,
          isGuest: true,
        };
      } else {
        // Get regular user wallet balance
        console.log('👨‍💼 Fetching user wallet balance...');
        const response = await apiService.getWalletBalance();
        console.log('✅ User wallet response:', response.data);
        console.log('📊 Wallet data details:', {
          walletBalance: response.data.data.walletBalance,
          totalSpent: response.data.data.totalSpent,
          earnings: response.data.data.earnings,
          userName: response.data.data.userName
        });
        return {
          balance: response.data.data.walletBalance,
          totalSpent: response.data.data.totalSpent,
          earnings: response.data.data.earnings || 0,
          userName: response.data.data.userName,
          isGuest: false,
        };
      }
    } catch (error) {
      console.error('❌ Wallet balance error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Get transactions
export const getTransactions = createAsyncThunk(
  'wallet/getTransactions',
  async ({ page = 1, limit = 20, type = null }, { rejectWithValue }) => {
    try {
      console.log('📋 Getting transactions...', { page, limit, type });
      const params = { page, limit };
      if (type) params.type = type;
      
      const response = await apiService.getTransactions(params);
      console.log('✅ Transactions response:', response.data);
      console.log('📋 Transaction details:', {
        transactionCount: response.data.data?.length || 0,
        pagination: response.data.pagination,
        firstTransaction: response.data.data?.[0]
      });
      return {
        transactions: response.data.data,
        pagination: response.data.pagination,
      };
    } catch (error) {
      console.error('❌ Transactions error:', error);
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);

// Add funds (placeholder - actual implementation would integrate with payment gateway)
export const addFunds = createAsyncThunk(
  'wallet/addFunds',
  async ({ amount }, { rejectWithValue }) => {
    try {
      // This would integrate with PhonePe or other payment gateway
      // For now, we'll simulate the process
      
      // In real implementation:
      // 1. Call payment gateway API
      // 2. Handle payment response
      // 3. Update wallet balance
      
      throw new Error('Payment gateway integration required');
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  }
);