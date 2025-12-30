import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
} from 'react-native';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import VectorIcon from './VectorIcon';

const InlineAlert = ({
  type = 'info', // success, error, warning, info
  message,
  onDismiss,
  dismissible = true,
  style,
}) => {
  if (!message) return null;

  const getBackgroundColor = () => {
    switch (type) {
      case 'success':
        return COLORS.success + '15';
      case 'error':
        return COLORS.error + '15';
      case 'warning':
        return COLORS.warning + '15';
      default:
        return COLORS.primary + '15';
    }
  };

  const getBorderColor = () => {
    switch (type) {
      case 'success':
        return COLORS.success + '30';
      case 'error':
        return COLORS.error + '30';
      case 'warning':
        return COLORS.warning + '30';
      default:
        return COLORS.primary + '30';
    }
  };

  const getTextColor = () => {
    switch (type) {
      case 'success':
        return COLORS.success;
      case 'error':
        return COLORS.error;
      case 'warning':
        return COLORS.warning;
      default:
        return COLORS.primary;
    }
  };

  const getIcon = () => {
    switch (type) {
      case 'success':
        return 'checkmark-circle';
      case 'error':
        return 'alert-circle';
      case 'warning':
        return 'warning';
      default:
        return 'information-circle';
    }
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
        },
        style,
      ]}
    >
      <View style={styles.content}>
        <VectorIcon
          name={getIcon()}
          size={20}
          color={getTextColor()}
          style={styles.icon}
        />
        <Text
          style={[
            styles.message,
            { color: getTextColor() },
          ]}
        >
          {message}
        </Text>
      </View>
      
      {dismissible && onDismiss && (
        <TouchableOpacity
          style={styles.dismissButton}
          onPress={onDismiss}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <VectorIcon
            name="close"
            size={18}
            color={getTextColor()}
          />
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    borderWidth: 1,
    marginVertical: SPACING.sm,
  },
  content: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: SPACING.sm,
  },
  message: {
    flex: 1,
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    lineHeight: 20,
  },
  dismissButton: {
    padding: SPACING.xs,
    marginLeft: SPACING.sm,
  },
});

export default InlineAlert;