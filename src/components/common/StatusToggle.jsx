import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { useSelector, useDispatch } from 'react-redux';
import { useTranslation } from 'react-i18next';
import { updateUser } from '../../store/slices/authSlice';
import VectorIcon from './VectorIcon';
import api from '../../services/api';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';

const StatusToggle = ({ style, showLabel = true, size = 'medium' }) => {
  const { t } = useTranslation();
  const { user } = useSelector(state => state.auth);
  const dispatch = useDispatch();
  const [isUpdating, setIsUpdating] = useState(false);

  // Only show for service providers
  if (!user?.isServiceProvider) {
    return null;
  }

  const currentStatus = user?.consultationStatus || 'available';
  const isOnline = currentStatus === 'available';

  // Initialize consultationStatus if missing
  useEffect(() => {
    if (user?.isServiceProvider && !user?.consultationStatus) {
      console.log('🔄 Initializing consultation status to available');
      dispatch(updateUser({ consultationStatus: 'available' }));
    }
  }, [user, dispatch]);

  const updateConsultationStatus = async status => {
    try {
      console.log('🔄 SERVICE: Updating consultation status to:', status);
      const response = await api.put('/users/consultation-status', { status });
      console.log('✅ SERVICE: Status updated successfully:', response.data);
      return response.data;
    } catch (error) {
      console.error(
        '❌ SERVICE: Status update error:',
        error.response?.data || error.message,
      );
      throw error.response?.data || { message: error.message };
    }
  };

  const handleToggle = async () => {
    if (isUpdating) return;

    const newStatus = isOnline ? 'offline' : 'available';

    try {
      setIsUpdating(true);
      console.log('🔄 Toggling status from', currentStatus, 'to', newStatus);

      const response = await updateConsultationStatus(newStatus);

      // Update user in Redux store
      dispatch(
        updateUser({
          consultationStatus: response.data.consultationStatus,
        }),
      );

      console.log('✅ Status updated successfully');
    } catch (error) {
      console.error('❌ Status toggle error:', error);

      // Show error message to user
      if (error.message?.includes('active consultation')) {
        Alert.alert(
          t('common.cannotGoOffline'),
          t('common.cannotGoOfflineDuringCall'),
          [{ text: t('common.ok') }],
        );
      } else {
        Alert.alert(t('common.error'), t('common.failedToUpdateStatus'), [
          { text: t('common.ok') },
        ]);
      }
    } finally {
      setIsUpdating(false);
    }
  };

  const getSizeStyles = () => {
    switch (size) {
      case 'small':
        return {
          container: styles.containerSmall,
          toggle: styles.toggleSmall,
          indicator: styles.indicatorSmall,
          text: styles.textSmall,
          icon: 12,
        };
      case 'large':
        return {
          container: styles.containerLarge,
          toggle: styles.toggleLarge,
          indicator: styles.indicatorLarge,
          text: styles.textLarge,
          icon: 20,
        };
      default:
        return {
          container: styles.containerMedium,
          toggle: styles.toggleMedium,
          indicator: styles.indicatorMedium,
          text: styles.textMedium,
          icon: 16,
        };
    }
  };

  const sizeStyles = getSizeStyles();

  return (
    <View style={[styles.container, sizeStyles.container, style]}>
      {showLabel && (
        <Text style={[styles.label, sizeStyles.text]}>{t('common.status')}:</Text>
      )}

      <View style={styles.statusContainer}>
        {/* Status Indicator */}
        <View style={styles.statusIndicator}>
          <View
            style={[
              styles.indicator,
              sizeStyles.indicator,
              {
                backgroundColor: isOnline
                  ? COLORS.success
                  : COLORS.textSecondary,
              },
            ]}
          />
          <Text
            style={[
              styles.statusText,
              sizeStyles.text,
              {
                color: isOnline ? COLORS.success : COLORS.textSecondary,
              },
            ]}
          >
            {isOnline ? t('common.online') : t('common.offline')}
          </Text>
        </View>

        {/* Toggle Button */}
        <TouchableOpacity
          onPress={handleToggle}
          disabled={isUpdating}
          style={[
            styles.toggle,
            sizeStyles.toggle,
            {
              backgroundColor: isOnline ? COLORS.success : COLORS.textSecondary,
              opacity: isUpdating ? 0.5 : 1,
            },
          ]}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.toggleThumb,
              {
                transform: [{ translateX: isOnline ? 18 : 2 }],
              },
            ]}
          >
            {isUpdating ? (
              <ActivityIndicator size="small" color={COLORS.textSecondary} />
            ) : (
              <VectorIcon
                name="power"
                size={sizeStyles.icon}
                color={isOnline ? COLORS.success : COLORS.textSecondary}
              />
            )}
          </View>
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  containerSmall: {
    gap: SPACING.xs,
  },
  containerMedium: {
    gap: SPACING.sm,
  },
  containerLarge: {
    gap: SPACING.md,
  },
  label: {
    fontWeight: '600',
    color: COLORS.textPrimary,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.md,
  },
  statusIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  indicator: {
    borderRadius: 50,
  },
  indicatorSmall: {
    width: 8,
    height: 8,
  },
  indicatorMedium: {
    width: 10,
    height: 10,
  },
  indicatorLarge: {
    width: 12,
    height: 12,
  },
  statusText: {
    fontWeight: '600',
  },
  textSmall: {
    fontSize: FONT_SIZES.xs,
  },
  textMedium: {
    fontSize: FONT_SIZES.sm,
  },
  textLarge: {
    fontSize: FONT_SIZES.md,
  },
  toggle: {
    borderRadius: 15,
    justifyContent: 'center',
    position: 'relative',
  },
  toggleSmall: {
    width: 36,
    height: 20,
  },
  toggleMedium: {
    width: 44,
    height: 24,
  },
  toggleLarge: {
    width: 52,
    height: 28,
  },
  toggleThumb: {
    position: 'absolute',
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 4,
  },
});

export default StatusToggle;
