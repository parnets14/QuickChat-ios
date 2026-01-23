import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Animated,
} from 'react-native';
import VectorIcon from '../common/VectorIcon';
import webrtcService from '../../services/webrtcService';
import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
} from '../../config/constants';
import { useTranslation } from 'react-i18next';

const CallControls = ({
  callMode,
  connectionState,
  callDuration,
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
  onEndCall,
  onUpgradeToVideo,
  canUpgradeToVideo = true,
  isConnecting = false,
}) => {
  const { t } = useTranslation();
  const [pulseAnim] = useState(new Animated.Value(1));
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);

  // Initialize speaker state
  useEffect(() => {
    const audioRoute = webrtcService.getCurrentAudioRoute();
    setIsSpeakerOn(audioRoute.isSpeakerOn);
  }, []);

  // Pulse animation for connecting state
  useEffect(() => {
    if (isConnecting) {
      const pulse = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.1,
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
      pulse.start();
      return () => pulse.stop();
    }
  }, [isConnecting, pulseAnim]);

  const handleToggleSpeaker = async () => {
    try {
      const newSpeakerState = await webrtcService.toggleSpeaker();
      setIsSpeakerOn(newSpeakerState);
    } catch (error) {
      console.error('Error toggling speaker:', error);
    }
  };

  const formatDuration = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };

  const getConnectionStatusColor = () => {
    switch (connectionState) {
      case 'connected':
        return COLORS.success;
      case 'connecting':
        return COLORS.warning;
      case 'failed':
      case 'disconnected':
        return COLORS.error;
      default:
        return COLORS.textSecondary;
    }
  };

  const getConnectionStatusText = () => {
    switch (connectionState) {
      case 'connected':
        return t('callComponents.connected');
      case 'connecting':
        return t('callComponents.connecting');
      case 'failed':
        return t('callComponents.connectionFailed');
      case 'disconnected':
        return t('callComponents.disconnected');
      default:
        return t('callComponents.initializing');
    }
  };

  return (
    <View style={styles.container}>
      {/* Connection Status */}
      <View style={styles.statusContainer}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: getConnectionStatusColor() },
          ]}
        />
        <Text style={styles.statusText}>{getConnectionStatusText()}</Text>
        {connectionState === 'connected' && callDuration > 0 && (
          <Text style={styles.durationText}>
            {formatDuration(callDuration)}
          </Text>
        )}
      </View>

      {/* Call Controls */}
      <View style={styles.controlsContainer}>
        {/* Mute Button */}
        <TouchableOpacity
          style={[
            styles.controlButton,
            isMuted && styles.controlButtonActive,
            isConnecting && styles.controlButtonDisabled,
          ]}
          onPress={onToggleMute}
          disabled={isConnecting}
        >
          <VectorIcon
            name={isMuted ? 'mic-off' : 'mic'}
            size={24}
            color={isMuted ? COLORS.white : COLORS.primary}
          />
        </TouchableOpacity>

        {/* Speaker Button */}
        <TouchableOpacity
          style={[
            styles.controlButton,
            isSpeakerOn && styles.controlButtonActive,
            isConnecting && styles.controlButtonDisabled,
          ]}
          onPress={handleToggleSpeaker}
          disabled={isConnecting}
        >
          <VectorIcon
            name={isSpeakerOn ? 'volume-up' : 'volume-down'}
            size={24}
            color={isSpeakerOn ? COLORS.white : COLORS.primary}
          />
        </TouchableOpacity>

        {/* Video Toggle / Upgrade Button */}
        {callMode === 'video' ? (
          <TouchableOpacity
            style={[
              styles.controlButton,
              isVideoOff && styles.controlButtonActive,
              isConnecting && styles.controlButtonDisabled,
            ]}
            onPress={onToggleVideo}
            disabled={isConnecting}
          >
            <VectorIcon
              name={isVideoOff ? 'videocam-off' : 'videocam'}
              size={24}
              color={isVideoOff ? COLORS.white : COLORS.primary}
            />
          </TouchableOpacity>
        ) : (
          canUpgradeToVideo && (
            <TouchableOpacity
              style={[
                styles.controlButton,
                styles.upgradeButton,
                isConnecting && styles.controlButtonDisabled,
              ]}
              onPress={onUpgradeToVideo}
              disabled={isConnecting || connectionState !== 'connected'}
            >
              <VectorIcon name="videocam" size={24} color={COLORS.white} />
            </TouchableOpacity>
          )
        )}

        {/* End Call Button */}
        <Animated.View
          style={{ transform: [{ scale: isConnecting ? pulseAnim : 1 }] }}
        >
          <TouchableOpacity
            style={[
              styles.endCallButton,
              isConnecting && styles.endCallButtonConnecting,
            ]}
            onPress={onEndCall}
          >
            <VectorIcon name="call" size={28} color={COLORS.white} />
          </TouchableOpacity>
        </Animated.View>
      </View>

      {/* Connection Help Text */}
      {connectionState === 'connecting' && (
        <Text style={styles.helpText}>{t('callComponents.establishingConnection')}</Text>
      )}

      {connectionState === 'failed' && (
        <Text style={styles.errorText}>
          {t('callComponents.connectionFailedRetry')}
        </Text>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.white,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    elevation: 8,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
  },
  statusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: SPACING.md,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.xs,
  },
  statusText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
    color: COLORS.textPrimary,
  },
  durationText: {
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    color: COLORS.primary,
    marginLeft: SPACING.sm,
  },
  controlsContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
  },
  controlButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.background,
    borderWidth: 2,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.md,
    elevation: 2,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  controlButtonActive: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  controlButtonDisabled: {
    opacity: 0.5,
  },
  upgradeButton: {
    backgroundColor: COLORS.success,
    borderColor: COLORS.success,
  },
  endCallButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.lg,
    elevation: 4,
    shadowColor: COLORS.error,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  endCallButtonConnecting: {
    backgroundColor: COLORS.warning,
  },
  helpText: {
    textAlign: 'center',
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    fontStyle: 'italic',
  },
  errorText: {
    textAlign: 'center',
    fontSize: FONT_SIZES.sm,
    color: COLORS.error,
    marginTop: SPACING.sm,
    fontWeight: '500',
  },
});

export default CallControls;
