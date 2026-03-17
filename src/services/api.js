import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { API_CONFIG, STORAGE_KEYS, ERROR_MESSAGES } from '../config/constants';
import networkService from './networkService';

// Create axios instance
const api = axios.create({
  baseURL: API_CONFIG.BASE_URL,
  timeout: API_CONFIG.TIMEOUT,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Network-aware request queue
let requestQueue = [];
let isProcessingQueue = false;

// Add network change listener for API requests
networkService.addListener((event, data) => {
  console.log('🌐 API service received network event:', event);

  if (event === 'connected' || event === 'reconnect') {
    processRequestQueue();
  }
});

// Process queued requests when network is restored
const processRequestQueue = async () => {
  if (isProcessingQueue || requestQueue.length === 0) return;

  isProcessingQueue = true;
  console.log(`🌐 Processing ${requestQueue.length} queued API requests...`);

  const queue = [...requestQueue];
  requestQueue = [];

  for (const { config, resolve, reject } of queue) {
    try {
      const response = await api(config);
      resolve(response);
    } catch (error) {
      reject(error);
    }
  }

  isProcessingQueue = false;
};

// Request interceptor to add auth token
api.interceptors.request.use(
  async config => {
    console.log('🌐 Making API request:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      baseURL: config.baseURL,
      fullURL: `${config.baseURL}${config.url}`,
    });

    // Skip auth for public upload endpoints during registration
    const publicEndpoints = [
      '/users/upload-profile-photo',
      '/users/upload-aadhar',
      '/auth/send-otp',
      '/auth/verify-otp',
      '/auth/login',
    ];
    
    const isPublicEndpoint = publicEndpoints.some(endpoint => 
      config.url?.includes(endpoint)
    );

    if (isPublicEndpoint) {
      console.log('🔓 Public endpoint - skipping auth token');
      return config;
    }

    try {
      // Check for regular user tokens first
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      if (tokens) {
        const { accessToken } = JSON.parse(tokens);
        config.headers.Authorization = `Bearer ${accessToken}`;
        console.log('🔑 Using regular user token for API request');
      } else {
        // Check for guest tokens
        const guestData = await AsyncStorage.getItem(STORAGE_KEYS.GUEST_DATA);
        if (guestData) {
          const guest = JSON.parse(guestData);
          if (guest.token) {
            config.headers.Authorization = `Bearer ${guest.token}`;
            console.log('🔑 Using guest user token for API request');
          }
        }
      }
    } catch (error) {
      console.error('Error getting auth token:', error);
    }
    return config;
  },
  error => {
    console.error('🌐 Request interceptor error:', error);
    return Promise.reject(error);
  },
);

// Response interceptor to handle token refresh and network errors
api.interceptors.response.use(
  response => {
    console.log('✅ API response received:', {
      status: response.status,
      url: response.config.url,
      method: response.config.method?.toUpperCase(),
    });
    return response;
  },
  async error => {
    console.error('❌ API response error:', {
      message: error.message,
      status: error.response?.status,
      url: error.config?.url,
      method: error.config?.method?.toUpperCase(),
      code: error.code,
    });

    const originalRequest = error.config;

    // Handle network errors
    if (!error.response && error.code === 'NETWORK_ERROR') {
      console.log('🌐 Network error detected, checking connectivity...');

      const networkState = await networkService.checkConnection();
      if (!networkState.isConnected) {
        console.log('🌐 No network connection, queuing request...');

        return new Promise((resolve, reject) => {
          requestQueue.push({
            config: originalRequest,
            resolve,
            reject,
          });
        });
      }
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        if (tokens) {
          const { refreshToken } = JSON.parse(tokens);

          const response = await axios.post(
            `${API_CONFIG.BASE_URL}/auth/refresh-token`,
            {
              refreshToken,
            },
          );

          const newTokens = response.data.tokens;
          await AsyncStorage.setItem(
            STORAGE_KEYS.AUTH_TOKENS,
            JSON.stringify(newTokens),
          );

          // Retry original request with new token
          originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Refresh failed, redirect to login
        await AsyncStorage.multiRemove([
          STORAGE_KEYS.AUTH_TOKENS,
          STORAGE_KEYS.USER_DATA,
        ]);
        // You can dispatch a logout action here if using Redux
        console.error('Token refresh failed:', refreshError);
      }
    }

    return Promise.reject(error);
  },
);

// API service methods
export const apiService = {
  // Auth endpoints
  sendOTP: data => api.post('/auth/send-otp', data),
  verifyOTP: data => api.post('/auth/verify-otp', data),
  register: data => api.post('/auth/register', data),
  login: data => api.post('/auth/login', data),
  // Test backend connection
  getMe: () => api.get('/auth/me'),
  logout: () => api.post('/auth/logout'),
  refreshToken: refreshToken =>
    api.post('/auth/refresh-token', { refreshToken }),
  updateFCMToken: fcmToken => api.post('/auth/fcm-token', { fcmToken }),

  // Guest Auth endpoints (separate from main auth)
  sendGuestOTP: data => api.post('/guest-auth/send-otp', data),
  registerGuest: data => api.post('/guest-auth/register', data),
  loginGuest: data => api.post('/guest-auth/login', data),

  // User endpoints
  searchProviders: params => api.get('/users/search', { params }),
  getProviderProfile: id => api.get(`/users/profile/${id}`),
  updateProfile: data => api.put('/users/profile', data),
  
  // Public upload endpoints (for registration - no auth required)
  uploadProfilePhotoPublic: formData =>
    api.post('/users/upload-profile-photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadAadharPublic: formData =>
    api.post('/users/upload-aadhar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadPortfolioPublic: formData =>
    api.post('/users/upload-profile-photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  
  // Authenticated upload endpoints (for profile updates - auth required)
  uploadProfilePhoto: formData =>
    api.post('/users/profile-photo', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadAadhar: formData =>
    api.post('/users/aadhar-upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  uploadPortfolio: formData =>
    api.post('/users/portfolio', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  becomeProvider: data => api.post('/users/become-provider', data),
  updateProviderSettings: data => api.put('/users/provider-settings', data),
  toggleVisibility: () => api.put('/users/toggle-visibility'),
  getDashboard: () => api.get('/users/dashboard'),
  updateBankDetails: data => api.put('/users/bank-details', data),
  getBankDetails: () => api.get('/users/bank-details'),
  getDocuments: () => api.get('/users/documents'),
  getVerificationStatus: () => api.get('/users/verification-status'),

  // Consultation endpoints (for audio/video calls only)
  createConsultation: data => api.post('/consultations', data),
  getConsultations: params => api.get('/consultations', { params }),
  getConsultation: id => api.get(`/consultations/${id}`),
  getConsultationHistory: params =>
    api.get('/consultations/history', { params }),
  startConsultation: id => api.put(`/consultations/${id}/start`),
  endConsultation: id => api.put(`/consultations/${id}/end`),
  cancelConsultation: id => api.put(`/consultations/${id}/cancel`),
  approveConsultation: id => api.put(`/consultations/${id}/approve`),
  rejectConsultation: id => api.put(`/consultations/${id}/reject`),
  submitRating: (id, data) => api.post(`/consultations/${id}/rating`, data),
  getProviderRatings: (providerId, params) =>
    api.get(`/consultations/provider/${providerId}/ratings`, { params }),

  // Reports & Blocking
  submitReport: data => api.post('/reports', data),
  getBlockedUsers: () => api.get('/reports/blocked'),
  unblockUser: userId => api.delete(`/reports/blocked/${userId}`),

  // Support Chat
  startSupportChat: data => api.post('/support/chat', data),
  sendSupportMessage: (chatId, data) => api.post(`/support/chat/${chatId}/message`, data),
  getSupportChatHistory: chatId => api.get(`/support/chat/${chatId}`),
  getMySupportChat: () => api.get('/support/my-chat'),

  // Call management
  acceptCall: data => api.post('/consultations/accept-call', data),
  declineCall: data => api.post('/consultations/decline-call', data),

  // Real-time billing endpoints
  checkAffordability: data => api.post('/billing/check-affordability', data),
  startBilling: data => api.post('/billing/start', data),
  acceptCall: data => api.post('/billing/accept', data),
  billMinute: data => api.post('/billing/bill-minute', data),
  endBilling: data => api.post('/billing/end', data),
  getBillingStatus: id => api.get(`/billing/status/${id}`),
  getOngoingConsultations: () => api.get('/billing/ongoing'),

  // Wallet endpoints
  getWalletBalance: () => api.get('/wallet/balance'),
  getTransactions: params => api.get('/payment/transactions', { params }),

  // Guest endpoints
  getGuestBalance: () => api.get('/guest-wallet/balance'),

  // Notification endpoints
  getNotifications: params => api.get('/notifications', { params }),
  markNotificationAsRead: id => api.put(`/notifications/${id}/read`),
  deleteNotification: id => api.delete(`/notifications/${id}`),

  // Earnings endpoints (for providers)
  getEarnings: params => api.get('/earnings', { params }),
  getEarningsDashboard: () => api.get('/earnings/dashboard'),
  requestWithdrawal: data => api.post('/earnings/withdraw', data),
  getWithdrawals: params => api.get('/payment/withdrawals', { params }),

  // Categories
  getCategories: () => api.get('/categories'),
  // Chat endpoints (for text messaging)
  getChatHistory: providerId => api.get(`/chat/history/${providerId}`),
  sendChatMessage: data => api.post('/chat/send', data),
  getConversations: () => api.get('/chat/list'),
  markMessagesAsRead: data => api.post('/chat/mark-read', data),
  getChatNotifications: () => api.get('/chat/notifications'),

  // Reviews
  getReviews: params => api.get('/reviews', { params }),
  getProviderReviews: (providerId, params) =>
    api.get(`/reviews/provider/${providerId}`, { params }),
  createReview: data => api.post('/reviews', data),

  // Document management
  updateDocument: (documentId, formData) =>
    api.put(`/users/documents/${documentId}`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
  deleteDocument: documentId => api.delete(`/users/documents/${documentId}`),

  // Withdrawal history
  getWithdrawalHistory: params =>
    api.get('/wallet/withdrawal-history', { params }),
};

// Utility function to fix image URLs for mobile
export const fixImageUrl = url => {
  if (!url) return null;

  // If URL is relative, prepend the base URL
  if (url.startsWith('/uploads/')) {
    const baseUrl = API_CONFIG.SOCKET_URL;
    return `${baseUrl}${url}`;
  }

  // If URL contains old IPs or localhost, replace with current config
  if (
    url.includes('localhost:5001') ||
    url.includes('192.168.1.60:5001') ||
    url.includes('192.168.0.127:5001') ||
    url.includes('192.168.1.39:5001') ||
    url.includes('10.0.2.2:5001')
  ) {
    // Replace old development URLs with production URL
    const oldPattern =
      /https?:\/\/(localhost|192\.168\.1\.60|192\.168\.0\.127|192\.168\.1\.39|10\.0\.2\.2):5001/g;
    return url.replace(oldPattern, API_CONFIG.SOCKET_URL);
  }

  return url;
};

// Error handler utility
export const handleApiError = error => {
  console.log('🔍 DEBUG: handleApiError called with:', error);

  if (error.response) {
    // Server responded with error status
    const { status, data } = error.response;
    console.log('🔍 DEBUG: Error response data:', data);

    // Extract the specific error message
    const errorMessage = data.error || data.message || data;
    console.log('🔍 DEBUG: Extracted error message:', errorMessage);

    switch (status) {
      case 400:
        // Return specific error message for validation errors
        return errorMessage || ERROR_MESSAGES.VALIDATION_ERROR;
      case 401:
        return errorMessage || ERROR_MESSAGES.UNAUTHORIZED;
      case 403:
        return errorMessage || ERROR_MESSAGES.FORBIDDEN;
      case 404:
        return errorMessage || ERROR_MESSAGES.NOT_FOUND;
      case 429:
        // Rate limiting error
        return errorMessage || 'Too many requests. Please try again later.';
      case 500:
        return errorMessage || ERROR_MESSAGES.SERVER_ERROR;
      default:
        return errorMessage || ERROR_MESSAGES.UNKNOWN_ERROR;
    }
  } else if (error.request) {
    // Network error - check if it's due to network connectivity
    if (error.code === 'NETWORK_ERROR' || error.code === 'ECONNABORTED') {
      return 'Network connection lost. Please check your internet connection and try again.';
    }
    return ERROR_MESSAGES.NETWORK_ERROR;
  } else {
    // Other error
    return error.message || ERROR_MESSAGES.UNKNOWN_ERROR;
  }
};

export default api;
