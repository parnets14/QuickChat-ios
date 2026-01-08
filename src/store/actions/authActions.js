import { createAsyncThunk } from '@reduxjs/toolkit';
import { apiService, handleApiError } from '../../services/api';
import {
  storeAuthTokens,
  storeUserData,
  storeGuestData,
  getAuthTokens,
  getUserData,
  getGuestData,
  logout as logoutStorage,
} from '../../utils/storage';
import {
  setLoading,
  setError,
  setUser,
  setGuest,
  setTokens,
  logout as logoutAction,
} from '../slices/authSlice';

// Send OTP for registration
export const sendOTP = createAsyncThunk(
  'auth/sendOTP',
  async (
    { mobile, email, purpose = 'registration' },
    { dispatch, rejectWithValue },
  ) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.sendOTP({
        mobile,
        email,
        type: email ? 'email' : 'mobile',
        purpose,
      });

      return {
        success: true,
        message: response.data.message,
        mobile,
        email,
        purpose,
        // Include dummy OTP for development
        dummyOtp: response.data.dummyOtp,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Verify OTP (separate step)
export const verifyOTP = createAsyncThunk(
  'auth/verifyOTP',
  async (
    { mobile, email, otp, purpose = 'registration' },
    { dispatch, rejectWithValue },
  ) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.verifyOTP({
        mobile,
        email,
        otp,
        purpose,
      });

      return {
        success: true,
        message: response.data.message,
        mobile,
        email,
        purpose,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Register user (after OTP verification)
export const registerUser = createAsyncThunk(
  'auth/registerUser',
  async (userData, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.register(userData);

      const { user, token, refreshToken } = response.data.data;

      // Store data locally
      await Promise.all([
        storeAuthTokens({ accessToken: token, refreshToken }),
        storeUserData(user),
      ]);

      dispatch(setTokens({ accessToken: token, refreshToken }));
      dispatch(setUser(user));

      return { user, tokens: { accessToken: token, refreshToken } };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Login with email/password (direct login, no OTP)
export const loginWithPassword = createAsyncThunk(
  'auth/loginWithPassword',
  async ({ mobile, email, password }, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      console.log('🔐 Starting login with:', {
        email,
        mobile,
        hasPassword: !!password,
      });

      const response = await apiService.login({
        mobile,
        email,
        password,
      });

      console.log('✅ Login API response received:', response.status);
      console.log('📦 Response data structure:', {
        hasData: !!response.data,
        hasDataData: !!response.data?.data,
        hasUser: !!response.data?.data?.user,
        hasToken: !!response.data?.data?.token,
      });

      const { user, token, refreshToken } = response.data.data;

      // Store data locally
      await Promise.all([
        storeAuthTokens({ accessToken: token, refreshToken }),
        storeUserData(user),
      ]);

      dispatch(setTokens({ accessToken: token, refreshToken }));
      dispatch(setUser(user));

      console.log('✅ Login successful for user:', user.fullName);

      return { user, tokens: { accessToken: token, refreshToken } };
    } catch (error) {
      console.error('❌ Login error details:', {
        message: error.message,
        status: error.response?.status,
        data: error.response?.data,
        code: error.code,
      });

      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Send OTP for guest
export const sendGuestOTP = createAsyncThunk(
  'auth/sendGuestOTP',
  async ({ mobile, purpose = 'login' }, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.sendGuestOTP({
        mobile,
        purpose,
      });

      return {
        success: true,
        message: response.data.message,
        mobile,
        purpose,
        // Include dummy OTP for development
        dummyOtp: response.data.dummyOtp || response.data.otp,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Register guest (with OTP)
export const registerGuest = createAsyncThunk(
  'auth/registerGuest',
  async ({ name, mobile, description, otp }, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.registerGuest({
        name,
        mobile,
        description,
        otp,
      });

      const { guest, token } = response.data.data;

      // Store guest data locally
      await storeGuestData({ ...guest, token });

      dispatch(setGuest({ ...guest, token }));

      return { guest: { ...guest, token } };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Login guest (with OTP)
export const loginGuest = createAsyncThunk(
  'auth/loginGuest',
  async ({ mobile, otp }, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.loginGuest({
        mobile,
        otp,
      });

      const { guest, token } = response.data.data;

      // Store guest data locally
      await storeGuestData({ ...guest, token });

      dispatch(setGuest({ ...guest, token }));

      return { guest: { ...guest, token } };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Auto login (check stored credentials)
export const autoLogin = createAsyncThunk(
  'auth/autoLogin',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));

      // Check for stored user data
      const [tokens, userData, guestData] = await Promise.all([
        getAuthTokens(),
        getUserData(),
        getGuestData(),
      ]);

      if (tokens && userData) {
        // Regular user login
        dispatch(setTokens(tokens));
        dispatch(setUser(userData));
        return { type: 'user', user: userData, tokens };
      } else if (guestData) {
        // Guest login
        dispatch(setGuest(guestData));
        return { type: 'guest', guest: guestData };
      } else {
        // No stored credentials
        return { type: 'none' };
      }
    } catch (error) {
      console.error('Auto login error:', error);
      return rejectWithValue('Auto login failed');
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Logout
export const logout = createAsyncThunk(
  'auth/logout',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      dispatch(setLoading(true));

      // Call logout API if user is authenticated
      try {
        await apiService.logout();
      } catch (error) {
        // Ignore API errors during logout
        console.warn('Logout API error:', error);
      }

      // Clear local storage
      await logoutStorage();

      // Clear Redux state
      dispatch(logoutAction());

      return { success: true };
    } catch (error) {
      console.error('Logout error:', error);
      return rejectWithValue('Logout failed');
    } finally {
      dispatch(setLoading(false));
    }
  },
);

// Refresh user data
export const refreshUserData = createAsyncThunk(
  'auth/refreshUserData',
  async (_, { dispatch, rejectWithValue }) => {
    try {
      const response = await apiService.getMe();
      const user = response.data.user;

      // Update stored user data
      await storeUserData(user);
      dispatch(setUser(user));

      return { user };
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);
