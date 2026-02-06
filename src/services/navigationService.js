import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

/**
 * Navigate to a screen from anywhere in the app
 * @param {string} name - Screen name
 * @param {object} params - Navigation params
 */
export function navigate(name, params) {
  if (navigationRef.isReady()) {
    console.log(`🧭 NavigationService: Navigating to ${name}`, params);
    navigationRef.navigate(name, params);
  } else {
    console.error('🧭 NavigationService: Navigation not ready');
  }
}

/**
 * Go back to previous screen
 */
export function goBack() {
  if (navigationRef.isReady() && navigationRef.canGoBack()) {
    console.log('🧭 NavigationService: Going back');
    navigationRef.goBack();
  } else {
    console.error('🧭 NavigationService: Cannot go back');
  }
}

/**
 * Reset navigation state
 * @param {object} state - New navigation state
 */
export function reset(state) {
  if (navigationRef.isReady()) {
    console.log('🧭 NavigationService: Resetting navigation', state);
    navigationRef.reset(state);
  } else {
    console.error('🧭 NavigationService: Navigation not ready');
  }
}

/**
 * Check if navigation is ready
 * @returns {boolean}
 */
export function isReady() {
  return navigationRef.isReady();
}

/**
 * Get current route name
 * @returns {string|undefined}
 */
export function getCurrentRoute() {
  if (navigationRef.isReady()) {
    return navigationRef.getCurrentRoute()?.name;
  }
  return undefined;
}
