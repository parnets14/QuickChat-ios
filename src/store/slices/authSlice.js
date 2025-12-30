import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  guest: null,
  tokens: null,
  isAuthenticated: false,
  isGuest: false,
  loading: false,
  error: null,
};

const authSlice = createSlice({
  name: 'auth',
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
    setUser: (state, action) => {
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isGuest = false;
      state.guest = null;
      state.error = null;
    },
    setGuest: (state, action) => {
      state.guest = action.payload;
      state.isGuest = true;
      state.isAuthenticated = false;
      state.user = null;
      state.error = null;
    },
    setTokens: (state, action) => {
      state.tokens = action.payload;
    },
    updateUser: (state, action) => {
      if (state.user) {
        state.user = { ...state.user, ...action.payload };
      }
    },
    updateGuest: (state, action) => {
      if (state.guest) {
        state.guest = { ...state.guest, ...action.payload };
      }
    },
    logout: (state) => {
      state.user = null;
      state.guest = null;
      state.tokens = null;
      state.isAuthenticated = false;
      state.isGuest = false;
      state.error = null;
    },
    resetAuth: () => initialState,
  },
});

export const {
  setLoading,
  setError,
  clearError,
  setUser,
  setGuest,
  setTokens,
  updateUser,
  updateGuest,
  logout,
  resetAuth,
} = authSlice.actions;

// Selectors
export const selectAuth = (state) => state.auth;
export const selectUser = (state) => state.auth.user;
export const selectGuest = (state) => state.auth.guest;
export const selectTokens = (state) => state.auth.tokens;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectIsGuest = (state) => state.auth.isGuest;
export const selectAuthLoading = (state) => state.auth.loading;
export const selectAuthError = (state) => state.auth.error;

export default authSlice.reducer;