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
import VectorIcon from '../common/VectorIcon';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { selectUser } from '../../store/slices/authSlice';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const IncomingCallModal = ({
  visible,
  callData,
  onAccept,
  onReject,
  onIgnore,
}) => {
  const [countdown, setCountdown] = useState(60);
  const [isRinging, setIsRinging] = useState(false);

  // Animation values
  const pulseAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(screenHeight)).current;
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
      // Use enhanced vibration as primary feedback since sound requires complex setup
      // Create a realistic phone ring vibration pattern
      const ringPattern = [0, 400, 200, 400, 200, 400, 1500]; // Ring pattern

      // Add periodic stronger vibration for ring effect
      const ringInterval = setInterval(() => {
        if (!isRinging) {
          clearInterval(ringInterval);
          return;
        }

        // Strong ring vibration every 3 seconds
        Vibration.vibrate([0, 800, 300, 800], false); // Single ring burst
        console.log('🔔 Ring feedback pulse');
      }, 3000);

      ringIntervalRef.current = ringInterval;

      console.log('🔔 Ring feedback started (vibration-based)');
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
      if (ringIntervalRef.current) {
        clearInterval(ringIntervalRef.current);
        ringIntervalRef.current = null;
        console.log('🔔 Ring feedback stopped');
      }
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
            {
              opacity: ringAnim,
            },
          ]}
        >
          <VectorIcon name="call" size={24} color={COLORS.surface} />
          <Text style={styles.ringText}>Incoming Call</Text>
        </Animated.View>

        {/* Main call modal */}
        <Animated.View
          style={[
            styles.callModal,
            {
              transform: [{ translateY: slideAnim }],
            },
          ]}
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={styles.headerText}>
              Incoming {callType === 'video' ? 'Video' : 'Audio'} Call
            </Text>
            <Text style={styles.countdownText}>
              Auto-reject in {countdown}s
            </Text>
          </View>

          {/* Caller Info */}
          <View style={styles.callerInfo}>
            <View style={styles.avatarContainer}>
              {callerPhoto ? (
                <Image source={{ uri: callerPhoto }} style={styles.avatar} />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <VectorIcon name="person" size={40} color={COLORS.surface} />
                </View>
              )}

              {/* Ring animation around avatar */}
              <Animated.View
                style={[
                  styles.ringCircle,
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

            <Text style={styles.callerName}>{callerName}</Text>

            <View style={styles.callDetails}>
              <VectorIcon
                name={callType === 'video' ? 'videocam' : 'call'}
                size={16}
                color={COLORS.textSecondary}
              />
              <Text style={styles.callType}>
                {callType === 'video' ? 'Video Call' : 'Audio Call'}
              </Text>
              {amount > 0 && (
                <>
                  <Text style={styles.separator}>•</Text>
                  <Text style={styles.rate}>₹{amount}/min</Text>
                </>
              )}
            </View>

            {amount === 0 && (
              <View style={styles.freeCallBadge}>
                <Text style={styles.freeCallText}>FREE CALL</Text>
              </View>
            )}
          </View>

          {/* Action Buttons */}
          <View style={styles.actionButtons}>
            {/* Reject Button */}
            <TouchableOpacity
              style={[styles.actionButton, styles.rejectButton]}
              onPress={handleReject}
              activeOpacity={0.8}
            >
              <VectorIcon
                name="call-outline"
                size={28}
                color={COLORS.surface}
              />
            </TouchableOpacity>

            {/* Ignore Button */}
            <TouchableOpacity
              style={[styles.actionButton, styles.ignoreButton]}
              onPress={handleIgnore}
              activeOpacity={0.8}
            >
              <VectorIcon name="close" size={28} color={COLORS.surface} />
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
                style={[styles.actionButton, styles.acceptButton]}
                onPress={handleAccept}
                activeOpacity={0.8}
              >
                <VectorIcon
                  name={callType === 'video' ? 'videocam' : 'call'}
                  size={28}
                  color={COLORS.surface}
                />
              </TouchableOpacity>
            </Animated.View>
          </View>

          {/* Button Labels */}
          <View style={styles.buttonLabels}>
            <Text style={styles.buttonLabel}>Decline</Text>
            <Text style={styles.buttonLabel}>Ignore</Text>
            <Text style={styles.buttonLabel}>Accept</Text>
          </View>

          {/* Quick Info */}
          <View style={styles.quickInfo}>
            <Text style={styles.quickInfoText}>
              {amount > 0
                ? `This call will be charged at ₹${amount} per minute`
                : 'This is a free consultation call'}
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

  ringText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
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

  header: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },

  headerText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.xs,
  },

  countdownText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },

  callerInfo: {
    alignItems: 'center',
    marginBottom: SPACING.xl,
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

  avatarPlaceholder: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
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

  callerName: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
    textAlign: 'center',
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

  separator: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },

  rate: {
    fontSize: FONT_SIZES.md,
    color: COLORS.primary,
    fontWeight: '600',
  },

  freeCallBadge: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.md,
  },

  freeCallText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.xs,
    fontWeight: 'bold',
  },

  actionButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    width: '100%',
    marginBottom: SPACING.md,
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

  buttonLabel: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.textSecondary,
    fontWeight: '500',
    width: 64,
    textAlign: 'center',
  },

  quickInfo: {
    backgroundColor: COLORS.infoLight,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },

  quickInfoText: {
    fontSize: FONT_SIZES.xs,
    color: COLORS.info,
    textAlign: 'center',
    lineHeight: 16,
  },
});

export default IncomingCallModal;
