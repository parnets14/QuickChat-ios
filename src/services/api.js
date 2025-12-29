import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, STORAGE_KEYS, ERROR_MESSAGES } from '../config/constants';

// Create axios instance
const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to add auth token
api.interceptors.request.use(
  async (config) => {
    try {
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (tokens) {
        const { accessToken } = JSON.parse(tokens);
        config.headers.Authorization = `Bearer ${accessToken}`;
      }
    } catch (error) {
      console.error('Error getting auth token:', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Response interceptor to handle token refresh
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        if (tokens) {
          const { refreshToken } = JSON.parse(tokens);
          
          const response = await axios.post(`${API_CONFIG.BASE_URL}/auth/refresh-token`, {
            refreshToken,
          });

          const newTokens = response.data.tokens;
          await AsyncStorage.setItem(STORAGE_KEYS.AUTH_TOKENS, JSON.stringify(newTokens));

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        await AsyncStorage.multiRemove([STORAGE_KEYS.AUTH_TOKENS, STORAGE_KEYS.USER_DATA]);
        // You can dispatch a logout action here if using Redux
        console.error('Token refresh failed:', refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// API service methods
export const apiService = {
  // Auth endpoints
  sendOTP: (data) => api.post('/auth/send-otp', data),
  verifyOTP: (data) => api.post('/auth/verify-otp', data),
  register: (data) => api.post('/auth/register', data),
  login: (data) => api.post('/auth/login', data),
  // Test backend connection
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  refreshToken: (refreshToken) => api.post('/auth/refresh-token', { refreshToken }),
  updateFCMToken: (fcmToken) => api.post('/auth/fcm-token', { fcmToken }),

  // Guest Auth endpoints (separate from main auth)
  sendGuestOTP: (data) => api.post('/guest-auth/send-otp', data),
  registerGuest: (data) => api.post('/guest-auth/register', data),
  loginGuest: (data) => api.post('/guest-auth/login', data),

  // User endpoints
  searchProviders: (params) => api.get('/users/search', { params }),
  getProviderProfile: (id) => api.get(`/users/profile/${id}`),
  updateProfile: (data) => api.put('/users/profile', data),
  uploadProfilePhoto: (formData) => api.post('/users/profile-photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  uploadAadhar: (formData) => api.post('/users/aadhar', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  uploadPortfolio: (formData) => api.post('/users/portfolio', formData, {
    headers: { 'Content-Type': 'multipart/form-data' }
  }),
  becomeProvider: (data) => api.post('/users/become-provider', data),
  updateProviderSettings: (data) => api.put('/users/provider-settings', data),
  toggleVisibility: () => api.put('/users/toggle-visibility'),
  getDashboard: () => api.get('/users/dashboard'),
  updateBankDetails: (data) => api.put('/users/bank-details', data),
  getDocuments: () => api.get('/users/documents'),

  // Consultation endpoints
  createConsultation: (data) => api.post('/consultations', data),
  getConsultations: (params) => api.get('/consultations', { params }),
  getConsultation: (id) => api.get(`/consultations/${id}`),
  getConsultationHistory: (params) => api.get('/consultations/history', { params }),
  startConsultation: (id) => api.put(`/consultations/${id}/start`),
  endConsultation: (id) => api.put(`/consultations/${id}/end`),
  cancelConsultation: (id) => api.put(`/consultations/${id}/cancel`),
  submitRating: (id, data) => api.post(`/consultations/${id}/rating`, data),
  getProviderRatings: (providerId, params) => api.get(`/consultations/provider/${providerId}/ratings`, { params }),
  
  // Consultation messaging
  sendConsultationMessage: (data) => api.post('/consultations/messages', data),
  getConsultationMessages: (consultationId, params) => api.get(`/consultations/${consultationId}/messages`, { params }),
  
  // Call management
  acceptCall: (data) => api.post('/consultations/accept-call', data),
  declineCall: (data) => api.post('/consultations/decline-call', data),

  // Real-time billing endpoints
  checkAffordability: (data) => api.post('/billing/check-affordability', data),
  startBilling: (data) => api.post('/billing/start', data),
  acceptCall: (data) => api.post('/billing/accept', data),
  billMinute: (data) => api.post('/billing/bill-minute', data),
  endBilling: (data) => api.post('/billing/end', data),
  getBillingStatus: (id) => api.get(`/billing/status/${id}`),
  getOngoingConsultations: () => api.get('/billing/ongoing'),

  // Wallet endpoints
  getWalletBalance: () => api.get('/wallet/balance'),
  getTransactions: (params) => api.get('/payment/transactions', { params }),

  // Guest endpoints
  getGuestBalance: () => api.get('/guest-wallet/balance'),

  // Notification endpoints
  getNotifications: (params) => api.get('/notifications', { params }),
  markNotificationAsRead: (id) => api.put(`/notifications/${id}/read`),
  deleteNotification: (id) => api.delete(`/notifications/${id}`),

  // Earnings endpoints (for providers)
  getEarnings: (params) => api.get('/earnings', { params }),
  getEarningsDashboard: () => api.get('/earnings/dashboard'),
  requestWithdrawal: (data) => api.post('/earnings/withdraw', data),
  getWithdrawals: (params) => api.get('/payment/withdrawals', { params }),

  // Categories
  getCategories: () => api.get('/categories'),

  // Chat endpoints
  getChatHistory: (providerId) => api.get(`/chat/history/${providerId}`),
  sendChatMessage: (data) => api.post('/chat/send', data),
  getConversations: () => api.get('/chat/conversations'),
  markMessagesAsRead: (data) => api.post('/chat/mark-read', data),

  // Reviews
  getReviews: (params) => api.get('/reviews', { params }),
  getProviderReviews: (providerId, params) => api.get(`/reviews/provider/${providerId}`, { params }),
};

// Utility function to fix image URLs for mobile
export const fixImageUrl = (url) => {
  if (!url) return null;
  
  // If URL contains localhost, replace with the actual IP
  if (url.includes('localhost:5001')) {
    return url.replace('localhost:5001', '192.168.1.29:5001');
  }
  
  // If URL is relative, prepend the base URL
  if (url.startsWith('/uploads/')) {
    const baseUrl = __DEV__ ? 'http://192.168.1.29:5001' : 'https://skillhub-a00h.onrender.com';
    return `${baseUrl}${url}`;
  }
  
  return url;
};

// Error handler utility
export const handleApiError = (error) => {
  if (error.response) {
    // Server responded with error status
    const { status, data } = error.response;
    
    switch (status) {
      case 400:
        return data.message || ERROR_MESSAGES.VALIDATION_ERROR;
      case 401:
        return ERROR_MESSAGES.UNAUTHORIZED;
      case 403:
        return ERROR_MESSAGES.FORBIDDEN;
      case 404:
        return ERROR_MESSAGES.NOT_FOUND;
      case 500:
        return ERROR_MESSAGES.SERVER_ERROR;
      default:
        return data.message || ERROR_MESSAGES.UNKNOWN_ERROR;
    }
  } else if (error.request) {
    // Network error
    return ERROR_MESSAGES.NETWORK_ERROR;
  } else {
    // Other error
    return error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
  }
};

export default api;