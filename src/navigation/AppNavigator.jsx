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

  useEffect(() => {
    // Check for stored credentials on app start
    dispatch(autoLogin());
  }, [dispatch]);

  // Show loading screen while checking authentication
  if (loading) {
    return <LoadingSpinner overlay text="Loading..." />;
  }

  return (
    <NavigationContainer>
      <IncomingCallProvider>
        <Stack.Navigator screenOptions={{ headerShown: false }}>
          {isAuthenticated || isGuest ? (
            <Stack.Screen name="Main" component={MainNavigator} />
          ) : (
            <Stack.Screen name="Auth" component={AuthNavigator} />
          )}
        </Stack.Navigator>
      </IncomingCallProvider>
    </NavigationContainer>
  );
};

export default AppNavigator;
