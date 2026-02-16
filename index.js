/**
 * @format
 */

import { AppRegistry } from 'react-native';
import messaging from '@react-native-firebase/messaging';
import App from './App';
import { name as appName } from './app.json';

// Register background handler for Firebase Cloud Messaging
messaging().setBackgroundMessageHandler(async remoteMessage => {
  console.log('📨 Background message received in index.js:', remoteMessage);
  
  // Handle the message
  const { notification, data } = remoteMessage;
  
  // Log notification details
  if (notification) {
    console.log('📬 Notification:', notification.title, '-', notification.body);
  }
  
  if (data) {
    console.log('📦 Data:', data);
    
    // CRITICAL: Play ringtone for incoming call notifications
    if (data.type === 'consultation' && data.action === 'incoming_call') {
      console.log('📞 Incoming call notification - starting ringtone');
      
      // Dynamically import ringtone service to avoid initialization issues
      import('./src/services/ringtoneService').then(module => {
        const ringtoneService = module.default;
        ringtoneService.startRingtone();
        console.log('✅ Ringtone started from background handler');
      }).catch(error => {
        console.error('❌ Error starting ringtone:', error);
      });
    }
  }
  
  // The notification will be automatically displayed by the system
  // When user taps it, the app will open and navigate to the call screen
});

AppRegistry.registerComponent(appName, () => App);
