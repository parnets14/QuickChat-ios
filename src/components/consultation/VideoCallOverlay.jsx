import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
} from 'react-native';
import { RTCView } from 'react-native-webrtc';
import Icon from '../../components/common/Icon';
import { COLORS, SPACING, FONT_SIZES } from '../../config/constants';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const VideoCallOverlay = ({
  localStream,
  remoteStream,
  isMuted,
  isVideoOff,
  onToggleMute,
  onToggleVideo,
  onSwitchCamera,
  onEndCall,
  partnerName,
  callDuration,
}) => {
  const [isLocalVideoMinimized, setIsLocalVideoMinimized] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [localStreamKey, setLocalStreamKey] = useState(0);
  const [remoteStreamKey, setRemoteStreamKey] = useState(0);
  
  // Force re-render when streams change
  useEffect(() => {
    if (localStream) {
      console.log('📹 Local stream updated, forcing re-render');
      
      // Small delay to ensure stream is ready
      setTimeout(() => {
        setLocalStreamKey(prev => prev + 1);
        
        // Ensure video track is enabled
        const videoTracks = localStream.getVideoTracks();
        if (videoTracks.length > 0 && !isVideoOff) {
          videoTracks[0].enabled = true;
          console.log('📹 Local video track enabled:', videoTracks[0].enabled);
          console.log('📹 Local video track readyState:', videoTracks[0].readyState);
        }
      }, 100);
    }
  }, [localStream, isVideoOff]);
  
  useEffect(() => {
    if (remoteStream) {
      console.log('📹 Remote stream updated, forcing re-render');
      
      // Small delay to ensure stream is ready
      setTimeout(() => {
        setRemoteStreamKey(prev => prev + 1);
      }, 100);
    }
  }, [remoteStream]);
  
  const toggleControls = () => {
    setShowControls(!showControls);
  };
  
  const toggleLocalVideoSize = () => {
    setIsLocalVideoMinimized(!isLocalVideoMinimized);
  };
  
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {/* Remote Video (Full Screen) */}
      <TouchableOpacity 
        style={styles.remoteVideoContainer}
        activeOpacity={1}
        onPress={toggleControls}
      >
        {remoteStream ? (
          <RTCView
            key={`remote-${remoteStreamKey}`}
            streamURL={remoteStream.toURL()}
            style={styles.remoteVideo}
            objectFit="cover"
            mirror={false}
            zOrder={0}
          />
        ) : (
          <View style={styles.noVideoContainer}>
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {partnerName?.charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.noVideoText}>Camera is off</Text>
          </View>
        )}
      </TouchableOpacity>
      
      {/* Local Video (Picture in Picture) */}
      {localStream && !isVideoOff && (
        <TouchableOpacity
          style={[
            styles.localVideoContainer,
            isLocalVideoMinimized ? styles.localVideoMinimized : styles.localVideoNormal
          ]}
          onPress={toggleLocalVideoSize}
          activeOpacity={0.8}
        >
          <RTCView
            key={`local-${localStreamKey}`}
            streamURL={localStream.toURL()}
            style={styles.localVideo}
            objectFit="cover"
            mirror={true}
            zOrder={1}
          />
        </TouchableOpacity>
      )}
      
      {/* Top Bar with Call Info */}
      {showControls && (
        <View style={styles.topBar}>
          <View style={styles.callInfo}>
            <Text style={styles.partnerName}>{partnerName}</Text>
            <Text style={styles.callDuration}>{formatDuration(callDuration)}</Text>
          </View>
        </View>
      )}
      
      {/* Bottom Controls */}
      {showControls && (
        <View style={styles.bottomControls}>
          <View style={styles.controlsRow}>
            {/* Mute Button */}
            <TouchableOpacity
              style={[styles.controlButton, isMuted && styles.activeControlButton]}
              onPress={() => {
                console.log('🎤 Mute toggle pressed');
                onToggleMute && onToggleMute();
              }}
            >
              <Icon
                name={isMuted ? "mic-off" : "mic"}
                size={28}
                color={COLORS.surface}
              />
            </TouchableOpacity>
            
            {/* Video Toggle Button */}
            <TouchableOpacity
              style={[styles.controlButton, isVideoOff && styles.activeControlButton]}
              onPress={() => {
                console.log('📹 Video toggle pressed');
                onToggleVideo && onToggleVideo();
              }}
            >
              <Icon
                name={isVideoOff ? "videocam-off" : "videocam"}
                size={28}
                color={COLORS.surface}
              />
            </TouchableOpacity>
            
            {/* Switch Camera Button */}
            {!isVideoOff && (
              <TouchableOpacity
                style={styles.controlButton}
                onPress={() => {
                  console.log('🔄 Switch camera pressed');
                  onSwitchCamera && onSwitchCamera();
                }}
              >
                <Icon
                  name="flip-camera-ios"
                  size={28}
                  color={COLORS.surface}
                />
              </TouchableOpacity>
            )}
            
            {/* End Call Button */}
            <TouchableOpacity
              style={[styles.controlButton, styles.endCallButton]}
              onPress={() => {
                console.log('📞 End call pressed');
                onEndCall && onEndCall();
              }}
            >
              <Icon
                name="call-end"
                size={32}
                color={COLORS.surface}
              />
            </TouchableOpacity>
          </View>
        </View>
      )}
      
      {/* Connection Status Indicator */}
      <View style={styles.connectionStatus}>
        <View style={styles.connectionDot} />
        <Text style={styles.connectionText}>Connected</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#000000',
    zIndex: 1000,
  },
  remoteVideoContainer: {
    flex: 1,
    backgroundColor: '#1F2937',
  },
  remoteVideo: {
    flex: 1,
    backgroundColor: '#000000',
  },
  noVideoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1F2937',
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  avatarText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  noVideoText: {
    fontSize: FONT_SIZES.lg,
    color: COLORS.surface,
    opacity: 0.8,
  },
  localVideoContainer: {
    position: 'absolute',
    backgroundColor: '#000000',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  localVideoNormal: {
    top: 100,
    right: SPACING.md,
    width: 120,
    height: 160,
  },
  localVideoMinimized: {
    top: 100,
    right: SPACING.md,
    width: 80,
    height: 106,
  },
  localVideo: {
    flex: 1,
  },
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    paddingTop: 50,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  callInfo: {
    alignItems: 'center',
  },
  partnerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.surface,
    marginBottom: 4,
  },
  callDuration: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    opacity: 0.8,
  },
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: SPACING.lg,
    paddingBottom: 50,
    paddingTop: SPACING.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.3)',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },
  controlButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.md,
  },
  activeControlButton: {
    backgroundColor: COLORS.error,
  },
  endCallButton: {
    backgroundColor: COLORS.error,
  },
  connectionStatus: {
    position: 'absolute',
    top: 60,
    left: SPACING.md,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: 12,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.success,
    marginRight: SPACING.xs,
  },
  connectionText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
  },
});

export default VideoCallOverlay;