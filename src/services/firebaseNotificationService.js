import messaging from '@react-native-firebase/messaging';
import { Platform, PermissionsAndroid } from 'react-native';
import { store } from '../store/store';
import api from './api';

class FirebaseNotificationService {
  constructor() {
    this.isInitialized = false;
    this.fcmToken = null;
    this.unsubscribeOnMessage = null;
    this.unsubscribeOnTokenRefresh = null;
    this.pendingCallData = null; // Store call data when app is in background
  }

  async initialize() {
    if (this.isInitialized) {
      console.log('Firebase notification service already initialized');
      return;
    }

    try {
      console.log('🔔 Initializing Firebase notification service...');

      // Request permission
      const authStatus = await this.requestPermission();
      if (!authStatus) {
        console.log('❌ Push notification permission denied');
        return false;
      }

      console.log('✅ Push notification permission granted');

      // Get FCM token but DON'T register with backend yet
      await this.getFCMToken(false); // false = don't register with backend

      // Set up message handlers
      this.setupMessageHandlers();

      // Listen for token refresh
      this.setupTokenRefreshListener();

      // Check if app was opened from a notification
      this.checkInitialNotification();

      this.isInitialized = true;
      console.log('✅ Firebase notification service initialized (token NOT registered yet)');
      return true;
    } catch (error) {
      console.error('❌ Error initializing Firebase notification service:', error);
      return false;
    }
  }

  async requestPermission() {
    try {
      if (Platform.OS === 'android' && Platform.Version >= 33) {
        // Android 13+ requires explicit permission
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS
        );
        if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
          console.log('Android notification permission denied');
          return false;
        }
      }

      const authStatus = await messaging().requestPermission();
      const enabled =
        authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
        authStatus === messaging.AuthorizationStatus.PROVISIONAL;

      return enabled;
    } catch (error) {
      console.error('Error requesting notification permission:', error);
      return false;
    }
  }

  async getFCMToken(registerWithBackend = true) {
    try {
      if (Platform.OS === 'ios') {
        await messaging().registerDeviceForRemoteMessages();
      }
      const token = await messaging().getToken();
      if (token) {
        this.fcmToken = token;
        console.log('📱 FCM Token obtained:', token.substring(0, 20) + '...');
        
        // Only send token to backend if explicitly requested
        if (registerWithBackend) {
          await this.registerTokenWithBackend(token);
        } else {
          console.log('⏸️  Token obtained but NOT registered with backend (waiting for login)');
        }
        return token;
      } else {
        console.log('⚠️ No FCM token available');
        return null;
      }
    } catch (error) {
      console.error('❌ Error getting FCM token:', error);
      return null;
    }
  }

  // New method: Register token after login
  async registerTokenAfterLogin() {
    try {
      console.log('🔐 User logged in, registering FCM token with backend...');
      
      // Initialize if not already done
      if (!this.isInitialized) {
        await this.initialize();
      }

      // Get token if we don't have it
      if (!this.fcmToken) {
        await this.getFCMToken(false);
      }

      // Register with backend
      if (this.fcmToken) {
        await this.registerTokenWithBackend(this.fcmToken);
        console.log('✅ FCM token registered after login');
        return true;
      } else {
        console.log('⚠️ No FCM token available to register');
        return false;
      }
    } catch (error) {
      console.error('❌ Error registering token after login:', error);
      return false;
    }
  }

  async registerTokenWithBackend(token) {
    try {
      const state = store.getState();
      const isGuest = state.auth.user?.isGuest;
      
      // Determine the correct endpoint based on user type
      const endpoint = isGuest ? '/guest-auth/fcm-token' : '/auth/fcm-token';
      
      const response = await api.post(endpoint, { fcmToken: token });
      
      if (response.data.success) {
        console.log('✅ FCM token registered with backend');
      } else {
        console.log('⚠️ Failed to register FCM token:', response.data.message);
      }
    } catch (error) {
      console.error('❌ Error registering FCM token with backend:', error.message);
    }
  }

  setupTokenRefreshListener() {
    this.unsubscribeOnTokenRefresh = messaging().onTokenRefresh(async (token) => {
      console.log('🔄 FCM token refreshed:', token.substring(0, 20) + '...');
      this.fcmToken = token;
      
      // Only register if user is logged in
      const state = store.getState();
      const isLoggedIn = state.auth.isAuthenticated;
      
      if (isLoggedIn) {
        await this.registerTokenWithBackend(token);
      } else {
        console.log('⏸️  Token refreshed but user not logged in, skipping registration');
      }
    });
  }

  setupMessageHandlers() {
    // Handle foreground messages
    this.unsubscribeOnMessage = messaging().onMessage(async (remoteMessage) => {
      console.log('📨 Foreground message received:', remoteMessage);
      this.handleForegroundMessage(remoteMessage);
    });

    // Handle background messages (set in index.js)
    messaging().setBackgroundMessageHandler(async (remoteMessage) => {
      console.log('📨 Background message received:', remoteMessage);
      this.handleBackgroundMessage(remoteMessage);
    });

    // Handle notification opened app
    messaging().onNotificationOpenedApp((remoteMessage) => {
      console.log('📱 Notification opened app:', remoteMessage);
      this.handleNotificationTap(remoteMessage);
    });
  }

  async checkInitialNotification() {
    const remoteMessage = await messaging().getInitialNotification();
    if (remoteMessage) {
      console.log('📱 App opened from notification:', remoteMessage);
      
      // Play ringtone if it's an incoming call
      if (remoteMessage.data?.type === 'consultation' && remoteMessage.data?.action === 'incoming_call') {
        console.log('📞 App opened from call notification - starting ringtone');
        const ringtoneService = require('./ringtoneService').default;
        ringtoneService.startRingtone();
      }
      
      // Delay navigation to ensure app is fully loaded
      setTimeout(() => {
        this.handleNotificationTap(remoteMessage);
      }, 2000);
    }
  }

  handleForegroundMessage(remoteMessage) {
    const { notification, data } = remoteMessage;
    
    console.log('📨 Foreground notification received:', {
      hasNotification: !!notification,
      notificationTitle: notification?.title,
      notificationBody: notification?.body,
      hasData: !!data,
      dataKeys: data ? Object.keys(data) : [],
      dataTitle: data?.title,
      dataBody: data?.body,
      dataType: data?.type,
      dataAction: data?.action,
      fullData: data,
    });

    // CRITICAL: Extract title and body from BOTH sources
    // Backend sends in both notification and data payloads for maximum compatibility
    const title = notification?.title || data?.title;
    const body = notification?.body || data?.body;

    console.log('📨 Extracted notification content:', { title, body, action: data?.action, type: data?.type });

    // CRITICAL: Handle incoming call with custom in-app notification
    if (data?.type === 'consultation' && data?.action === 'incoming_call') {
      console.log('📞 Incoming call notification in foreground - starting ringtone');
      const ringtoneService = require('./ringtoneService').default;
      ringtoneService.startRingtone();
      
      // Show custom in-app notification for call
      const inAppNotificationManager = require('./inAppNotificationManager').default;
      inAppNotificationManager.showCallNotification({
        callerName: data.fromName || data.callerName || 'User',
        callType: data.callType || 'video',
        onAccept: () => {
          console.log('📞 Call accepted from in-app notification');
          inAppNotificationManager.hide();
          this.handleNotificationTap(remoteMessage);
        },
        consultationId: data.consultationId,
      });
      
      return; // Don't show default alert for incoming calls
    }

    // Handle chat messages with custom in-app notification
    // Check multiple possible indicators for message notifications
    const isMessageNotification = 
      (data?.type === 'consultation' && data?.action === 'new_message') ||
      (data?.action === 'new_message') ||
      (title && (title.toLowerCase().includes('message') || title.toLowerCase().includes('new message')));

    console.log('💬 Message detection:', {
      isMessageNotification,
      dataType: data?.type,
      dataAction: data?.action,
      titleCheck: title ? title.toLowerCase().includes('message') : false,
    });

    if (isMessageNotification) {
      console.log('💬 Message notification detected in foreground - showing custom notification');
      const inAppNotificationManager = require('./inAppNotificationManager').default;
      
      // Extract sender name from various possible locations
      const senderName = data?.senderName || 
                        data?.fromName || 
                        data?.callerName ||
                        (title ? title.replace('New message from ', '').replace('Message from ', '') : null) ||
                        'User';
      
      // Extract message from various possible locations
      const messageText = body || 
                         data?.message || 
                         'New message';
      
      console.log('💬 Showing message notification:', { 
        senderName, 
        messageText: messageText.substring(0, 50),
        hasBody: !!body,
        hasDataMessage: !!data?.message,
      });
      
      inAppNotificationManager.showMessageNotification({
        senderName: senderName,
        message: messageText,
        onPress: () => {
          console.log('💬 Message notification tapped');
          inAppNotificationManager.hide();
          this.handleNotificationTap(remoteMessage);
        },
      });
      return;
    }

    // For other notifications, show custom in-app notification
    if (title || body) {
      console.log('📬 Showing generic notification:', { title, body: body?.substring(0, 50) });
      const inAppNotificationManager = require('./inAppNotificationManager').default;
      inAppNotificationManager.show({
        title: title || 'QuickChat',
        message: body || 'New notification',
        type: 'info',
        onPress: () => {
          console.log('📬 Notification tapped');
          inAppNotificationManager.hide();
          this.handleNotificationTap(remoteMessage);
        },
      });
    } else {
      console.log('⚠️ No notification content found (no title or body in data or notification object)');
      console.log('⚠️ Full message structure:', JSON.stringify(remoteMessage, null, 2));
    }

    // Handle specific notification types
    this.handleNotificationByType(data);
  }

  handleBackgroundMessage(remoteMessage) {
    const { data } = remoteMessage;
    console.log('📨 Background notification data:', data);
    
    // CRITICAL: Play ringtone for incoming call notifications
    if (data?.type === 'consultation' && data?.action === 'incoming_call') {
      console.log('📞 Incoming call notification in background - starting ringtone');
      const ringtoneService = require('./ringtoneService').default;
      ringtoneService.startRingtone();
      
      // Store call data for when app opens
      this.pendingCallData = data;
    }
    
    // Background messages are automatically displayed by the system
    // We just log them here for debugging
    this.handleNotificationByType(data);
  }

  handleNotificationByType(data) {
    if (!data) return;

    const { type, action, consultationId, callType, fromName } = data;

    switch (type) {
      case 'consultation':
        if (action === 'incoming_call') {
          console.log('📞 Incoming call notification:', {
            consultationId,
            callType,
            fromName
          });
          // The notification will be handled by the system with custom sound
          // When tapped, it will open the app to the incoming call screen
        } else if (action === 'new_message') {
          console.log('💬 New message notification');
          // Update unread count or show in-app notification
        }
        break;
      
      case 'wallet':
        console.log('💰 Wallet notification:', action);
        // Could refresh wallet balance
        break;
      
      case 'admin':
        console.log('👤 Admin notification:', action);
        // Could show important admin messages
        break;
      
      default:
        console.log('📬 General notification:', type);
    }
  }

  handleNotificationTap(remoteMessage) {
    const { data } = remoteMessage;
    
    if (!data) {
      console.log('⚠️ No data in notification');
      return;
    }

    console.log('👆 Notification tapped, data:', data);

    // Navigate based on notification type
    const { type, consultationId, action, callType, fromName, from, callerName } = data;

    switch (type) {
      case 'consultation':
        if (action === 'incoming_call' && consultationId) {
          console.log('🔗 Navigate to incoming call screen:', consultationId);
          
          // Ensure ringtone is playing
          const ringtoneService = require('./ringtoneService').default;
          if (!ringtoneService.isRingtoneActive()) {
            ringtoneService.startRingtone();
          }
          
          // Import navigation service dynamically to avoid circular dependencies
          import('../navigation/NavigationService').then((NavigationService) => {
            NavigationService.default.navigate('ConsultationRoom', {
              consultationId,
              mode: callType || 'video',
              consultationType: callType || 'video',
              isIncomingCall: true,
              providerId: from,
              providerName: fromName || callerName || 'User',
              clientName: fromName || callerName || 'User',
              fromNotification: true, // Flag to indicate opened from notification
            });
          }).catch(error => {
            console.error('❌ Navigation error:', error);
          });
        } else if (consultationId) {
          console.log('🔗 Navigate to consultation:', consultationId);
          import('../navigation/NavigationService').then((NavigationService) => {
            NavigationService.default.navigate('ConsultationRoom', { consultationId });
          }).catch(error => {
            console.error('❌ Navigation error:', error);
          });
        }
        break;
      
      case 'wallet':
        console.log('🔗 Navigate to wallet');
        import('../navigation/NavigationService').then((NavigationService) => {
          NavigationService.default.navigate('Wallet');
        }).catch(error => {
          console.error('❌ Navigation error:', error);
        });
        break;
      
      default:
        console.log('🔗 Navigate to notifications');
        // NavigationService.navigate('Notifications');
    }
  }

  async removeFCMToken() {
    try {
      if (this.fcmToken) {
        // Optionally notify backend to remove token
        const state = store.getState();
        const isGuest = state.auth.user?.isGuest;
        const endpoint = isGuest ? '/guest-auth/logout' : '/auth/logout';
        
        await api.post(endpoint, { fcmToken: this.fcmToken });
        console.log('✅ FCM token removed from backend');
      }
      
      // Delete token from Firebase
      await messaging().deleteToken();
      this.fcmToken = null;
      console.log('✅ FCM token deleted locally');
    } catch (error) {
      console.error('❌ Error removing FCM token:', error);
    }
  }

  cleanup() {
    if (this.unsubscribeOnMessage) {
      this.unsubscribeOnMessage();
    }
    if (this.unsubscribeOnTokenRefresh) {
      this.unsubscribeOnTokenRefresh();
    }
    this.isInitialized = false;
    console.log('🧹 Firebase notification service cleaned up');
  }

  // Get current FCM token
  getToken() {
    return this.fcmToken;
  }

  // Check if notifications are enabled
  async isNotificationEnabled() {
    try {
      const authStatus = await messaging().hasPermission();
      return authStatus === messaging.AuthorizationStatus.AUTHORIZED ||
             authStatus === messaging.AuthorizationStatus.PROVISIONAL;
    } catch (error) {
      console.error('Error checking notification status:', error);
      return false;
    }
  }
}

// Export singleton instance
export default new FirebaseNotificationService();
