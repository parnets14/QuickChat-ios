/**
 * Clean UI Theme Configuration
 * Centralized theme management for consistent UI
 */

import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from './constants';
import { FontSizes, Spacing, scaleFont, scaleWidth } from '../utils/responsive';

// Light Theme (Default)
export const lightTheme = {
  colors: {
    primary: COLORS.primary,
    primaryLight: COLORS.primaryLight,
    primaryDark: COLORS.primaryDark,
    secondary: COLORS.secondary,
    accent: COLORS.accent,

    background: COLORS.background,
    surface: COLORS.white,
    card: COLORS.white,

    text: COLORS.textPrimary,
    textSecondary: COLORS.textSecondary,
    textDisabled: COLORS.textDisabled,

    border: COLORS.border,
    divider: COLORS.divider,

    success: COLORS.success,
    warning: COLORS.warning,
    error: COLORS.error,
    info: COLORS.info,

    overlay: 'rgba(0, 0, 0, 0.5)',
    shadow: 'rgba(0, 0, 0, 0.1)',
  },
  spacing: SPACING,
  typography: {
    sizes: FONT_SIZES,
    weights: {
      light: '300',
      regular: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      heavy: '800',
    },
    families: {
      regular: 'System',
      mono: 'Courier New',
    },
  },
  borderRadius: BORDER_RADIUS,
  elevation: {
    none: 0,
    sm: 2,
    md: 4,
    lg: 8,
    xl: 16,
  },
  animation: {
    duration: {
      fast: 150,
      normal: 300,
      slow: 500,
    },
    easing: {
      ease: 'ease',
      easeIn: 'ease-in',
      easeOut: 'ease-out',
      easeInOut: 'ease-in-out',
    },
  },
};

// Dark Theme
export const darkTheme = {
  ...lightTheme,
  colors: {
    ...lightTheme.colors,
    primary: COLORS.primary,
    primaryLight: COLORS.primaryLight,
    primaryDark: COLORS.primaryDark,

    background: COLORS.dark.background,
    surface: COLORS.dark.surface,
    card: COLORS.dark.surface,

    text: COLORS.dark.textPrimary,
    textSecondary: COLORS.dark.textSecondary,
    textDisabled: COLORS.textDisabled,

    border: '#334155',
    divider: '#334155',

    success: COLORS.dark.success,
    warning: COLORS.dark.warning,
    error: COLORS.dark.error,
    info: COLORS.info,

    overlay: 'rgba(0, 0, 0, 0.7)',
    shadow: 'rgba(0, 0, 0, 0.3)',
  },
};

// Component-specific theme styles
export const componentThemes = {
  button: {
    primary: {
      backgroundColor: lightTheme.colors.primary,
      color: COLORS.white,
      borderColor: lightTheme.colors.primary,
    },
    secondary: {
      backgroundColor: lightTheme.colors.secondary,
      color: COLORS.white,
      borderColor: lightTheme.colors.secondary,
    },
    outline: {
      backgroundColor: 'transparent',
      color: lightTheme.colors.primary,
      borderColor: lightTheme.colors.primary,
    },
    ghost: {
      backgroundColor: 'transparent',
      color: lightTheme.colors.primary,
      borderColor: 'transparent',
    },
    danger: {
      backgroundColor: lightTheme.colors.error,
      color: COLORS.white,
      borderColor: lightTheme.colors.error,
    },
  },

  input: {
    default: {
      backgroundColor: lightTheme.colors.background,
      borderColor: lightTheme.colors.border,
      color: lightTheme.colors.text,
      placeholderColor: lightTheme.colors.textSecondary,
    },
    focused: {
      borderColor: lightTheme.colors.primary,
    },
    error: {
      borderColor: lightTheme.colors.error,
    },
  },

  card: {
    default: {
      backgroundColor: lightTheme.colors.surface,
      borderColor: lightTheme.colors.border,
      shadowColor: lightTheme.colors.shadow,
    },
    elevated: {
      backgroundColor: lightTheme.colors.surface,
      shadowColor: lightTheme.colors.shadow,
      elevation: lightTheme.elevation.md,
    },
  },

  modal: {
    overlay: {
      backgroundColor: lightTheme.colors.overlay,
    },
    container: {
      backgroundColor: lightTheme.colors.surface,
      borderRadius: lightTheme.borderRadius.lg,
    },
  },

  callControls: {
    button: {
      backgroundColor: 'rgba(255, 255, 255, 0.2)',
      activeBackgroundColor: lightTheme.colors.error,
    },
    endCall: {
      backgroundColor: lightTheme.colors.error,
    },
    upgrade: {
      backgroundColor: lightTheme.colors.success,
    },
  },

  message: {
    own: {
      backgroundColor: lightTheme.colors.primary,
      color: COLORS.white,
    },
    other: {
      backgroundColor: lightTheme.colors.surface,
      color: lightTheme.colors.text,
    },
  },

  billing: {
    success: {
      backgroundColor: lightTheme.colors.success + '10',
      borderColor: lightTheme.colors.success + '30',
      color: lightTheme.colors.success,
    },
    warning: {
      backgroundColor: lightTheme.colors.warning + '10',
      borderColor: lightTheme.colors.warning,
      color: lightTheme.colors.warning,
    },
    error: {
      backgroundColor: lightTheme.colors.error + '10',
      borderColor: lightTheme.colors.error,
      color: lightTheme.colors.error,
    },
  },
};

// Theme utilities
export const getTheme = (isDark = false) => {
  return isDark ? darkTheme : lightTheme;
};

export const createThemedStyles = (styleFunction, isDark = false) => {
  const theme = getTheme(isDark);
  return styleFunction(theme);
};

// Common style mixins
export const mixins = {
  shadow: (elevation = 'md') => ({
    shadowColor: lightTheme.colors.shadow,
    shadowOffset: {
      width: 0,
      height: elevation === 'sm' ? 1 : elevation === 'md' ? 2 : 4,
    },
    shadowOpacity: elevation === 'sm' ? 0.1 : elevation === 'md' ? 0.15 : 0.25,
    shadowRadius: elevation === 'sm' ? 2 : elevation === 'md' ? 4 : 8,
    elevation: lightTheme.elevation[elevation] || lightTheme.elevation.md,
  }),

  centerContent: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  flexRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },

  absoluteFill: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },

  safeArea: {
    flex: 1,
    backgroundColor: lightTheme.colors.background,
  },

  container: {
    flex: 1,
    backgroundColor: lightTheme.colors.background,
    paddingHorizontal: lightTheme.spacing.md,
  },

  card: {
    backgroundColor: lightTheme.colors.surface,
    borderRadius: lightTheme.borderRadius.md,
    padding: lightTheme.spacing.md,
    ...mixins.shadow('sm'),
  },

  button: {
    paddingHorizontal: lightTheme.spacing.lg,
    paddingVertical: lightTheme.spacing.md,
    borderRadius: lightTheme.borderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },

  input: {
    borderWidth: 1,
    borderColor: lightTheme.colors.border,
    borderRadius: lightTheme.borderRadius.md,
    paddingHorizontal: lightTheme.spacing.md,
    paddingVertical: lightTheme.spacing.sm,
    fontSize: lightTheme.typography.sizes.md,
    color: lightTheme.colors.text,
  },
};

export default lightTheme;
