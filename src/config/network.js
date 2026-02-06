import { Platform } from 'react-native';

// Network configuration for different environments
const NETWORK_CONFIG = {
  // Development URLs for different scenarios
  development: {
    // Android emulator - use 10.0.2.2 to access host machine
    emulator: {
      baseUrl: 'https://quickchatindia.com/api',
      socketUrl: 'https://quickchatindia.com',
    },
    // Real device on same network - use actual IP
    device: {
      baseUrl: 'https://quickchatindia.com/api',
      socketUrl: 'https://quickchatindia.com',
    },
    // Localhost for testing
    localhost: {
      baseUrl: 'https://quickchatindia.com/api',
      socketUrl: 'https://quickchatindia.com',
    },
  },
  // Production URLs
  production: {
    baseUrl: 'https://quickchatindia.com/api',
    socketUrl: 'https://quickchatindia.com',
  },
};

// Function to detect if running on emulator
const isEmulator = () => {
  // For Android, check if we're running on emulator
  if (Platform.OS === 'android') {
    // Common emulator indicators
    return (
      Platform.constants?.Brand === 'google' ||
      Platform.constants?.Model?.includes('sdk') ||
      Platform.constants?.Model?.includes('Emulator') ||
      Platform.constants?.Fingerprint?.includes('generic')
    );
  }

  // For iOS simulator
  if (Platform.OS === 'ios') {
    return Platform.constants?.simulator || false;
  }

  return false;
};

// Get the appropriate network configuration
export const getNetworkConfig = () => {
  if (__DEV__) {
    // In development, choose based on device type
    if (isEmulator()) {
      console.log('🤖 Detected emulator - using emulator network config');
      return NETWORK_CONFIG.development.emulator;
    } else {
      console.log('📱 Detected real device - using device network config');
      return NETWORK_CONFIG.development.device;
    }
  } else {
    console.log('🚀 Production mode - using production network config');
    return NETWORK_CONFIG.production;
  }
};

// Export the current configuration
const currentConfig = getNetworkConfig();

export const API_BASE_URL = currentConfig.baseUrl;
export const SOCKET_URL = currentConfig.socketUrl;

// Utility to fix image URLs based on current config
export const fixImageUrl = url => {
  if (!url) return null;

  // If URL is relative, prepend the base URL
  if (url.startsWith('/uploads/')) {
    const baseUrl = currentConfig.socketUrl;
    return `${baseUrl}${url}`;
  }

  // If URL contains old IPs, replace with current config
  if (
    url.includes('localhost:5001') ||
    url.includes('192.168.1.60:5001') ||
    url.includes('192.168.0.127:5001') ||
    url.includes('192.168.1.39:5001') ||
    url.includes('10.0.2.2:5001')
  ) {
    const oldPattern =
      /(localhost|192\.168\.1\.60|192\.168\.0\.127|192\.168\.1\.39|10\.0\.2\.2):5001/g;
    const newHost = currentConfig.socketUrl
      .replace('http://', '')
      .replace('https://', '');
    return url.replace(oldPattern, newHost);
  }

  return url;
};

// Test network connectivity
export const testNetworkConnectivity = async () => {
  try {
    const response = await fetch(currentConfig.socketUrl, {
      method: 'GET',
      timeout: 5000,
    });

    if (response.ok) {
      console.log('✅ Network connectivity test passed');
      return true;
    } else {
      console.log(
        '❌ Network connectivity test failed - server responded with error',
      );
      return false;
    }
  } catch (error) {
    console.log('❌ Network connectivity test failed:', error.message);
    return false;
  }
};

export default {
  API_BASE_URL,
  SOCKET_URL,
  getNetworkConfig,
  fixImageUrl,
  testNetworkConnectivity,
  isEmulator: isEmulator(),
};
