// API Configuration
export const API_BASE_URL = 'http://192.168.1.29:5001/api';

// API Endpoints
export const API_ENDPOINTS = {
  // Auth
  LOGIN: '/auth/login',
  REGISTER: '/auth/register',
  LOGOUT: '/auth/logout',
  
  // User
  PROFILE: '/users/profile',
  UPDATE_PROFILE: '/users/profile',
  
  // Consultations
  CONSULTATIONS: '/consultations',
  CREATE_CONSULTATION: '/consultations',
  JOIN_CONSULTATION: '/consultations/join',
  
  // Earnings
  EARNINGS_OVERVIEW: '/earnings/overview',
  EARNINGS_TRANSACTIONS: '/earnings/transactions',
  EARNINGS_WITHDRAWALS: '/earnings/withdrawals',
  EARNINGS_WITHDRAW: '/earnings/withdraw',
  EARNINGS_ADD_MONEY: '/earnings/add-money',
  EARNINGS_WITHDRAWAL_LIMITS: '/earnings/withdrawal-limits',
  
  // Reviews
  REVIEWS: '/reviews',
  PROVIDER_REVIEWS: '/reviews/provider',
  
  // Documents (when implemented)
  DOCUMENTS: '/documents',
  UPLOAD_DOCUMENT: '/documents/upload',
  
  // Chat/Messages
  MESSAGES: '/consultations/:id/messages',
};

// HTTP Methods
export const HTTP_METHODS = {
  GET: 'GET',
  POST: 'POST',
  PUT: 'PUT',
  DELETE: 'DELETE',
  PATCH: 'PATCH',
};

// Request Headers
export const getAuthHeaders = (token) => ({
  'Authorization': `Bearer ${token}`,
  'Content-Type': 'application/json',
});

// API Helper Functions
export const buildUrl = (endpoint, params = {}) => {
  let url = `${API_BASE_URL}${endpoint}`;
  
  // Replace path parameters
  Object.keys(params).forEach(key => {
    url = url.replace(`:${key}`, params[key]);
  });
  
  return url;
};

export const buildQueryString = (params) => {
  const searchParams = new URLSearchParams();
  Object.keys(params).forEach(key => {
    if (params[key] !== undefined && params[key] !== null) {
      searchParams.append(key, params[key]);
    }
  });
  return searchParams.toString();
};

// API Request Helper
export const apiRequest = async (endpoint, options = {}) => {
  const {
    method = 'GET',
    body,
    headers = {},
    params = {},
    query = {},
  } = options;

  let url = buildUrl(endpoint, params);
  
  if (Object.keys(query).length > 0) {
    url += `?${buildQueryString(query)}`;
  }

  const config = {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...headers,
    },
  };

  if (body && method !== 'GET') {
    config.body = typeof body === 'string' ? body : JSON.stringify(body);
  }

  try {
    const response = await fetch(url, config);
    const data = await response.json();
    
    if (!response.ok) {
      throw new Error(data.message || `HTTP error! status: ${response.status}`);
    }
    
    return data;
  } catch (error) {
    console.error('API Request Error:', error);
    throw error;
  }
};

export default {
  API_BASE_URL,
  API_ENDPOINTS,
  HTTP_METHODS,
  getAuthHeaders,
  buildUrl,
  buildQueryString,
  apiRequest,
};