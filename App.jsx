/**
 * Quick-Chat Mobile App
 * React Native App for Quick-Chat Platform
 *
 * @format
 */

import React, { useEffect } from 'react';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';
import { StatusBar, Platform, Linking } from 'react-native';
import { store } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import InAppNotificationProvider from './src/components/providers/InAppNotificationProvider';
import firebaseNotificationService from './src/services/firebaseNotificationService';
import permissionService from './src/services/permissionService';
import { navigationRef } from './src/services/navigationService';
import i18n from './src/i18n';

const App = () => {
  useEffect(() => {
    // Force status bar color to #1AB5AF on all screens
    StatusBar.setBarStyle('light-content');
    if (Platform.OS === 'android') {
      StatusBar.setBackgroundColor('#1AB5AF');
      StatusBar.setTranslucent(false);
    }

    // CRITICAL: Initialize Firebase notification service immediately
    // This sets up the foreground message handler (onMessage)
    // Token registration happens after login in authActions.js
    console.log('🔔 App.jsx: Initializing Firebase notification service...');
    firebaseNotificationService.initialize().then(() => {
      console.log('✅ App.jsx: Firebase notification service initialized');
    }).catch(error => {
      console.error('❌ App.jsx: Failed to initialize Firebase notifications:', error);
    });

    // Request all permissions on startup
    permissionService.requestAllPermissions().then(() => {
      console.log('✅ App.jsx: Permissions requested');
    });

    // Handle deep links for PhonePe payment redirect
    const handleDeepLink = (event) => {
      const url = event.url;
      console.log('🔗 Deep link received:', url);
      
      if (url && url.includes('payment-success')) {
        const transactionId = url.match(/transactionId=([^&]+)/)?.[1];
        const userId = url.match(/userID=([^&]+)/)?.[1];
        
        console.log('💳 Payment success deep link:', { transactionId, userId });
        
        if (transactionId && navigationRef.current) {
          // Navigate to wallet screen and trigger status check
          // The screen will handle the payment status check
          navigationRef.current.navigate('Main', {
            screen: 'Wallet',
            params: { checkPaymentStatus: true, transactionId, userId }
          });
        }
      }
    };

    // Listen for deep links when app is already open
    const subscription = Linking.addEventListener('url', handleDeepLink);

    // Check if app was opened via deep link
    Linking.getInitialURL().then(url => {
      if (url) {
        console.log('🔗 App opened with URL:', url);
        handleDeepLink({ url });
      }
    });

    return () => {
      subscription.remove();
    };
  }, []);

  return (
    <SafeAreaProvider>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="#1AB5AF"
        translucent={false}
      />
      <Provider store={store}>
        <I18nextProvider i18n={i18n}>
          <InAppNotificationProvider>
            <AppNavigator ref={navigationRef} />
          </InAppNotificationProvider>
        </I18nextProvider>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
