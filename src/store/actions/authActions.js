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
      // CRITICAL FIX: Don't set loading state during OTP sending to prevent navigation interference
      console.log('🔍 DEBUG: Sending OTP without setting global loading state');
      dispatch(setError(null));

      const response = await apiService.sendOTP({
        mobile,
        email,
        type: email ? 'email' : 'mobile',
        purpose,
      });

      console.log('🔍 DEBUG: Regular OTP API Response:', response);
      console.log('🔍 DEBUG: Response data:', response.data);

      // Backend returns: { success: true, message: "...", dummyOtp: "123456" }
      // Extract OTP from response.data.dummyOtp (not nested in data.data)
      const extractedOtp = response.data.dummyOtp;
      console.log('🎯 DEBUG: Regular OTP Extracted:', extractedOtp);

      return {
        success: true,
        message: response.data.message,
        mobile,
        email,
        purpose,
        // Include dummy OTP for development
        dummyOtp: extractedOtp,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    }
    // CRITICAL FIX: Don't set loading to false in finally block to prevent state conflicts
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
      console.log('🔍 DEBUG: Starting registerUser with data:', userData);
      dispatch(setLoading(true));
      dispatch(setError(null));

      console.log('🔍 DEBUG: Calling apiService.register...');
      const response = await apiService.register(userData);
      console.log('🔍 DEBUG: Registration API response:', response);

      const { user, token, refreshToken } = response.data.data;
      console.log(
        '🔍 DEBUG: Extracted data - User:',
        user,
        'Token:',
        token ? 'Present' : 'Missing',
      );

      // Store data locally
      console.log('🔍 DEBUG: Storing auth tokens and user data...');
      await Promise.all([
        storeAuthTokens({ accessToken: token, refreshToken }),
        storeUserData(user),
      ]);

      dispatch(setTokens({ accessToken: token, refreshToken }));
      dispatch(setUser(user));

      console.log('🔍 DEBUG: Registration completed successfully');

      // 🔔 Register FCM token after successful registration
      try {
        const firebaseNotificationService = require('../../services/firebaseNotificationService').default;
        await firebaseNotificationService.registerTokenAfterLogin();
        console.log('✅ FCM token registered after registration');
      } catch (fcmError) {
        console.error('⚠️ Failed to register FCM token (non-critical):', fcmError);
        // Don't fail registration if FCM registration fails
      }

      return { user, tokens: { accessToken: token, refreshToken } };
    } catch (error) {
      console.log('❌ DEBUG: Registration failed with error:', error);
      console.log('❌ DEBUG: Error response:', error.response);
      console.log('❌ DEBUG: Error response data:', error.response?.data);
      console.log('❌ DEBUG: Error message:', error.response?.data?.message || error.response?.data?.error);
      const errorMessage = handleApiError(error);
      console.log('❌ DEBUG: Processed error message:', errorMessage);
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

      // 🔔 Register FCM token after successful login
      try {
        const firebaseNotificationService = require('../../services/firebaseNotificationService').default;
        await firebaseNotificationService.registerTokenAfterLogin();
        console.log('✅ FCM token registered after login');
      } catch (fcmError) {
        console.error('⚠️ Failed to register FCM token (non-critical):', fcmError);
        // Don't fail login if FCM registration fails
      }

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
      // TEMPORARILY DISABLE setLoading to test if it causes unmounting
      console.log('🧪 DEBUG: TESTING - setLoading(true) disabled');
      // dispatch(setLoading(true));
      dispatch(setError(null));

      const response = await apiService.sendGuestOTP({
        mobile,
        purpose,
      });

      console.log('🔍 DEBUG: Guest OTP API Response:', response);
      console.log('🔍 DEBUG: Response data:', response.data);
      console.log('🔍 DEBUG: Looking for OTP in:', {
        dummyOtp: response.data.dummyOtp,
        otp: response.data.otp,
        data: response.data.data,
        dataOtp: response.data.data?.otp,
        dataDummyOtp: response.data.data?.dummyOtp,
      });

      // Extract OTP from the correct location (response.data.data.otp)
      const extractedOtp =
        response.data.data?.otp || response.data.data?.dummyOtp;
      console.log('🎯 DEBUG: Extracted OTP:', extractedOtp);

      return {
        success: true,
        message: response.data.message,
        mobile,
        purpose,
        // Include dummy OTP for development - correct location is response.data.data.otp
        dummyOtp: extractedOtp,
      };
    } catch (error) {
      const errorMessage = handleApiError(error);
      dispatch(setError(errorMessage));
      return rejectWithValue(errorMessage);
    } finally {
      // TEMPORARILY DISABLE setLoading to test if it causes unmounting
      console.log(
        '🧪 DEBUG: TESTING - setLoading(false) disabled in sendGuestOTP finally',
      );
      // dispatch(setLoading(false));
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

      // CRITICAL FIX: Store guest token in both locations for consistency
      // Store in GUEST_DATA (primary location for guest info)
      await storeGuestData({ ...guest, token });
      
      // ALSO store in AUTH_TOKENS for API calls (same format as regular users)
      await storeAuthTokens({ accessToken: token, token });

      dispatch(setGuest({ ...guest, token }));

      // 🔔 Register FCM token after successful guest registration
      try {
        const firebaseNotificationService = require('../../services/firebaseNotificationService').default;
        await firebaseNotificationService.registerTokenAfterLogin();
        console.log('✅ FCM token registered after guest registration');
      } catch (fcmError) {
        console.error('⚠️ Failed to register FCM token (non-critical):', fcmError);
        // Don't fail registration if FCM registration fails
      }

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

      // CRITICAL FIX: Store guest token in both locations for consistency
      // Store in GUEST_DATA (primary location for guest info)
      await storeGuestData({ ...guest, token });
      
      // ALSO store in AUTH_TOKENS for API calls (same format as regular users)
      await storeAuthTokens({ accessToken: token, token });

      dispatch(setGuest({ ...guest, token }));

      // 🔔 Register FCM token after successful guest login
      try {
        const firebaseNotificationService = require('../../services/firebaseNotificationService').default;
        await firebaseNotificationService.registerTokenAfterLogin();
        console.log('✅ FCM token registered after guest login');
      } catch (fcmError) {
        console.error('⚠️ Failed to register FCM token (non-critical):', fcmError);
        // Don't fail login if FCM registration fails
      }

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
      console.log('🔄 Starting autoLogin check...');
      dispatch(setLoading(true));

      // Check for stored user data
      const [tokens, userData, guestData] = await Promise.all([
        getAuthTokens(),
        getUserData(),
        getGuestData(),
      ]);

      console.log('📊 AutoLogin data check:', {
        hasTokens: !!tokens,
        hasUserData: !!userData,
        hasGuestData: !!guestData,
      });

      if (tokens && userData) {
        // Regular user login
        console.log(
          '✅ Auto-logging in regular user:',
          userData.fullName || userData.name,
        );
        dispatch(setTokens(tokens));
        dispatch(setUser(userData));
        return { type: 'user', user: userData, tokens };
      } else if (guestData) {
        // Guest login
        console.log('✅ Auto-logging in guest user:', guestData.name);
        dispatch(setGuest(guestData));
        return { type: 'guest', guest: guestData };
      } else {
        // No stored credentials
        console.log('ℹ️ No stored credentials found - showing auth screens');
        return { type: 'none' };
      }
    } catch (error) {
      console.error('❌ Auto login error:', error);

      // If there's an error, clear any potentially corrupted data
      try {
        await logoutStorage();
        console.log('🧹 Cleared potentially corrupted auth data');
      } catch (clearError) {
        console.error('❌ Failed to clear corrupted data:', clearError);
      }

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
      console.log('🔄 Starting logout action...');
      dispatch(setLoading(true));

      // Call logout API if user is authenticated
      try {
        await apiService.logout();
        console.log('✅ Logout API call successful');
      } catch (error) {
        // Ignore API errors during logout
        console.warn('⚠️ Logout API error (ignored):', error);
      }

      // Clear local storage
      const storageCleared = await logoutStorage();
      if (!storageCleared) {
        console.warn(
          '⚠️ Storage clear may have failed, but continuing logout...',
        );
      }

      // Clear Redux state
      dispatch(logoutAction());

      // Clear any other slices that might have user-specific data
      // You can add more slice resets here if needed

      console.log('✅ Logout completed successfully');
      return { success: true };
    } catch (error) {
      console.error('❌ Logout error:', error);

      // Even if there's an error, try to clear local data
      try {
        await logoutStorage();
        dispatch(logoutAction());
        console.log('✅ Forced logout completed despite errors');
        return { success: true };
      } catch (forceError) {
        console.error('❌ Force logout failed:', forceError);
        return rejectWithValue('Logout failed');
      }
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

// Update user data (for guest users, this updates local state only)
export const updateUser = createAsyncThunk(
  'auth/updateUser',
  async (userData, { dispatch, getState, rejectWithValue }) => {
    try {
      const state = getState();
      const isGuest = state.auth.isGuest;

      if (isGuest) {
        // For guest users, update local storage and Redux state
        await storeGuestData(userData);
        dispatch(setGuest(userData));
        return { guest: userData };
      } else {
        // For regular users, you might want to call an API to update server data
        // For now, just update local state
        await storeUserData(userData);
        dispatch(setUser(userData));
        return { user: userData };
      }
    } catch (error) {
      const errorMessage = handleApiError(error);
      return rejectWithValue(errorMessage);
    }
  },
);
