/**
 * Quick-Chat Mobile App
 * React Native App for Quick-Chat Platform
 *
 * @format
 */

import React from 'react';
import { Provider } from 'react-redux';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { I18nextProvider } from 'react-i18next';
import { store } from './src/store/store';
import AppNavigator from './src/navigation/AppNavigator';
import i18n from './src/i18n'; // Initialize i18n

const App = () => {
  return (
    <SafeAreaProvider>
      <Provider store={store}>
        <I18nextProvider i18n={i18n}>
          <AppNavigator />
        </I18nextProvider>
      </Provider>
    </SafeAreaProvider>
  );
};

export default App;
