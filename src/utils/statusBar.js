import { StatusBar, Platform } from 'react-native';
import { COLORS } from '../config/constants';

/**
 * Global Status Bar Configuration
 * Provides consistent status bar styling across all screens
 */

export const StatusBarConfig = {
  // Primary theme (teal background)
  primary: {
    barStyle: 'light-content',
    backgroundColor: COLORS.primary,
    translucent: false,
  },
  
  // Light theme (white background)
  light: {
    barStyle: 'dark-content',
    backgroundColor: COLORS.surface,
    translucent: false,
  },
  
  // Dark theme
  dark: {
    barStyle: 'light-content',
    backgroundColor: COLORS.background,
    translucent: false,
  },
  
  // Transparent
  transparent: {
    barStyle: 'light-content',
    backgroundColor: 'transparent',
    translucent: true,
  },
};

/**
 * Apply status bar configuration
 * @param {string} theme - Theme name (primary, light, dark, transparent)
 */
export const applyStatusBarConfig = (theme = 'primary') => {
  const config = StatusBarConfig[theme] || StatusBarConfig.primary;
  
  StatusBar.setBarStyle(config.barStyle, true);
  
  if (Platform.OS === 'android') {
    StatusBar.setBackgroundColor(config.backgroundColor, true);
    StatusBar.setTranslucent(config.translucent);
  }
};

/**
 * Status Bar Component for consistent usage
 */
export const AppStatusBar = ({ theme = 'primary' }) => {
  const config = StatusBarConfig[theme] || StatusBarConfig.primary;
  
  return (
    <StatusBar
      barStyle={config.barStyle}
      backgroundColor={config.backgroundColor}
      translucent={config.translucent}
    />
  );
};

export default AppStatusBar;