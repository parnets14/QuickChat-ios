import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  Animated,
  Dimensions,
  Image,
  Vibration,
  Platform,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import ringtoneService from '../../services/ringtoneService';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const IncomingCallModal = ({
  visible,
  callData,
  onAccept,
  onReject,
  onIgnore,
}) => {
  const { t } = useTranslation();
  const [countdown, setCountdown] = useState(60);
  const [isRinging, setIsRinging] = useState(false);

  // Responsive dimensions
  const [screenDimensions, setScreenDimensions] = useState(Dimensions.get('window'));
  
  useEffect(() => {
    const subscription = Dimensions.addEventListener('change', ({ window }) => {
      setScreenDimensions(window);
    });
    return () => subscription?.remove();
  }, []);

  const isSmallScreen = screenDimensions.width < 375 || screenDimensions.height < 667;
  const isMediumScreen = screenDimensions.width >= 375 && screenDimensions.width < 414;

  // Animation values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(screenDimensions.height)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;

  // Refs for cleanup
  const countdownIntervalRef = useRef(null);
  const autoRejectTimeoutRef = useRef(null);
  const vibrationIntervalRef = useRef(null);
  const ringIntervalRef = useRef(null);

  useEffect(() => {
    if (visible && callData) {
      console.log('📞 Incoming call modal shown:', callData);

      // Start animations
      startAnimations();

      // Start countdown
      startCountdown();

      // Start vibration pattern
      startVibration();

      // Start ring sound
      startRingSound();

      // Auto-reject after 60 seconds
      autoRejectTimeoutRef.current = setTimeout(() => {
        console.log('📞 Auto-rejecting call after timeout');
        handleReject();
      }, 60000);

      return () => {
        cleanup();
      };
    } else {
      // Hide modal
      hideModal();
    }
  }, [visible, callData]);

  const startAnimations = () => {
    setIsRinging(true);

    // Slide in animation
    Animated.spring(slideAnim, {
      toValue: 0,
      useNativeDriver: true,
      tension: 100,
      friction: 8,
    }).start();

    // Pulse animation for accept button
    const pulseAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 1.2,
          duration: 1000,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 1,
          duration: 1000,
          useNativeDriver: true,
        }),
      ]),
    );
    pulseAnimation.start();

    // Ring indicator animation
    const ringAnimation = Animated.loop(
      Animated.sequence([
        Animated.timing(ringAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(ringAnim, {
          toValue: 0,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    );
    ringAnimation.start();
  };

  const hideModal = () => {
    Animated.timing(slideAnim, {
      toValue: screenHeight,
      duration: 300,
      useNativeDriver: true,
    }).start();
  };

  const startCountdown = () => {
    setCountdown(60);
    countdownIntervalRef.current = setInterval(() => {
      setCountdown(prev => {
        if (prev <= 1) {
          clearInterval(countdownIntervalRef.current);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const startVibration = () => {
    try {
      // Create a realistic phone ring vibration pattern
      // Pattern: [delay, vibrate, pause, vibrate, pause, vibrate, long_pause]
      const ringPattern = [0, 400, 200, 400, 200, 400, 1500]; // Ring pattern

      // Start continuous vibration pattern
      Vibration.vibrate(ringPattern, true); // true = repeat

      // Store reference for cleanup
      vibrationIntervalRef.current = true;

      console.log('📳 Ring vibration started');
    } catch (error) {
      console.log('📳 Vibration error:', error);
    }
  };

  const startRingSound = () => {
    try {
      // Start ringtone using InCallManager
      ringtoneService.startRingtone();
      console.log('🔔 Ringtone started');
    } catch (error) {
      console.log('🔔 Ring feedback error:', error);
    }
  };

  const stopVibration = () => {
    if (vibrationIntervalRef.current) {
      Vibration.cancel();
      vibrationIntervalRef.current = null;
      console.log('📳 Vibration stopped');
    }
  };

  const stopRingSound = () => {
    try {
      // Stop ringtone using InCallManager
      ringtoneService.stopRingtone();
      console.log('🔔 Ringtone stopped');
    } catch (error) {
      console.log('🔔 Ring feedback stop error:', error);
    }
  };

  const cleanup = () => {
    setIsRinging(false);

    // Clear timers
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
    }
    if (autoRejectTimeoutRef.current) {
      clearTimeout(autoRejectTimeoutRef.current);
    }

    // Stop vibration
    stopVibration();

    // Stop ring sound
    stopRingSound();

    // Stop animations
    pulseAnim.stopAnimation();
    ringAnim.stopAnimation();
  };

  const handleAccept = () => {
    console.log('📞 Call accepted by user');
    cleanup();
    onAccept && onAccept();
  };

  const handleReject = () => {
    console.log('📞 Call rejected by user');
    cleanup();
    onReject && onReject();
  };

  const handleIgnore = () => {
    console.log('📞 Call ignored by user');
    cleanup();
    onIgnore && onIgnore();
  };

  if (!visible || !callData) {
    return null;
  }

  const callerName =
    callData.fromName || callData.clientName || 'Unknown Caller';
  const callerPhoto = callData.clientPhoto || callData.fromPhoto;
  const callType = callData.callType || callData.type || 'audio';
  const amount = callData.amount || callData.rate || 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={handleReject}
    >
      <View style={styles.overlay}>
        {/* Ring indicator */}
        <Animated.View
          style={[
            styles.ringIndicator,
            isSmallScreen && styles.ringIndicatorSmall,
            {
              opacity: ringAnim,
            },
          ]}
        >
          <VectorIcon name="call" size={isSmallScreen ? 20 : 24} color={COLORS.surface} />
          <Text style={[
            styles.ringText,
            isSmallScreen && styles.ringTextSmall
          ]}>{t('callComponents.incomingCall')}</Text>
        </Animated.View>

        {/* Main call modal */}
        <Animated.View
          style={[
            styles.callModal,
            isSmallScreen && styles.callModalSmall,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Header */}
          <View style={[
            styles.header,
            isSmallScreen && styles.headerSmall
          ]}>
            <Text style={[
              styles.headerText,
              isSmallScreen && styles.headerTextSmall
            ]}>
              {t('callComponents.incoming')} {callType === 'video' ? t('callComponents.videoCall') : t('callComponents.audioCall')}
            </Text>
            <Text style={[
              styles.countdownText,
              isSmallScreen && styles.countdownTextSmall
            ]}>
              {t('callComponents.autoRejectIn', { seconds: countdown })}
            </Text>
          </View>

          {/* Caller Info */}
          <View style={[
            styles.callerInfo,
            isSmallScreen && styles.callerInfoSmall
          ]}>
            <View style={styles.avatarContainer}>
              {callerPhoto ? (
                <Image source={{ uri: callerPhoto }} style={[
                  styles.avatar,
                  isSmallScreen && styles.avatarSmall
                ]} />
              ) : (
                <View style={[
                  styles.avatarPlaceholder,
                  isSmallScreen && styles.avatarPlaceholderSmall
                ]}>
                  <VectorIcon name="person" size={isSmallScreen ? 32 : 40} color={COLORS.surface} />
                </View>
              )}

              {/* Ring animation around avatar */}
              <Animated.View
                style={[
                  styles.ringCircle,
                  isSmallScreen && styles.ringCircleSmall,
                  {
                    opacity: ringAnim,
                    transform: [
                      {
                        scale: ringAnim.interpolate({
                          inputRange: [0, 1],
                          outputRange: [1, 1.2],
                        }),
                      },
                    ],
                  },
                ]}
              />
            </View>

            <Text style={[
              styles.callerName,
              isSmallScreen && styles.callerNameSmall
            ]}>{callerName}</Text>

            <View style={styles.callDetails}>
              <VectorIcon
                name={callType === 'video' ? 'videocam' : 'call'}
                size={isSmallScreen ? 14 : 16}
                color={COLORS.textSecondary}
              />
              <Text style={[
                styles.callType,
                isSmallScreen && styles.callTypeSmall
              ]}>
                {callType === 'video' ? t('callComponents.videoCall') : t('callComponents.audioCall')}
              </Text>
              {amount > 0 && (
                <>
                  <Text style={styles.separator}>•</Text>
                  <Text style={[
                    styles.rate,
                    isSmallScreen && styles.rateSmall
                  ]}>₹{amount}/{t('callComponents.min')}</Text>
                </>
              )}
            </View>

            {amount === 0 && (
              <View style={[
                styles.freeCallBadge,
                isSmallScreen && styles.freeCallBadgeSmall
              ]}>
                <Text style={[
                  styles.freeCallText,
                  isSmallScreen && styles.freeCallTextSmall
                ]}>{t('callComponents.freeCall')}</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={[
            styles.actionButtons,
            isSmallScreen && styles.actionButtonsSmall
          ]}>
            {/* Reject Button */}
            <TouchableOpacity
              style={[
                styles.actionButton,
                styles.rejectButton,
                isSmallScreen && styles.actionButtonSmall
              ]}
              onPress={handleReject}
              activeOpacity={0.8}
            >
              <VectorIcon
                name="call-outline"
                size={isSmallScreen ? 24 : 28}
                color={COLORS.surface}
              />
            </TouchableOpacity>

            {/* Ignore Button */}
            <TouchableOpacity
              style={[
                styles.actionButton,
                styles.ignoreButton,
                isSmallScreen && styles.actionButtonSmall
              ]}
              onPress={handleIgnore}
              activeOpacity={0.8}
            >
              <VectorIcon name="close" size={isSmallScreen ? 24 : 28} color={COLORS.surface} />
            </TouchableOpacity>

            {/* Accept Button */}
            <Animated.View
              style={[
                styles.acceptButtonContainer,
                {
                  transform: [{ scale: pulseAnim }],
                },
              ]}
            >
              <TouchableOpacity
                style={[
                  styles.actionButton,
                  styles.acceptButton,
                  isSmallScreen && styles.actionButtonSmall
                ]}
                onPress={handleAccept}
                activeOpacity={0.8}
              >
                <VectorIcon
                  name={callType === 'video' ? 'videocam' : 'call'}
                  size={isSmallScreen ? 24 : 28}
                  color={COLORS.surface}
                />
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Button Labels */}
          <View style={[
            styles.buttonLabels,
            isSmallScreen && styles.buttonLabelsSmall
          ]}>
            <Text style={[
              styles.buttonLabel,
              isSmallScreen && styles.buttonLabelSmall
            ]}>{t('callComponents.decline')}</Text>
            <Text style={[
              styles.buttonLabel,
              isSmallScreen && styles.buttonLabelSmall
            ]}>{t('callComponents.ignore')}</Text>
            <Text style={[
              styles.buttonLabel,
              isSmallScreen && styles.buttonLabelSmall
            ]}>{t('callComponents.accept')}</Text>
          </View>

          {/* Quick Info */}
          <View style={[
            styles.quickInfo,
            isSmallScreen && styles.quickInfoSmall
          ]}>
            <Text style={[
              styles.quickInfoText,
              isSmallScreen && styles.quickInfoTextSmall
            ]}>
              {amount > 0
                ? t('callComponents.chargedAtRate', { rate: amount })
                : t('callComponents.freeConsultation')}
            </Text>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.9)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  ringIndicator: {
    position: 'absolute',
    top: 60,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    gap: SPACING.sm,
  },
  ringIndicatorSmall: {
    top: 40,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },

  ringText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  ringTextSmall: {
    fontSize: FONT_SIZES.xs,
  },

  callModal: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    width: screenWidth - SPACING.lg * 2,
    maxWidth: 400,
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.3,
    shadowRadius: 20,
    elevation: 20,
  },
  callModalSmall: {
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.md,
    width: screenWidth - SPACING.md * 2,
  },

  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  headerSmall: {
    marginBottom: SPACING.lg,
  },

  headerText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },
  headerTextSmall: {
    fontSize: FONT_SIZES.md,
  },

  countdownText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  countdownTextSmall: {
    fontSize: FONT_SIZES.xs,
  },

  callerInfo: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  callerInfoSmall: {
    marginBottom: SPACING.lg,
  },

  avatarContainer: {
    position: 'relative',
    marginBottom: SPACING.lg,
  },

  avatar: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
  },
  avatarSmall: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },

  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarPlaceholderSmall: {
    width: 80,
    height: 80,
    borderRadius: 40,
  },

  ringCircle: {
    position: 'absolute',
    top: -10,
    left: -10,
    right: -10,
    bottom: -10,
    borderRadius: 60,
    borderWidth: 3,
    borderColor: COLORS.primary,
  },
  ringCircleSmall: {
    top: -8,
    left: -8,
    right: -8,
    bottom: -8,
    borderRadius: 48,
    borderWidth: 2,
  },

  callerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  callerNameSmall: {
    fontSize: FONT_SIZES.lg,
  },

  callDetails: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
    marginBottom: SPACING.sm,
  },

  callType: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  callTypeSmall: {
    fontSize: FONT_SIZES.sm,
  },

  separator: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },

  rate: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '600',
  },
  rateSmall: {
    fontSize: FONT_SIZES.sm,
  },

  freeCallBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
  },
  freeCallBadgeSmall: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: 4,
  },

  freeCallText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },
  freeCallTextSmall: {
    fontSize: FONT_SIZES.xs - 1,
  },

  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    marginBottom: SPACING.md,
  },
  actionButtonsSmall: {
    marginBottom: SPACING.sm,
  },

  actionButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  actionButtonSmall: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },

  rejectButton: {
    backgroundColor: COLORS.error,
  },

  ignoreButton: {
    backgroundColor: COLORS.textSecondary,
  },

  acceptButtonContainer: {
    // Container for animated accept button
  },

  acceptButton: {
    backgroundColor: COLORS.success,
  },

  buttonLabels: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    marginBottom: SPACING.lg,
  },
  buttonLabelsSmall: {
    marginBottom: SPACING.md,
  },

  buttonLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '500',
    width: 64,
    textAlign: 'center',
  },
  buttonLabelSmall: {
    fontSize: FONT_SIZES.xs - 1,
    width: 56,
  },

  quickInfo: {
    backgroundColor: COLORS.infoLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  quickInfoSmall: {
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
  },

  quickInfoText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.info,
    textAlign: 'center',
    lineHeight: 16,
  },
  quickInfoTextSmall: {
    fontSize: FONT_SIZES.xs - 1,
    lineHeight: 14,
  },
});

export default IncomingCallModal;
