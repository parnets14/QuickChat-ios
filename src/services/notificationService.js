import { Alert, Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { STORAGE_KEYS } from '../config/constants';
import { apiService } from './api';

// Conditional Firebase import - only if configured
let messaging = null;
try {
  messaging = require('@react-native-firebase/messaging').default;
} catch (error) {
  console.warn(
    '⚠️ Firebase messaging not configured. Push notifications will be disabled.',
  );
}

class NotificationService {
  constructor() {
    this.fcmToken = null;
    this.isInitialized = false;
    this.listeners = new Map();
  }

  // Initialize FCM
  async initialize() {
    if (this.isInitialized) return;

    try {
      console.log('🔔 Initializing notification service...');

      // Check if Firebase messaging is available
      if (!messaging) {
        console.warn(
          '⚠️ Firebase messaging not available. Skipping push notification setup.',
        );
        return false;
      }

      // Request permission
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.warn('⚠️ Push notification permission denied');
        return false;
      }

      console.log('✅ Push notification permission granted');

      // Get FCM token
      await this.getFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

      // Set up token refresh listener
      this.setupTokenRefreshListener();

      this.isInitialized = true;
      console.log('✅ Notification service initialized');
      return true;
    } catch (error) {
      console.error('❌ Failed to initialize notifications:', error);
      return false;
    }
  }

  // Get FCM token
  async getFCMToken() {
    try {
      if (!messaging) return null;

      const token = await messaging().getToken();
      if (token) {
        this.fcmToken = token;
        console.log('📱 FCM Token:', token.substring(0, 20) + '...');

        // Store token locally
        await AsyncStorage.setItem(STORAGE_KEYS.FCM_TOKEN, token);

        // Send token to backend
        await this.registerTokenWithBackend(token);

        return token;
      }
    } catch (error) {
      console.error('❌ Error getting FCM token:', error);
    }
    return null;
  }

  // Register token with backend
  async registerTokenWithBackend(token) {
    try {
      await apiService.post('/notifications/register-token', {
        fcmToken: token,
        platform: Platform.OS,
        deviceInfo: {
          platform: Platform.OS,
          version: Platform.Version,
        },
      });
      console.log('✅ FCM token registered with backend');
    } catch (error) {
      console.error('❌ Failed to register FCM token with backend:', error);
    }
  }

  // Setup message handlers
  setupMessageHandlers() {
    if (!messaging) return;

    // Handle foreground messages
    messaging().onMessage(async remoteMessage => {
      console.log('🔔 Foreground message received:', remoteMessage);
      this.handleForegroundMessage(remoteMessage);
    });

    // Handle background/quit state messages
    messaging().onNotificationOpenedApp(remoteMessage => {
      console.log('🔔 Notification opened app:', remoteMessage);
      this.handleNotificationPress(remoteMessage);
    });

    // Handle app opened from quit state
    messaging()
      .getInitialNotification()
      .then(remoteMessage => {
        if (remoteMessage) {
          console.log('🔔 App opened from quit state:', remoteMessage);
          this.handleNotificationPress(remoteMessage);
        }
      });
  }

  // Setup token refresh listener
  setupTokenRefreshListener() {
    if (!messaging) return;

    messaging().onTokenRefresh(token => {
      console.log('🔄 FCM token refreshed:', token.substring(0, 20) + '...');
      this.fcmToken = token;
      AsyncStorage.setItem(STORAGE_KEYS.FCM_TOKEN, token);
      this.registerTokenWithBackend(token);
    });
  }

  // Handle foreground messages
  handleForegroundMessage(remoteMessage) {
    const { notification, data } = remoteMessage;

    // Show local notification for foreground messages
    Alert.alert(
      notification?.title || 'New Notification',
      notification?.body || 'You have a new notification',
      [
        { text: 'Dismiss', style: 'cancel' },
        {
          text: 'View',
          onPress: () => this.handleNotificationPress(remoteMessage),
        },
      ],
    );

    // Emit to listeners
    this.emit('foreground_message', remoteMessage);
  }

  // Handle notification press
  handleNotificationPress(remoteMessage) {
    const { data } = remoteMessage;

    console.log('👆 Notification pressed:', data);

    // Handle different notification types
    switch (data?.type) {
      case 'consultation_request':
        this.emit('navigate', {
          screen: 'Consultations',
          params: { consultationId: data.consultationId },
        });
        break;
      case 'consultation_accepted':
        this.emit('navigate', {
          screen: 'ConsultationRoom',
          params: { consultationId: data.consultationId },
        });
        break;
      case 'new_message':
        this.emit('navigate', {
          screen: 'ChatRoom',
          params: { conversationId: data.conversationId },
        });
        break;
      case 'payment_success':
        this.emit('navigate', { screen: 'Wallet' });
        break;
      case 'withdrawal_processed':
        this.emit('navigate', {
          screen: 'Wallet',
          params: { tab: 'withdrawals' },
        });
        break;
      default:
        this.emit('navigate', { screen: 'Home' });
    }
  }

  // Send notification to specific user
  async sendNotification(userId, notification) {
    try {
      const response = await apiService.post('/notifications/send', {
        userId,
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        type: notification.type || 'general',
      });

      console.log('✅ Notification sent:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Failed to send notification:', error);
      throw error;
    }
  }

  // Send bulk notifications
  async sendBulkNotifications(userIds, notification) {
    try {
      const response = await apiService.post('/notifications/send-bulk', {
        userIds,
        title: notification.title,
        body: notification.body,
        data: notification.data || {},
        type: notification.type || 'general',
      });

      console.log('✅ Bulk notifications sent:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Failed to send bulk notifications:', error);
      throw error;
    }
  }

  // Get notification history
  async getNotificationHistory(page = 1, limit = 20) {
    try {
      const response = await apiService.get('/notifications/history', {
        params: { page, limit },
      });
      return response.data;
    } catch (error) {
      console.error('❌ Failed to get notification history:', error);
      throw error;
    }
  }

  // Mark notification as read
  async markAsRead(notificationId) {
    try {
      await apiService.put(`/notifications/${notificationId}/read`);
      console.log('✅ Notification marked as read:', notificationId);
    } catch (error) {
      console.error('❌ Failed to mark notification as read:', error);
    }
  }

  // Mark all notifications as read
  async markAllAsRead() {
    try {
      await apiService.put('/notifications/mark-all-read');
      console.log('✅ All notifications marked as read');
    } catch (error) {
      console.error('❌ Failed to mark all notifications as read:', error);
    }
  }

  // Get unread count
  async getUnreadCount() {
    try {
      const response = await apiService.get('/notifications/unread-count');
      return response.data.count || 0;
    } catch (error) {
      console.error('❌ Failed to get unread count:', error);
      return 0;
    }
  }

  // Update notification preferences
  async updatePreferences(preferences) {
    try {
      const response = await apiService.put(
        '/notifications/preferences',
        preferences,
      );
      console.log('✅ Notification preferences updated:', response.data);
      return response.data;
    } catch (error) {
      console.error('❌ Failed to update notification preferences:', error);
      throw error;
    }
  }

  // Get notification preferences
  async getPreferences() {
    try {
      const response = await apiService.get('/notifications/preferences');
      return response.data;
    } catch (error) {
      console.error('❌ Failed to get notification preferences:', error);
      return {
        consultations: true,
        messages: true,
        payments: true,
        marketing: false,
      };
    }
  }

  // Event listener management
  addListener(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);
  }

  removeListener(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('❌ Error in notification listener:', error);
        }
      });
    }
  }

  // Cleanup
  cleanup() {
    this.listeners.clear();
    this.isInitialized = false;
    console.log('🧹 Notification service cleaned up');
  }

  // Check if notifications are enabled
  async isNotificationEnabled() {
    try {
      if (!messaging) {
        console.log('ℹ️ Firebase messaging not configured');
        return false;
      }

      const authStatus = await messaging().hasPermission();
      return (
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL
      );
    } catch (error) {
      console.log('ℹ️ Could not check notification permission:', error.message);
      return false;
    }
  }

  // Request permission again
  async requestPermission() {
    try {
      if (!messaging) {
        console.log(
          'ℹ️ Firebase messaging not configured, skipping notification permissions',
        );
        return false;
      }

      const authStatus = await messaging().requestPermission();
      return (
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL
      );
    } catch (error) {
      console.log(
        'ℹ️ Notification permission request failed (Firebase not configured):',
        error.message,
      );
      return false;
    }
  }

  // Show incoming call notification
  showIncomingCallNotification(callData) {
    const callerName =
      callData.fromName || callData.clientName || 'Unknown Caller';
    const callType = callData.callType || callData.type || 'audio';

    Alert.alert(
      `Incoming ${callType} call`,
      `${callerName} is calling you`,
      [
        { text: 'Decline', style: 'destructive' },
        { text: 'Accept', style: 'default' },
      ],
      {
        cancelable: false,
        userInterfaceStyle: 'dark', // iOS dark mode support
      },
    );
  }
}

export default new NotificationService();
