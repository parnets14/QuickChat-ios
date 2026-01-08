import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Image,
  Alert,
  ActivityIndicator,
  Dimensions,
} from 'react-native';
import { useSelector } from 'react-redux';
import VectorIcon from '../common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser } from '../../store/slices/authSlice';
import api from '../../services/api';
import chatSocketService from '../../services/chatSocket';

const { width: screenWidth } = Dimensions.get('window');

const CallRequestModal = ({
  visible,
  provider,
  callType,
  onClose,
  onCallStarted,
}) => {
  const user = useSelector(selectUser);
  const [loading, setLoading] = useState(false);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [checkingFirstTime, setCheckingFirstTime] = useState(true);

  // Get call rate
  const callRate =
    provider?.rates?.perMinute?.audioVideo ||
    provider?.rates?.perMinute?.[callType] ||
    provider?.rates?.[callType] ||
    0;

  const isFreeCall = callRate === 0;

  useEffect(() => {
    if (visible && provider && callRate > 0) {
      checkFirstTimeStatus();
    } else {
      setCheckingFirstTime(false);
    }
  }, [visible, provider, callRate]);

  const checkFirstTimeStatus = async () => {
    try {
      setCheckingFirstTime(true);
      const response = await api.get(`/free-minute/check/${provider._id}`);
      const firstTimeStatus = response.data?.data?.isFirstTime || false;
      setIsFirstTime(firstTimeStatus);
      console.log('🆓 First-time status:', firstTimeStatus);
    } catch (error) {
      console.error('Error checking first-time status:', error);
      setIsFirstTime(false);
    } finally {
      setCheckingFirstTime(false);
    }
  };

  const handleStartCall = async () => {
    try {
      setLoading(true);

      // Step 1: Check if user is already in a call (like web app)
      try {
        const ongoingConsultations = await api.get('/billing/ongoing');
        if (
          ongoingConsultations.data.data &&
          ongoingConsultations.data.data.length > 0
        ) {
          Alert.alert(
            'Call Already in Progress',
            'You already have an ongoing consultation. Please end it before starting a new one.',
            [
              { text: 'OK', style: 'default' },
              {
                text: 'View Current Call',
                onPress: () => {
                  onClose();
                  // Navigate to consultations screen
                },
              },
            ],
          );
          return;
        }
      } catch (error) {
        console.log('⚠️ Billing check failed, continuing...');
      }

      // Step 2: Start consultation with billing system (like web app)
      console.log('🚀 Starting consultation with billing system...', {
        providerId: provider._id,
        consultationType: callType,
        rate: callRate,
        isFree: isFreeCall,
      });

      const consultationData = {
        providerId: provider._id,
        consultationType: callType,
      };

      console.log('📞 Creating consultation via billing:', consultationData);
      const response = await api.post('/billing/start', consultationData);

      if (response.data.success) {
        const consultation = response.data.data;
        console.log(
          '✅ Consultation created via billing:',
          consultation.consultationId,
        );

        // Step 3: Send ring notification to provider via socket (like web app)
        await sendRingNotification(consultation);

        // Step 4: Navigate to consultation room (mobile app doesn't have billing room)
        const consultationParams = {
          consultationId: consultation.consultationId,
          providerId: provider._id,
          providerName: provider.fullName || provider.name,
          mode: callType,
          consultationType: callType,
          rate: callRate,
          free: isFreeCall,
          isIncomingCall: false,
        };

        console.log(
          '🚀 Starting call with billing params:',
          consultationParams,
        );
        onCallStarted(consultationParams);
        onClose();
      } else {
        throw new Error('Failed to create consultation via billing');
      }
    } catch (error) {
      console.error('❌ Error starting call:', error);
      Alert.alert(
        'Call Failed',
        error.response?.data?.message ||
          error.message ||
          'Failed to start the call. Please try again.',
        [{ text: 'OK' }],
      );
    } finally {
      setLoading(false);
    }
  };

  const sendRingNotification = async consultation => {
    try {
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        console.log(
          '📞 Sending ring notification to provider (like web app)...',
        );

        // Send ring notification like web app
        socket.emit('consultation:ring', {
          consultationId: consultation.consultationId,
        });

        console.log('✅ Ring notification sent');
      } else {
        console.warn('⚠️ Socket not connected, notification may not be sent');
      }
    } catch (error) {
      console.error('❌ Error sending ring notification:', error);
    }
  };

  if (!visible || !provider) return null;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <VectorIcon name="close" size={24} color={COLORS.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Provider Info */}
          <View style={styles.providerInfo}>
            <View style={styles.avatarContainer}>
              {provider.profilePhoto ? (
                <Image
                  source={{ uri: provider.profilePhoto }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <VectorIcon name="person" size={40} color={COLORS.surface} />
                </View>
              )}
            </View>

            <Text style={styles.providerName}>
              {provider.fullName || provider.name}
            </Text>

            <Text style={styles.providerProfession}>{provider.profession}</Text>

            {provider.rating?.average && (
              <View style={styles.ratingContainer}>
                <VectorIcon name="star" size={16} color={COLORS.warning} />
                <Text style={styles.ratingText}>
                  {provider.rating.average.toFixed(1)} ({provider.rating.count}{' '}
                  reviews)
                </Text>
              </View>
            )}
          </View>

          {/* Call Type Info */}
          <View style={styles.callTypeContainer}>
            <View style={styles.callTypeIcon}>
              <VectorIcon
                name={callType === 'video' ? 'videocam' : 'call'}
                size={24}
                color={COLORS.primary}
              />
            </View>
            <Text style={styles.callTypeText}>
              {callType === 'video' ? 'Video Call' : 'Audio Call'}
            </Text>
          </View>

          {/* Pricing Info */}
          <View style={styles.pricingContainer}>
            {checkingFirstTime ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <>
                {isFreeCall ? (
                  <View style={styles.freeCallBadge}>
                    <Text style={styles.freeCallText}>FREE CALL</Text>
                  </View>
                ) : (
                  <>
                    <Text style={styles.priceText}>₹{callRate}/min</Text>
                    {isFirstTime && (
                      <View style={styles.firstTimeBadge}>
                        <Text style={styles.firstTimeText}>
                          🎉 First minute FREE!
                        </Text>
                      </View>
                    )}
                  </>
                )}
              </>
            )}
          </View>

          {/* Description */}
          <View style={styles.descriptionContainer}>
            <Text style={styles.descriptionText}>
              {isFreeCall
                ? `Start a free ${callType} consultation with ${
                    provider.fullName || provider.name
                  }. No charges will be applied.`
                : isFirstTime
                ? `Your first minute with ${
                    provider.fullName || provider.name
                  } is free! After that, you'll be charged ₹${callRate} per minute.`
                : `You'll be charged ₹${callRate} per minute for this ${callType} consultation.`}
            </Text>
          </View>

          {/* Action Buttons */}
          <View style={styles.actionContainer}>
            <TouchableOpacity
              style={styles.cancelButton}
              onPress={onClose}
              disabled={loading}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.startButton,
                loading && styles.startButtonDisabled,
              ]}
              onPress={handleStartCall}
              disabled={loading || checkingFirstTime}
            >
              {loading ? (
                <ActivityIndicator size="small" color={COLORS.surface} />
              ) : (
                <>
                  <VectorIcon
                    name={callType === 'video' ? 'videocam' : 'call'}
                    size={20}
                    color={COLORS.surface}
                  />
                  <Text style={styles.startButtonText}>
                    {isFreeCall ? 'Start Call' : 'Pay & Start Call'}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },

  modalContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    width: screenWidth - SPACING.lg * 2,
    maxWidth: 400,
    padding: SPACING.xl,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },

  header: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    marginBottom: SPACING.lg,
  },

  closeButton: {
    padding: SPACING.xs,
  },

  providerInfo: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },

  avatarContainer: {
    marginBottom: SPACING.md,
  },

  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
  },

  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  providerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },

  providerProfession: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },

  ratingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },

  ratingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  callTypeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },

  callTypeIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
  },

  callTypeText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
  },

  pricingContainer: {
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },

  freeCallBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
  },

  freeCallText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },

  priceText: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.primary,
    marginBottom: SPACING.xs,
  },

  firstTimeBadge: {
    backgroundColor: COLORS.warningLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
  },

  firstTimeText: {
    color: COLORS.warning,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },

  descriptionContainer: {
    marginBottom: SPACING.xl,
  },

  descriptionText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },

  actionContainer: {
    flexDirection: 'row',
    gap: SPACING.md,
  },

  cancelButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },

  cancelButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    fontWeight: '600',
  },

  startButton: {
    flex: 2,
    flexDirection: 'row',
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    gap: SPACING.sm,
  },

  startButtonDisabled: {
    backgroundColor: COLORS.textSecondary,
  },

  startButtonText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    fontWeight: 'bold',
  },
});

export default CallRequestModal;
