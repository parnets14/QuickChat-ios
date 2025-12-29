import { createSlice } from '@reduxjs/toolkit';
import { getWalletBalance, getTransactions } from '../actions/walletActions';

const initialState = {
  balance: 0,
  transactions: [],
  earnings: 0,
  totalSpent: 0,
  loading: false,
  error: null,
  pagination: {
    page: 1,
    limit: 20,
    total: 0,
    hasMore: true,
  },
};

const walletSlice = createSlice({
  name: 'wallet',
  initialState,
  reducers: {
    setLoading: (state, action) => {
      state.loading = action.payload;
    },
    setError: (state, action) => {
      state.error = action.payload;
    },
    clearError: (state) => {
      state.error = null;
    },
    setBalance: (state, action) => {
      state.balance = action.payload;
    },
    updateBalance: (state, action) => {
      state.balance += action.payload;
    },
    setTransactions: (state, action) => {
      state.transactions = action.payload;
    },
    addTransactions: (state, action) => {
      state.transactions = [...state.transactions, ...action.payload];
    },
    addTransaction: (state, action) => {
      state.transactions.unshift(action.payload);
    },
    setEarnings: (state, action) => {
      state.earnings = action.payload;
    },
    updateEarnings: (state, action) => {
      state.earnings += action.payload;
    },
    setTotalSpent: (state, action) => {
      state.totalSpent = action.payload;
    },
    updateTotalSpent: (state, action) => {
      state.totalSpent += action.payload;
    },
    setPagination: (state, action) => {
      state.pagination = { ...state.pagination, ...action.payload };
    },
    resetWallet: () => initialState,
  },
  extraReducers: (builder) => {
    // Get wallet balance
    builder
      .addCase(getWalletBalance.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getWalletBalance.fulfilled, (state, action) => {
        state.loading = false;
        state.balance = action.payload.balance || 0;
        state.totalSpent = action.payload.totalSpent || 0;
        state.earnings = action.payload.earnings || 0;
      })
      .addCase(getWalletBalance.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });

    // Get transactions
    builder
      .addCase(getTransactions.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(getTransactions.fulfilled, (state, action) => {
        state.loading = false;
        const { transactions, pagination } = action.payload;
        
        if (pagination.page === 1) {
          state.transactions = transactions;
        } else {
          state.transactions = [...state.transactions, ...transactions];
        }
        
        state.pagination = pagination;
      })
      .addCase(getTransactions.rejected, (state, action) => {
        state.loading = false;
        state.error = action.payload;
      });
  },
});

export const {
  setLoading,
  setError,
  clearError,
  setBalance,
  updateBalance,
  setTransactions,
  addTransactions,
  addTransaction,
  setEarnings,
  updateEarnings,
  setTotalSpent,
  updateTotalSpent,
  setPagination,
  resetWallet,
} = walletSlice.actions;

// Selectors
export const selectWallet = (state) => state.wallet;
export const selectBalance = (state) => state.wallet.balance;
export const selectTransactions = (state) => state.wallet.transactions || [];
export const selectEarnings = (state) => state.wallet.earnings;
export const selectTotalSpent = (state) => state.wallet.totalSpent;
export const selectWalletLoading = (state) => state.wallet.loading;
export const selectWalletError = (state) => state.wallet.error;
export const selectWalletPagination = (state) => state.wallet.pagination;

export default walletSlice.reducer;