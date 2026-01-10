import React, { useEffect } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { useSelector, useDispatch } from 'react-redux';

import AuthNavigator from './AuthNavigator';
import MainNavigator from './MainNavigator';
import LoadingSpinner from '../components/common/LoadingSpinner';
import IncomingCallProvider from '../components/providers/IncomingCallProvider';
import {
  selectIsAuthenticated,
  selectIsGuest,
  selectAuthLoading,
} from '../store/slices/authSlice';
import { autoLogin } from '../store/actions/authActions';

const Stack = createStackNavigator();

const AppNavigator = () => {
  const dispatch = useDispatch();
  const isAuthenticated = useSelector(selectIsAuthenticated);
  const isGuest = useSelector(selectIsGuest);
  const loading = useSelector(selectAuthLoading);

  // Debug logging for auth state changes
  useEffect(() => {
    console.log('🔍 DEBUG: Auth state changed:', {
      isAuthenticated,
      isGuest,
      loading,
      showingNavigator: isAuthenticated
        ? 'Main (Regular User)'
        : isGuest
        ? 'GuestMain (Guest User)'
        : 'Auth',
    });
  }, [isAuthenticated, isGuest, loading]);

  useEffect(() => {
    // Check for stored credentials on app start
    // CRITICAL FIX: Only run autoLogin once and not during registration flow
    console.log('🔍 DEBUG: Dispatching autoLogin on app start');

    // Add a small delay to prevent interference with registration flow
    const autoLoginTimer = setTimeout(() => {
      dispatch(autoLogin());
    }, 100);

    return () => {
      clearTimeout(autoLoginTimer);
    };
  }, [dispatch]);

  // Show loading screen while checking authentication
  if (loading) {
    return <LoadingSpinner overlay text="Loading..." />;
  }

  return (
    <NavigationContainer>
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
