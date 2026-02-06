import React, { useEffect, useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector, useDispatch } from 'react-redux';

import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import SplashScreen from '../screens/auth/SplashScreen';
import LoadingSpinner from '../components/common/LoadingSpinner';
import IncomingCallProvider from '../components/providers/IncomingCallProvider';
import {
  selectIsAuthenticated,
  selectIsGuest,
  selectAuthLoading,
} from '../store/slices/authSlice';
import { autoLogin } from '../store/actions/authActions';
import { navigationRef } from '../services/navigationService';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isGuest = useSelector(selectIsGuest);
  const loading = useSelector(selectAuthLoading);
  const [showSplash, setShowSplash] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);

  // Debug logging for auth state changes
  useEffect(() => {
    console.log('🔍 DEBUG: Auth state changed:', {
      isAuthenticated,
      isGuest,
      loading,
      showSplash,
      authChecked,
      showingNavigator: showSplash 
        ? 'Splash Screen'
        : isAuthenticated
        ? 'Main (Regular User)'
        : isGuest
        ? 'GuestMain (Guest User)'
        : 'Auth',
    });
  }, [isAuthenticated, isGuest, loading, showSplash, authChecked]);

  // Handle splash screen completion and auth check
  const handleSplashComplete = async () => {
    console.log('🚀 Splash completed, checking authentication...');
    
    if (!authChecked) {
      // Check for stored credentials
      try {
        await dispatch(autoLogin()).unwrap();
        console.log('✅ AutoLogin completed successfully');
      } catch (error) {
        console.log('❌ AutoLogin failed or no stored credentials:', error);
      }
      setAuthChecked(true);
    }
    
    // Hide splash screen after auth check
    setShowSplash(false);
  };

  // Show splash screen first
  if (showSplash) {
    return (
      <NavigationContainer ref={navigationRef}>
        <SplashScreen onComplete={handleSplashComplete} />
      </NavigationContainer>
    );
  }

  // Show loading screen while checking authentication
  if (loading && authChecked) {
    return <LoadingSpinner overlay text="Loading..." />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      <IncomingCallProvider>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isAuthenticated && !isGuest ? (
            <Stack.Screen name="Main" component={MainNavigator} />
          ) : isGuest ? (
            <Stack.Screen
              name="GuestMain"
              component={MainNavigator}
              initialParams={{ initialRoute: 'GuestTabs' }}
            />
          ) : (
            <Stack.Screen name="Auth" component={AuthNavigator} />
          )}
        </Stack.Navigator>
      </IncomingCallProvider>
    </NavigationContainer>
  );
};

export default AppNavigator;
