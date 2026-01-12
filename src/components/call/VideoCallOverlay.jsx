import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
} from 'react-native';
import VectorIcon from '../common/VectorIcon';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';

// Conditional WebRTC import
let RTCView = null;
try {
  const webrtc = require('react-native-webrtc');
  RTCView = webrtc.RTCView;
} catch (error) {
  console.log('WebRTC not available');
}

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const VideoCallOverlay = ({
  localStream,
  remoteStream,
  connectionState,
  callDuration,
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
  onEndCall,
  onMinimize,
  participantName,
  isProvider,
}) => {
  const [showControls, setShowControls] = useState(true);
  const [controlsOpacity] = useState(new Animated.Value(1));

  // Auto-hide controls after 5 seconds
  useEffect(() => {
    const timer = setTimeout(() => {
      hideControls();
    }, 5000);

    return () => clearTimeout(timer);
  }, [showControls]);

  const hideControls = () => {
    Animated.timing(controlsOpacity, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setShowControls(false));
  };

  const showControlsTemporary = () => {
    setShowControls(true);
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();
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
        return 'Connected';
      case 'connecting':
        return 'Connecting...';
      case 'failed':
        return 'Connection Failed';
      case 'disconnected':
        return 'Disconnected';
      default:
        return 'Initializing...';
    }
  };

  if (!RTCView) {
    return (
      <View style={styles.fallbackContainer}>
        <VectorIcon
          name="videocam-off"
          size={64}
          color={COLORS.textSecondary}
        />
        <Text style={styles.fallbackText}>Video not available</Text>
        <Text style={styles.fallbackSubtext}>Audio call only</Text>
      </View>
    );
  }

  return (
    <TouchableOpacity
      style={styles.container}
      activeOpacity={1}
      onPress={showControlsTemporary}
    >
      {/* Remote Video (Main) */}
      {remoteStream && (
        <RTCView
          style={styles.remoteVideo}
          streamURL={remoteStream.toURL()}
          objectFit="cover"
        />
      )}

      {/* Local Video (Picture-in-Picture) */}
      {localStream && !isVideoOff && (
        <View style={styles.localVideoContainer}>
          <RTCView
            style={styles.localVideo}
            streamURL={localStream.toURL()}
            objectFit="cover"
            mirror={true}
          />
        </View>
      )}

      {/* Connection Status */}
      <View style={styles.statusContainer}>
        <View
          style={[
            styles.statusDot,
            { backgroundColor: getConnectionStatusColor() },
          ]}
        />
        <Text style={styles.statusText}>{getConnectionStatusText()}</Text>
        {connectionState === 'connected' && (
          <Text style={styles.durationText}>
            {formatDuration(callDuration)}
          </Text>
        )}
      </View>

      {/* Participant Info */}
      <View style={styles.participantInfo}>
        <Text style={styles.participantName}>{participantName}</Text>
        <Text style={styles.participantRole}>
          {isProvider ? 'Provider' : 'Client'}
        </Text>
      </View>

      {/* Call Controls */}
      {showControls && (
        <Animated.View
          style={[styles.controlsContainer, { opacity: controlsOpacity }]}
        >
          {/* Minimize Button */}
          <TouchableOpacity style={styles.minimizeButton} onPress={onMinimize}>
            <VectorIcon name="chevron-down" size={24} color={COLORS.white} />
          </TouchableOpacity>

          {/* Main Controls */}
          <View style={styles.mainControls}>
            {/* Mute Button */}
            <TouchableOpacity
              style={[
                styles.controlButton,
                isMuted && styles.controlButtonActive,
              ]}
              onPress={onToggleMute}
            >
              <VectorIcon
                name={isMuted ? 'mic-off' : 'mic'}
                size={24}
                color={isMuted ? COLORS.error : COLORS.white}
              />
            </TouchableOpacity>

            {/* End Call Button */}
            <TouchableOpacity style={styles.endCallButton} onPress={onEndCall}>
              <VectorIcon name="call" size={28} color={COLORS.white} />
            </TouchableOpacity>

            {/* Video Toggle Button */}
            <TouchableOpacity
              style={[
                styles.controlButton,
                isVideoOff && styles.controlButtonActive,
              ]}
              onPress={onToggleVideo}
            >
              <VectorIcon
                name={isVideoOff ? 'videocam-off' : 'videocam'}
                size={24}
                color={isVideoOff ? COLORS.error : COLORS.white}
              />
            </TouchableOpacity>
          </View>
        </Animated.View>
      )}

      {/* No Video Overlay */}
      {(!remoteStream || isVideoOff) && (
        <View style={styles.noVideoOverlay}>
          <VectorIcon name="person" size={80} color={COLORS.white} />
          <Text style={styles.noVideoText}>{participantName}</Text>
          <Text style={styles.noVideoSubtext}>
            {!remoteStream ? 'Connecting...' : 'Video is off'}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.dark,
    position: 'relative',
  },
  remoteVideo: {
    flex: 1,
    backgroundColor: COLORS.dark,
  },
  localVideoContainer: {
    position: 'absolute',
    top: 60,
    right: SPACING.md,
    width: 120,
    height: 160,
    borderRadius: BORDER_RADIUS.md,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.white,
    elevation: 8,
    shadowColor: COLORS.dark,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  localVideo: {
    flex: 1,
  },
  statusContainer: {
    position: 'absolute',
    top: 60,
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: SPACING.xs,
  },
  statusText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },
  durationText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    marginLeft: SPACING.sm,
    fontWeight: '600',
  },
  participantInfo: {
    position: 'absolute',
    bottom: 120,
    left: SPACING.md,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.sm,
  },
  participantName: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  participantRole: {
    color: COLORS.white,
    fontSize: FONT_SIZES.sm,
    opacity: 0.8,
  },
  controlsContainer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingBottom: 40,
    paddingTop: SPACING.md,
  },
  minimizeButton: {
    alignSelf: 'center',
    marginBottom: SPACING.md,
    padding: SPACING.xs,
  },
  mainControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
  },
  controlButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.md,
  },
  controlButtonActive: {
    backgroundColor: COLORS.error,
  },
  endCallButton: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.lg,
  },
  noVideoOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  noVideoText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    marginTop: SPACING.md,
  },
  noVideoSubtext: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    opacity: 0.7,
    marginTop: SPACING.xs,
  },
  fallbackContainer: {
    flex: 1,
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    marginTop: SPACING.md,
  },
  fallbackSubtext: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    opacity: 0.7,
    marginTop: SPACING.xs,
  },
});

export default VideoCallOverlay;
