import NetInfo from '@react-native-community/netinfo';
import { Alert } from 'react-native';

class NetworkService {
  constructor() {
    this.isConnected = true;
    this.networkType = 'unknown';
    this.listeners = [];
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 5;
    this.reconnectTimeout = null;
    this.isReconnecting = false;

    // Initialize network monitoring
    this.initialize();
  }

  // Initialize network monitoring
  initialize() {
    console.log('🌐 Initializing network service...');

    // Get initial network state
    NetInfo.fetch().then(state => {
      console.log('📡 Initial network state:', state);
      this.isConnected = state.isConnected;
      this.networkType = state.type;
    });

    // Listen for network changes
    this.unsubscribe = NetInfo.addEventListener(state => {
      console.log('📡 Network state changed:', state);
      this.handleNetworkChange(state);
    });
  }

  // Handle network state changes
  handleNetworkChange(state) {
    const wasConnected = this.isConnected;
    const previousType = this.networkType;

    this.isConnected = state.isConnected;
    this.networkType = state.type;

    // Network disconnected
    if (wasConnected && !state.isConnected) {
      console.log('❌ Network disconnected');
      this.notifyListeners('disconnected', state);
      this.showNetworkAlert(
        'No Internet Connection',
        'Please check your internet connection and try again.',
      );
    }

    // Network reconnected
    else if (!wasConnected && state.isConnected) {
      console.log('✅ Network reconnected');
      this.reconnectAttempts = 0;
      this.isReconnecting = false;

      if (this.reconnectTimeout) {
        clearTimeout(this.reconnectTimeout);
        this.reconnectTimeout = null;
      }

      this.notifyListeners('connected', state);
      this.showNetworkAlert(
        'Connection Restored',
        'Internet connection has been restored.',
        'success',
      );

      // Trigger reconnection for all services
      this.handleReconnection();
    }

    // Network type changed (WiFi to Mobile Data or vice versa)
    else if (
      state.isConnected &&
      previousType !== state.type &&
      previousType !== 'unknown'
    ) {
      console.log(`🔄 Network type changed: ${previousType} → ${state.type}`);
      this.notifyListeners('network_changed', state);
      this.showNetworkAlert(
        'Network Changed',
        `Switched to ${this.getNetworkTypeName(state.type)}`,
        'info',
      );

      // Handle network type change (may need reconnection)
      this.handleNetworkTypeChange(previousType, state.type);
    }
  }

  // Handle reconnection after network restoration
  handleReconnection() {
    console.log('🔄 Handling network reconnection...');

    // Notify all listeners to reconnect
    this.notifyListeners('reconnect', {
      isConnected: this.isConnected,
      type: this.networkType,
    });
  }

  // Handle network type changes (WiFi ↔ Mobile Data)
  handleNetworkTypeChange(previousType, newType) {
    console.log('🔄 Handling network type change...');

    // Some services may need to reconnect when network type changes
    // especially WebRTC connections which are sensitive to network changes
    setTimeout(() => {
      this.notifyListeners('network_type_changed', {
        previousType,
        newType,
        isConnected: this.isConnected,
      });
    }, 1000); // Small delay to allow network to stabilize
  }

  // Add network change listener
  addListener(callback) {
    this.listeners.push(callback);

    // Return unsubscribe function
    return () => {
      this.listeners = this.listeners.filter(listener => listener !== callback);
    };
  }

  // Notify all listeners
  notifyListeners(event, data) {
    this.listeners.forEach(callback => {
      try {
        callback(event, data);
      } catch (error) {
        console.error('❌ Error in network listener:', error);
      }
    });
  }

  // Show network status alert
  showNetworkAlert(title, message, type = 'error') {
    // Don't show multiple alerts
    if (this.alertShown) return;

    this.alertShown = true;

    Alert.alert(
      title,
      message,
      [
        {
          text: 'OK',
          onPress: () => {
            this.alertShown = false;
          },
        },
      ],
      { cancelable: false },
    );

    // Auto dismiss after 3 seconds for success/info messages
    if (type !== 'error') {
      setTimeout(() => {
        this.alertShown = false;
      }, 3000);
    }
  }

  // Get user-friendly network type name
  getNetworkTypeName(type) {
    switch (type) {
      case 'wifi':
        return 'WiFi';
      case 'cellular':
        return 'Mobile Data';
      case 'ethernet':
        return 'Ethernet';
      case 'bluetooth':
        return 'Bluetooth';
      case 'wimax':
        return 'WiMAX';
      case 'vpn':
        return 'VPN';
      default:
        return 'Unknown Network';
    }
  }

  // Check if network is available
  async checkConnection() {
    try {
      const state = await NetInfo.fetch();
      this.isConnected = state.isConnected;
      this.networkType = state.type;
      return state;
    } catch (error) {
      console.error('❌ Error checking network connection:', error);
      return { isConnected: false, type: 'unknown' };
    }
  }

  // Get current network state
  getNetworkState() {
    return {
      isConnected: this.isConnected,
      type: this.networkType,
      typeName: this.getNetworkTypeName(this.networkType),
    };
  }

  // Retry connection with exponential backoff
  retryConnection(callback, attempt = 1) {
    if (attempt > this.maxReconnectAttempts) {
      console.log('❌ Max reconnection attempts reached');
      this.showNetworkAlert(
        'Connection Failed',
        'Unable to reconnect after multiple attempts. Please check your internet connection.',
      );
      return;
    }

    const delay = Math.min(1000 * Math.pow(2, attempt - 1), 10000); // Exponential backoff, max 10s
    console.log(
      `🔄 Retrying connection in ${delay}ms (attempt ${attempt}/${this.maxReconnectAttempts})`,
    );

    this.reconnectTimeout = setTimeout(async () => {
      const state = await this.checkConnection();

      if (state.isConnected) {
        console.log('✅ Reconnection successful');
        callback(true);
      } else {
        console.log(`❌ Reconnection attempt ${attempt} failed`);
        this.retryConnection(callback, attempt + 1);
      }
    }, delay);
  }

  // Force reconnection check
  async forceReconnect() {
    console.log('🔄 Forcing reconnection check...');
    const state = await this.checkConnection();

    if (state.isConnected) {
      this.handleReconnection();
      return true;
    } else {
      this.showNetworkAlert(
        'No Connection',
        'Please check your internet connection.',
      );
      return false;
    }
  }

  // Cleanup
  cleanup() {
    console.log('🧹 Cleaning up network service...');

    if (this.unsubscribe) {
      this.unsubscribe();
    }

    if (this.reconnectTimeout) {
      clearTimeout(this.reconnectTimeout);
    }

    this.listeners = [];
  }
}

// Create singleton instance
const networkService = new NetworkService();

export default networkService;
