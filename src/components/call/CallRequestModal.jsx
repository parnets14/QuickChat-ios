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
import VectorIcon from '../common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import api from '../../services/api';
import chatSocketService from '../../services/chatSocket';

// Ensure all required colors are defined with fallbacks
const safeColors = {
  textSecondary: COLORS?.textSecondary || '#6b7280',
  surface: COLORS?.surface || '#FFFFFF',
  primary: COLORS?.primary || '#0966FF',
  warning: COLORS?.warning || '#f59e0b',
  textPrimary: COLORS?.textPrimary || '#1f2937',
  ...COLORS,
};

const { width: screenWidth } = Dimensions.get('window');

const CallRequestModal = ({
  visible,
  provider,
  callType,
  onClose,
  onCallStarted,
}) => {
  const [loading, setLoading] = useState(false);
  const [isFirstTime, setIsFirstTime] = useState(false);
  const [checkingFirstTime, setCheckingFirstTime] = useState(true);

  // Ensure callType is always a valid string
  const safeCallType = String(callType || 'audio').toLowerCase();

  // Get call rate - ensure it's always a valid finite number
  const rawCallRate =
    provider?.rates?.perMinute?.audioVideo ||
    provider?.rates?.perMinute?.[safeCallType] ||
    provider?.rates?.[safeCallType] ||
    0;

  const callRate = Number(rawCallRate);
  const safeCallRate =
    !isNaN(callRate) && isFinite(callRate) && callRate >= 0 ? callRate : 0;

  // Ensure provider data is safe for text rendering
  const safeProviderName = (() => {
    const rawName = provider?.fullName || provider?.name;
    if (rawName === null || rawName === undefined) return 'Provider';
    const stringName = String(rawName);
    if (
      stringName === '[object Object]' ||
      stringName === 'false' ||
      stringName === 'true'
    ) {
      return 'Provider';
    }
    return stringName || 'Provider';
  })();

  const safeProviderProfession = (() => {
    const rawProfession = provider?.profession;
    if (rawProfession === null || rawProfession === undefined)
      return 'Healthcare Professional';
    const stringProfession = String(rawProfession);
    if (
      stringProfession === '[object Object]' ||
      stringProfession === 'false' ||
      stringProfession === 'true'
    ) {
      return 'Healthcare Professional';
    }
    return stringProfession || 'Healthcare Professional';
  })();

  const isFreeCall = safeCallRate === 0;

  useEffect(() => {
    if (visible && provider && safeCallRate > 0) {
      checkFirstTimeStatus();
    } else {
      setCheckingFirstTime(false);
    }
  }, [visible, provider, safeCallRate]);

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

      // Step 1: Check wallet balance for paid calls (like web app)
      if (!isFreeCall && !isFirstTime) {
        console.log('💰 Checking wallet balance for paid call...');
        try {
          const walletResponse = await api.get('/wallet/balance');
          const userWallet = walletResponse.data?.data?.walletBalance || 0;

          console.log('💰 Wallet balance check:', {
            userWallet,
            callRate: safeCallRate,
            canAfford: userWallet >= safeCallRate,
          });

          if (userWallet < safeCallRate) {
            Alert.alert(
              'Insufficient Balance',
              `You need at least ₹${safeCallRate} in your wallet to start this consultation. Please add money to your wallet first.`,
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Add Money',
                  onPress: () => {
                    onClose();
                    // Navigate to wallet screen
                  },
                },
              ],
            );
            return;
          }
        } catch (error) {
          console.error('Error checking wallet balance:', error);
          Alert.alert(
            'Error',
            'Failed to check wallet balance. Please try again.',
            [{ text: 'OK' }],
          );
          return;
        }
      }

      // Step 2: Check if user is already in a call (like web app)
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

      // Step 3: Start consultation with billing system (like web app)
      console.log('🚀 Starting consultation with billing system...', {
        providerId: provider._id,
        consultationType: safeCallType,
        rate: safeCallRate,
        isFree: isFreeCall,
        isFirstTime,
      });

      const consultationData = {
        providerId: provider._id,
        consultationType: safeCallType,
      };

      console.log('📞 Creating consultation via billing:', consultationData);
      const response = await api.post('/billing/start', consultationData);

      if (response.data.success) {
        const consultation = response.data.data;
        console.log(
          '✅ Consultation created via billing:',
          consultation.consultationId,
        );

        // Step 4: Send ring notification to provider via socket (like web app)
        await sendRingNotification(consultation);

        // Step 5: Navigate to consultation room with proper billing params
        const consultationParams = {
          consultationId: consultation.consultationId,
          providerId: provider._id,
          providerName: safeProviderName,
          mode: safeCallType,
          consultationType: safeCallType,
          rate: safeCallRate,
          free: isFreeCall,
          isFirstTime,
          isIncomingCall: false,
          // Add billing-specific params to match web app
          billingActive: !isFreeCall,
          perMinuteRate: safeCallRate,
        };

        console.log(
          '🚀 Starting call with enhanced billing params:',
          consultationParams,
        );
        onCallStarted(consultationParams);
        onClose();
      } else {
        throw new Error(
          response.data.message || 'Failed to create consultation via billing',
        );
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
              <VectorIcon
                name="close"
                size={24}
                color={safeColors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          {/* Provider Info */}
          <View style={styles.providerInfo}>
            <View style={styles.avatarContainer}>
              {provider?.profilePhoto ? (
                <Image
                  source={{ uri: provider.profilePhoto }}
                  style={styles.avatar}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <VectorIcon
                    name="person"
                    size={40}
                    color={safeColors.surface}
                  />
                </View>
              )}
            </View>

            <Text style={styles.providerName}>{safeProviderName}</Text>

            <Text style={styles.providerProfession}>
              {safeProviderProfession}
            </Text>

            {provider?.rating?.average && provider?.rating?.count && (
              <View style={styles.ratingContainer}>
                <VectorIcon name="star" size={16} color={safeColors.warning} />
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
                name={safeCallType === 'video' ? 'videocam' : 'call'}
                size={24}
                color={safeColors.primary}
              />
            </View>
            <Text style={styles.callTypeText}>
              {String(safeCallType === 'video' ? 'Video Call' : 'Audio Call')}
            </Text>
          </View>

          {/* Pricing Info */}
          <View style={styles.pricingContainer}>
            {checkingFirstTime ? (
              <ActivityIndicator size="small" color={COLORS.primary} />
            ) : (
              <View style={styles.pricingContent}>
                {isFreeCall ? (
                  <View style={styles.freeCallBadge}>
                    <Text style={styles.freeCallText}>FREE CALL</Text>
                  </View>
                ) : (
                  <View style={styles.paidCallContent}>
                    <Text style={styles.priceText}>
                      ₹{safeCallRate.toFixed(0)}/min
                    </Text>
                    {isFirstTime && (
                      <View style={styles.firstTimeBadge}>
                        <Text style={styles.firstTimeText}>
                          🎉 First minute FREE!
                        </Text>
                      </View>
                    )}
                  </View>
                )}
              </View>
            )}
          </View>

          {/* Description */}
          <View style={styles.descriptionContainer}>
            <Text style={styles.descriptionText}>
              {String(
                isFreeCall
                  ? `Start a free ${safeCallType} consultation with ${safeProviderName}. No charges will be applied.`
                  : isFirstTime
                  ? `Your first minute with ${safeProviderName} is free! After that, you'll be charged ₹${safeCallRate.toFixed(
                      0,
                    )} per minute.`
                  : `You'll be charged ₹${safeCallRate.toFixed(
                      0,
                    )} per minute for this ${safeCallType} consultation.`,
              )}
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
                <View style={styles.startButtonContent}>
                  <VectorIcon
                    name={safeCallType === 'video' ? 'videocam' : 'call'}
                    size={20}
                    color={safeColors.surface}
                  />
                  <Text style={styles.startButtonText}>
                    {String(isFreeCall ? 'Start Call' : 'Pay & Start Call')}
                  </Text>
                </View>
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
    backgroundColor: safeColors.surface,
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
    backgroundColor: safeColors.primary,
  },

  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: safeColors.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },

  providerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: safeColors.textPrimary,
    marginBottom: SPACING.xs,
    textAlign: 'center',
  },

  providerProfession: {
    fontSize: FONT_SIZES.md,
    color: safeColors.textSecondary,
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

  startButtonContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },

  pricingContent: {
    alignItems: 'center',
  },

  paidCallContent: {
    alignItems: 'center',
  },
});

export default CallRequestModal;
