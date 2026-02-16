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
import { StatusBar, Platform } from 'react-native';
import { store } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import InAppNotificationProvider from './src/components/providers/InAppNotificationProvider';
import firebaseNotificationService from './src/services/firebaseNotificationService';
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
            <AppNavigator />
          </InAppNotificationProvider>
        </I18nextProvider>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
