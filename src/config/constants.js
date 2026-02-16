import { Platform } from 'react-native';
import { scaleFont, Spacing as ResponsiveSpacing, FontSizes as ResponsiveFontSizes } from '../utils/responsive';

// Function to detect if running on emulator
const isEmulator = () => {
  if (Platform.OS === 'android') {
    return (
      Platform.constants?.Brand === 'google' ||
      Platform.constants?.Model?.includes('sdk') ||
      Platform.constants?.Model?.includes('Emulator') ||
      Platform.constants?.Fingerprint?.includes('generic')
    );
  }
  if (Platform.OS === 'ios') {
    return Platform.constants?.simulator || false;
  }
  return false;
};

// Get the appropriate network configuration
const getNetworkConfig = () => {
  if (__DEV__) {
    if (isEmulator()) {
      return {
        baseUrl: 'https://quickchatindia.com/api',
        socketUrl: 'https://quickchatindia.com',
      };
    } else {
      return {
        baseUrl: 'https://quickchatindia.com/api',
        socketUrl: 'https://quickchatindia.com',
      };
    }
  } else {
    return {
      baseUrl: 'https://quickchatindia.com/api',
      socketUrl: 'https://quickchatindia.com',
    };
  }
};

const currentNetworkConfig = getNetworkConfig();

// API Configuration
export const API_CONFIG = {
  BASE_URL: currentNetworkConfig.baseUrl,
  SOCKET_URL: currentNetworkConfig.socketUrl,
  TIMEOUT: 10000,
};

// App Configuration
export const APP_CONFIG = {
  APP_NAME: 'QuickChat',
  VERSION: '1.0.0',
  SUPPORT_EMAIL: 'support@quickchat.com',
};

// Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKENS: 'auth_tokens',
  USER_DATA: 'user_data',
  USER_INFO: 'user_data', // Alias for backward compatibility
  GUEST_DATA: 'guest_data',
  SETTINGS: 'app_settings',
  THEME: 'app_theme',
  FCM_TOKEN: '@quickchat_fcm_token',
  NOTIFICATION_PREFERENCES: '@quickchat_notification_preferences',
  PAYMENT_PREFERENCES: '@quickchat_payment_preferences',
  DOCUMENT_CACHE: '@quickchat_document_cache',
};

// Modern Color Palette - Using #1AB5AF as Primary
export const COLORS = {
  // Primary Brand Colors - Using #1AB5AF
  primary: '#1AB5AF', // Main teal color
  primaryLight: '#4DD0C7',
  primaryDark: '#159A8C',
  primaryDarker: '#0F6B5F',

  // Web Primary Colors (for compatibility)
  webPrimary: {
    50: '#f0fdfc',
    100: '#ccfbf1',
    200: '#99f6e4',
    300: '#5eead4',
    400: '#2dd4bf',
    500: '#1AB5AF', // Main teal
    600: '#0d9488',
    700: '#0f766e',
    800: '#115e59',
    900: '#134e4a',
  },

  // Secondary Colors - Matching web app
  secondary: '#22c55e', // Success green
  secondaryLight: '#4ade80',
  secondaryDark: '#16a34a',

  // Accent Colors
  accent: '#f59e0b', // Warning orange
  accentLight: '#fbbf24',
  accentDark: '#d97706',

  // Semantic Colors
  success: '#22c55e',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#1AB5AF',

  // Text Colors
  textPrimary: '#1f2937',
  textSecondary: '#6b7280',
  textLight: '#ffffff',
  textMuted: '#9ca3af',

  // Background Colors - Dark theme like web
  background: '#18191A', // Dark background like web
  backgroundSecondary: '#242526',
  backgroundTertiary: '#3A3B3C',
  surface: '#FFFFFF', // White cards
  surfaceElevated: '#FFFFFF',

  // Text Colors
  textPrimary: '#18191A', // Dark text on light surfaces
  textSecondary: '#65676B',
  textTertiary: '#8A8D91',
  textLight: '#FFFFFF', // White text on dark surfaces

  // Border Colors
  border: '#CED0D4',
  borderLight: '#E4E6EB',
  borderDark: '#8A8D91',

  // Status Colors
  error: '#ef4444',
  errorLight: '#fee2e2',
  success: '#22c55e',
  successLight: '#dcfce7',
  warning: '#f59e0b',
  warningLight: '#fef3c7',
  info: '#1AB5AF',
  infoLight: '#f0fdfc',

  // Web App Specific Colors
  webPrimary: {
    50: '#f0fdfc',
    100: '#ccfbf1',
    200: '#99f6e4',
    300: '#5eead4',
    400: '#2dd4bf',
    500: '#1AB5AF',
    600: '#0d9488',
    700: '#0f766e',
    800: '#115e59',
    900: '#134e4a',
  },

  webSecondary: {
    50: '#F0F2F5',
    100: '#E4E6EB',
    200: '#CED0D4',
    300: '#B8BBBF',
    400: '#8A8D91',
    500: '#65676B',
    600: '#4E4F50',
    700: '#3A3B3C',
    800: '#242526',
    900: '#18191A',
  },

  // Gradient Colors for Modern Effects
  gradients: {
    primary: ['#1AB5AF', '#2dd4bf'],
    secondary: ['#06D6A0', '#22C55E'],
    accent: ['#F472B6', '#FB7185'],
    warm: ['#F59E0B', '#EF4444'],
    cool: ['#06B6D4', '#1AB5AF'],
    health: ['#22C55E', '#06D6A0'],
    premium: ['#8B5CF6', '#EC4899'],
  },

  // Neumorphism Colors
  neomorphism: {
    light: '#FFFFFF',
    dark: '#E2E8F0',
    shadow: 'rgba(148, 163, 184, 0.25)',
    highlight: 'rgba(255, 255, 255, 0.8)',
  },

  // Dark theme colors
  dark: {
    primary: '#1AB5AF',
    secondary: '#06D6A0',
    accent: '#F472B6',
    background: '#0F172A',
    surface: '#1E293B',
    textPrimary: '#F8FAFC',
    textSecondary: '#CBD5E1',
    error: '#EF4444',
    success: '#22C55E',
    warning: '#F59E0B',
    info: '#1AB5AF',
  },
};

// Modern Spacing System - Based on 8px grid
export const SPACING = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
  xxxl: 64,
  huge: 96,
};

// Modern Typography Scale - Accessible and Readable
export const FONT_SIZES = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  display: 40,
  hero: 48,
};

// Font Weights for Better Hierarchy
export const FONT_WEIGHTS = {
  light: '300',
  regular: '400',
  medium: '500',
  semibold: '600',
  bold: '700',
  extrabold: '800',
};

// Modern Border Radius - Softer and More Organic
export const BORDER_RADIUS = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
};

// Elevation/Shadow System for Depth
export const ELEVATION = {
  none: {
    shadowColor: 'transparent',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0,
    shadowRadius: 0,
    elevation: 0,
  },
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
};

// Animation Durations
export const ANIMATION = {
  fast: 200,
  normal: 300,
  slow: 500,
};

// Screen Dimensions
export const SCREEN = {
  width: 0, // Will be set dynamically
  height: 0, // Will be set dynamically
};

// Consultation Types
export const CONSULTATION_TYPES = {
  CHAT: 'chat',
  AUDIO: 'audio',
  VIDEO: 'video',
};

// Consultation Status
export const CONSULTATION_STATUS = {
  PENDING: 'pending',
  ONGOING: 'ongoing',
  COMPLETED: 'completed',
  CANCELLED: 'cancelled',
  NO_ANSWER: 'no_answer',
  MISSED: 'missed',
};

// User Roles
export const USER_ROLES = {
  GUEST: 'guest',
  USER: 'user',
  PROVIDER: 'provider',
  ADMIN: 'admin',
};

// Notification Types
export const NOTIFICATION_TYPES = {
  CONSULTATION: 'consultation',
  MESSAGE: 'message',
  STATUS: 'status',
  PAYMENT: 'payment',
  EARNING: 'earning',
  SYSTEM: 'system',
};

// Socket Events
export const SOCKET_EVENTS = {
  // Connection
  CONNECT: 'connect',
  DISCONNECT: 'disconnect',

  // Consultation
  CONSULTATION_JOIN: 'consultation:join',
  CONSULTATION_MESSAGE: 'consultation:message',
  CONSULTATION_STARTED: 'consultation:started',
  CONSULTATION_ENDED: 'consultation:ended',
  CONSULTATION_INCOMING_CALL: 'consultation:incoming-call',

  // WebRTC
  WEBRTC_OFFER: 'webrtc:offer',
  WEBRTC_ANSWER: 'webrtc:answer',
  WEBRTC_ICE_CANDIDATE: 'webrtc:ice-candidate',

  // Billing
  BILLING_JOIN_ROOM: 'billing:join-room',
  BILLING_UPDATE: 'billing:update',
  BILLING_STARTED: 'billing:started',
  BILLING_TERMINATED: 'billing:terminated',

  // User Status
  USER_ONLINE: 'user:online',
  USER_OFFLINE: 'user:offline',

  // Typing
  TYPING_START: 'typing:start',
  TYPING_STOP: 'typing:stop',
};

// Error Messages
export const ERROR_MESSAGES = {
  NETWORK_ERROR: 'Network error. Please check your connection.',
  UNAUTHORIZED: 'Session expired. Please login again.',
  FORBIDDEN: 'You do not have permission to perform this action.',
  NOT_FOUND: 'The requested resource was not found.',
  SERVER_ERROR: 'Server error. Please try again later.',
  VALIDATION_ERROR: 'Please check your input and try again.',
  INSUFFICIENT_FUNDS: 'Insufficient wallet balance.',
  CONSULTATION_NOT_FOUND: 'Consultation not found.',
  PROVIDER_OFFLINE: 'Provider is currently offline.',
  CALL_FAILED: 'Failed to establish call connection.',
  UNKNOWN_ERROR: 'An unexpected error occurred.',
};

// Success Messages
export const SUCCESS_MESSAGES = {
  LOGIN_SUCCESS: 'Login successful!',
  REGISTRATION_SUCCESS: 'Registration successful!',
  PROFILE_UPDATED: 'Profile updated successfully!',
  CONSULTATION_CREATED: 'Consultation request sent!',
  CONSULTATION_ENDED: 'Consultation ended successfully!',
  RATING_SUBMITTED: 'Rating submitted successfully!',
  FUNDS_ADDED: 'Funds added to wallet successfully!',
  PHOTO_UPLOADED: 'Photo uploaded successfully!',
};

// Validation Rules
export const VALIDATION = {
  MOBILE_REGEX: /^[6-9]\d{9}$/,
  EMAIL_REGEX: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  PASSWORD_MIN_LENGTH: 6,
  OTP_LENGTH: 6,
  MIN_RATING: 1,
  MAX_RATING: 5,
  MIN_WALLET_AMOUNT: 100,
  MAX_WALLET_AMOUNT: 50000,
};

// Permissions
export const PERMISSIONS = {
  CAMERA: 'android.permission.CAMERA',
  RECORD_AUDIO: 'android.permission.RECORD_AUDIO',
  WRITE_EXTERNAL_STORAGE: 'android.permission.WRITE_EXTERNAL_STORAGE',
  READ_EXTERNAL_STORAGE: 'android.permission.READ_EXTERNAL_STORAGE',
};
