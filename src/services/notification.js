// Mock Firebase messaging for development
const mockMessaging = () => ({
  requestPermission: async () => 1, // AUTHORIZED
  getToken: async () => 'mock-fcm-token-' + Date.now(),
  onTokenRefresh: (callback) => {
    // Mock token refresh
    setTimeout(() => callback('mock-refreshed-token-' + Date.now()), 5000);
  },
  onMessage: (callback) => {
    console.log('[MockFirebase] Message listener registered');
  },
  setBackgroundMessageHandler: (callback) => {
    console.log('[MockFirebase] Background message handler set');
  },
  onNotificationOpenedApp: (callback) => {
    console.log('[MockFirebase] Notification opened app listener registered');
  },
  getInitialNotification: async () => null,
  AuthorizationStatus: {
    AUTHORIZED: 1,
    PROVISIONAL: 2,
  }
});

// Mock PushNotification
const mockPushNotification = {
  configure: (config) => {
    console.log('[MockPushNotification] Configured');
    if (config.onRegister) {
      setTimeout(() => config.onRegister({ token: 'mock-token' }), 100);
    }
  },
  createChannel: (channel, callback) => {
    console.log('[MockPushNotification] Channel created:', channel.channelId);
    if (callback) callback(true);
  },
  localNotification: (notification) => {
    console.log('[MockPushNotification] Local notification:', notification.title);
  },
  localNotificationSchedule: (notification) => {
    console.log('[MockPushNotification] Scheduled notification:', notification.title);
  },
  cancelAllLocalNotifications: () => {
    console.log('[MockPushNotification] All notifications cancelled');
  },
  cancelLocalNotifications: (options) => {
    console.log('[MockPushNotification] Notification cancelled:', options);
  },
};

// Use mocks instead of real Firebase
const messaging = mockMessaging;
const PushNotification = mockPushNotification;
import { Platform, Alert, PermissionsAndroid } from 'react-native';
import { apiService } from './api';

class NotificationService {
  constructor() {
    this.isInitialized = false;
    this.fcmToken = null;
  }

  async initialize() {
    if (this.isInitialized) return;

    try {
      // Request permission
      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      if (!enabled) {
        console.log('Push notification permission denied');
        return;
      }

      // Configure local notifications
      this.configurePushNotification();

      // Get FCM token
      await this.getFCMToken();

      // Set up message handlers
      this.setupMessageHandlers();

      // Listen for token refresh
      messaging().onTokenRefresh(this.onTokenRefresh.bind(this));

      this.isInitialized = true;
      console.log('Notification service initialized');
    } catch (error) {
      console.error('Error initializing notification service:', error);
    }
  }

  configurePushNotification() {
    PushNotification.configure({
      // Called when Token is generated (iOS and Android)
      onRegister: (token) => {
        console.log('PushNotification token:', token);
      },

      // Called when a remote is received or opened/clicked
      onNotification: (notification) => {
        console.log('PushNotification received:', notification);
        
        // Handle notification tap
        if (notification.userInteraction) {
          this.handleNotificationTap(notification);
        }
      },

      // Called when Registered Action is pressed and invokeApp is false, if true onNotification will be called
      onAction: (notification) => {
        console.log('PushNotification action:', notification.action);
        this.handleNotificationAction(notification);
      },

      // Should the initial notification be popped automatically
      popInitialNotification: true,

      // Permissions
      permissions: {
        alert: true,
        badge: true,
        sound: true,
      },

      // Should channel be created for Android
      requestPermissions: Platform.OS === 'ios',
    });

    // Create notification channels for Android
    if (Platform.OS === 'android') {
      this.createNotificationChannels();
    }
  }

  createNotificationChannels() {
    PushNotification.createChannel(
      {
        channelId: 'consultation-calls',
        channelName: 'Consultation Calls',
        channelDescription: 'Incoming consultation call notifications',
        playSound: true,
        soundName: 'ringtone.mp3',
        importance: 4,
        vibrate: true,
      },
      (created) => console.log(`Consultation calls channel created: ${created}`)
    );

    PushNotification.createChannel(
      {
        channelId: 'messages',
        channelName: 'Messages',
        channelDescription: 'New message notifications',
        playSound: true,
        soundName: 'default',
        importance: 3,
        vibrate: true,
      },
      (created) => console.log(`Messages channel created: ${created}`)
    );

    PushNotification.createChannel(
      {
        channelId: 'general',
        channelName: 'General',
        channelDescription: 'General app notifications',
        playSound: true,
        soundName: 'default',
        importance: 3,
        vibrate: false,
      },
      (created) => console.log(`General channel created: ${created}`)
    );
  }

  async getFCMToken() {
    try {
      const token = await messaging().getToken();
      if (token) {
        this.fcmToken = token;
        console.log('FCM Token:', token);
        
        // Send token to backend
        await this.updateFCMToken(token);
      }
    } catch (error) {
      console.error('Error getting FCM token:', error);
    }
  }

  async updateFCMToken(token) {
    try {
      await apiService.updateFCMToken(token);
      console.log('FCM token updated on server');
    } catch (error) {
      console.error('Error updating FCM token on server:', error);
    }
  }

  onTokenRefresh(token) {
    console.log('FCM token refreshed:', token);
    this.fcmToken = token;
    this.updateFCMToken(token);
  }

  setupMessageHandlers() {
    // Handle foreground messages
    messaging().onMessage(this.handleForegroundMessage.bind(this));

    // Handle background messages
    messaging().setBackgroundMessageHandler(this.handleBackgroundMessage.bind(this));

    // Handle notification opened app
    messaging().onNotificationOpenedApp(this.handleNotificationOpenedApp.bind(this));

    // Check if app was opened from a notification
    messaging()
      .getInitialNotification()
      .then(this.handleInitialNotification.bind(this));
  }

  handleForegroundMessage(message) {
    console.log('Foreground message received:', message);

    const { notification, data } = message;
    
    // Show local notification for foreground messages
    this.showLocalNotification({
      title: notification?.title || 'QuickChat',
      message: notification?.body || 'New notification',
      data: data || {},
      channelId: this.getChannelId(data?.type),
    });
  }

  async handleBackgroundMessage(message) {
    console.log('Background message received:', message);
    
    const { data } = message;
    
    // Handle specific notification types
    switch (data?.type) {
      case 'consultation_request':
        this.showIncomingCallNotification(data);
        break;
      case 'consultation_started':
        this.showConsultationStartedNotification(data);
        break;
      case 'message':
        this.showMessageNotification(data);
        break;
      default:
        console.log('Unhandled background message type:', data?.type);
    }
  }

  handleNotificationOpenedApp(message) {
    console.log('Notification opened app:', message);
    this.navigateFromNotification(message.data);
  }

  handleInitialNotification(message) {
    if (message) {
      console.log('App opened from notification:', message);
      // Delay navigation to ensure app is fully loaded
      setTimeout(() => {
        this.navigateFromNotification(message.data);
      }, 2000);
    }
  }

  handleNotificationTap(notification) {
    console.log('Notification tapped:', notification);
    if (notification.data) {
      this.navigateFromNotification(notification.data);
    }
  }

  handleNotificationAction(notification) {
    const { action, data } = notification;
    
    switch (action) {
      case 'Accept':
        this.handleAcceptCall(data);
        break;
      case 'Decline':
        this.handleDeclineCall(data);
        break;
      case 'Reply':
        this.handleReplyMessage(data);
        break;
      default:
        console.log('Unhandled notification action:', action);
    }
  }

  navigateFromNotification(data) {
    // This would be implemented with navigation service
    console.log('Navigate from notification:', data);
    
    // Example navigation logic:
    // switch (data?.type) {
    //   case 'consultation_request':
    //   case 'consultation_started':
    //     NavigationService.navigate('ConsultationRoom', {
    //       consultationId: data.consultationId
    //     });
    //     break;
    //   case 'message':
    //     NavigationService.navigate('Chat', {
    //       chatId: data.chatId
    //     });
    //     break;
    // }
  }

  showLocalNotification({ title, message, data, channelId = 'general', actions = [] }) {
    PushNotification.localNotification({
      title,
      message,
      playSound: true,
      soundName: 'default',
      userInfo: data,
      channelId,
      actions,
      category: data?.category || 'general',
    });
  }

  showIncomingCallNotification(data) {
    const { consultationId, clientName, providerName, callType } = data;
    
    PushNotification.localNotification({
      title: 'Incoming Consultation',
      message: `${clientName || providerName} wants to start a ${callType} consultation`,
      playSound: true,
      soundName: 'ringtone.mp3',
      channelId: 'consultation-calls',
      category: 'call',
      userInfo: data,
      actions: ['Accept', 'Decline'],
      ongoing: true,
      priority: 'max',
      importance: 'high',
    });
  }

  showConsultationStartedNotification(data) {
    const { consultationId, partnerName } = data;
    
    PushNotification.localNotification({
      title: 'Consultation Started',
      message: `Your consultation with ${partnerName} has started`,
      playSound: true,
      soundName: 'default',
      channelId: 'general',
      userInfo: data,
    });
  }

  showMessageNotification(data) {
    const { senderName, message, consultationId } = data;
    
    PushNotification.localNotification({
      title: senderName || 'New Message',
      message: message || 'You have a new message',
      playSound: true,
      soundName: 'default',
      channelId: 'messages',
      userInfo: data,
      actions: ['Reply'],
    });
  }

  getChannelId(type) {
    switch (type) {
      case 'consultation_request':
      case 'consultation_started':
        return 'consultation-calls';
      case 'message':
        return 'messages';
      default:
        return 'general';
    }
  }

  async handleAcceptCall(data) {
    try {
      // Call API to accept consultation
      await apiService.acceptCall({
        consultationId: data.consultationId,
        callType: data.callType,
      });
      
      // Navigate to consultation room
      this.navigateFromNotification(data);
    } catch (error) {
      console.error('Error accepting call:', error);
      Alert.alert('Error', 'Failed to accept call');
    }
  }

  async handleDeclineCall(data) {
    try {
      // Call API to decline consultation
      await apiService.declineCall({
        consultationId: data.consultationId,
        reason: 'declined_by_user',
      });
    } catch (error) {
      console.error('Error declining call:', error);
    }
  }

  handleReplyMessage(data) {
    // Navigate to chat screen for quick reply
    this.navigateFromNotification(data);
  }

  // Clear all notifications
  clearAllNotifications() {
    PushNotification.cancelAllLocalNotifications();
  }

  // Clear specific notification
  clearNotification(notificationId) {
    PushNotification.cancelLocalNotifications({ id: notificationId });
  }

  // Schedule local notification
  scheduleNotification({ title, message, date, data = {} }) {
    PushNotification.localNotificationSchedule({
      title,
      message,
      date,
      userInfo: data,
      playSound: true,
      soundName: 'default',
    });
  }

  // Get notification permissions status
  async getPermissionStatus() {
    const authStatus = await messaging().requestPermission();
    return authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
           authStatus === messaging.AuthorizationStatus.PROVISIONAL;
  }

  // Request notification permissions
  async requestPermissions() {
    try {
      if (Platform.OS === 'android') {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        return granted === PermissionsAndroid.RESULTS.GRANTED;
      } else {
        const authStatus = await messaging().requestPermission();
        return authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
               authStatus === messaging.AuthorizationStatus.PROVISIONAL;
      }
    } catch (error) {
      console.error('Error requesting notification permissions:', error);
      return false;
    }
  }
}

// Export singleton instance
export default new NotificationService();