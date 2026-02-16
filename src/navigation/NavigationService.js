import { createNavigationContainerRef } from '@react-navigation/native';

export const navigationRef = createNavigationContainerRef();

function navigate(name, params) {
  if (navigationRef.isReady()) {
    navigationRef.navigate(name, params);
  } else {
    console.log('⚠️ Navigation not ready, queuing navigation to:', name);
    // Queue the navigation for when the navigator is ready
    setTimeout(() => {
      if (navigationRef.isReady()) {
        navigationRef.navigate(name, params);
      }
    }, 1000);
  }
}

function goBack() {
  if (navigationRef.isReady()) {
    navigationRef.goBack();
  }
}

function reset(state) {
  if (navigationRef.isReady()) {
    navigationRef.reset(state);
  }
}

export default {
  navigate,
  goBack,
  reset,
};
