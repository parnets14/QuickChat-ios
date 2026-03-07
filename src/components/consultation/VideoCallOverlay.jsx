import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  StatusBar,
  PanResponder,
  Animated,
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
  
  // WhatsApp-like: Swap video frames
  const [isVideoSwapped, setIsVideoSwapped] = useState(false);
  
  // Draggable PiP position
  const pan = useRef(new Animated.ValueXY({ x: screenWidth - 140, y: 100 })).current;
  const [isDragging, setIsDragging] = useState(false);
  const dragStartTime = useRef(0);
  
  // PanResponder for dragging (WhatsApp-style)
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (evt, gestureState) => {
        // Only start dragging if moved more than 10 pixels
        return Math.abs(gestureState.dx) > 10 || Math.abs(gestureState.dy) > 10;
      },
      onPanResponderGrant: () => {
        dragStartTime.current = Date.now();
        setIsDragging(false);
        pan.setOffset({
          x: pan.x._value,
          y: pan.y._value,
        });
        pan.setValue({ x: 0, y: 0 });
      },
      onPanResponderMove: (evt, gestureState) => {
        // Mark as dragging if moved significantly
        if (Math.abs(gestureState.dx) > 10 || Math.abs(gestureState.dy) > 10) {
          setIsDragging(true);
        }
        return Animated.event(
          [null, { dx: pan.x, dy: pan.y }],
          { useNativeDriver: false }
        )(evt, gestureState);
      },
      onPanResponderRelease: (e, gesture) => {
        const dragDuration = Date.now() - dragStartTime.current;
        const dragDistance = Math.sqrt(gesture.dx * gesture.dx + gesture.dy * gesture.dy);
        
        // If it was a quick tap (not a drag), swap videos
        if (dragDuration < 200 && dragDistance < 10) {
          console.log('🔄 Quick tap detected - swapping videos');
          handleSwapVideoFrames();
          pan.flattenOffset();
          setIsDragging(false);
          return;
        }
        
        // Otherwise, it was a drag - constrain position
        pan.flattenOffset();
        
        const finalX = pan.x._value;
        const finalY = pan.y._value;
        
        // Constrain to screen bounds
        const pipWidth = isLocalVideoMinimized ? 80 : 120;
        const pipHeight = isLocalVideoMinimized ? 106 : 160;
        
        const constrainedX = Math.max(
          10,
          Math.min(screenWidth - pipWidth - 10, finalX)
        );
        const constrainedY = Math.max(
          60,
          Math.min(screenHeight - pipHeight - 100, finalY)
        );
        
        // Animate to constrained position with WhatsApp-like spring
        Animated.spring(pan, {
          toValue: { x: constrainedX, y: constrainedY },
          useNativeDriver: false,
          friction: 8,
          tension: 40,
        }).start(() => {
          setIsDragging(false);
        });
      },
    })
  ).current;
  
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
  
  // WhatsApp-like: Swap video frames
  const handleSwapVideoFrames = () => {
    console.log('🔄 Swapping video frames');
    setIsVideoSwapped(!isVideoSwapped);
  };
  
  const formatDuration = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };
  
  return (
    <View style={styles.container}>
      <StatusBar hidden />
      
      {/* Remote Video (Full Screen) - Never mirrored, tap to swap */}
      <TouchableOpacity 
        style={styles.remoteVideoContainer}
        activeOpacity={1}
        onPress={toggleControls}
      >
        {/* Main video (swappable) */}
        {isVideoSwapped ? (
          // Show local video in main view when swapped
          localStream && !isVideoOff ? (
            <RTCView
              key={`local-main-${localStreamKey}`}
              streamURL={localStream.toURL()}
              style={styles.remoteVideo}
              objectFit="cover"
              mirror={true}
              zOrder={0}
            />
          ) : (
            <View style={styles.noVideoContainer}>
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>You</Text>
              </View>
              <Text style={styles.noVideoText}>Camera is off</Text>
            </View>
          )
        ) : (
          // Show remote video in main view (default)
          remoteStream ? (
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
          )
        )}
      </TouchableOpacity>
      
      {/* Local Video (Picture in Picture) - Draggable and tap to swap */}
      {((isVideoSwapped && remoteStream) || (!isVideoSwapped && localStream && !isVideoOff)) && (
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.localVideoContainer,
            isLocalVideoMinimized ? styles.localVideoMinimized : styles.localVideoNormal,
            {
              transform: pan.getTranslateTransform(),
              opacity: isDragging ? 0.9 : 1,
              elevation: isDragging ? 12 : 8,
            },
          ]}
        >
          {/* PiP video (swappable) */}
          {isVideoSwapped ? (
            // Show remote video in PiP when swapped
            remoteStream ? (
              <RTCView
                key={`remote-pip-${remoteStreamKey}`}
                streamURL={remoteStream.toURL()}
                style={styles.localVideo}
                objectFit="cover"
                mirror={false}
                zOrder={1}
              />
            ) : null
          ) : (
            // Show local video in PiP (default)
            localStream && !isVideoOff ? (
              <RTCView
                key={`local-${localStreamKey}`}
                streamURL={localStream.toURL()}
                style={styles.localVideo}
                objectFit="cover"
                mirror={true}
                zOrder={1}
              />
            ) : null
          )}
          
          {/* PiP label */}
          <View style={styles.pipLabel}>
            <Text style={styles.pipLabelText}>
              {isVideoSwapped ? partnerName : 'You'}
            </Text>
          </View>
          
          {/* Swap icon - WhatsApp style */}
          <View style={styles.swapIcon}>
            <Icon name="swap-vert" size={14} color={COLORS.surface} />
          </View>
          
          {/* Drag indicator (shows when dragging) */}
          {isDragging && (
            <View style={styles.dragIndicator}>
              <View style={styles.dragDots}>
                <View style={styles.dragDot} />
                <View style={styles.dragDot} />
                <View style={styles.dragDot} />
              </View>
            </View>
          )}
        </Animated.View>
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
            
            {/* Switch Camera Button - Front/Back */}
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
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 20,
    zIndex: 20,
  },
  localVideoNormal: {
    width: 120,
    height: 160,
  },
  localVideoMinimized: {
    width: 80,
    height: 106,
  },
  localVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  pipLabel: {
    position: 'absolute',
    bottom: 6,
    left: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  pipLabelText: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.surface,
  },
  swapIcon: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    padding: 6,
    borderRadius: 16,
  },
  dragIndicator: {
    position: 'absolute',
    top: '50%',
    left: '50%',
    transform: [{ translateX: -15 }, { translateY: -10 }],
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
  },
  dragDots: {
    flexDirection: 'row',
    gap: 4,
  },
  dragDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.surface,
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
    zIndex: 10,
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