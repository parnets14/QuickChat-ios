import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Dimensions,
  Animated,
  StatusBar,
  Platform,
  PanResponder,
} from 'react-native';
import { useTranslation } from 'react-i18next';
import VectorIcon from '../common/VectorIcon';
import OutgoingCallScreen from './OutgoingCallScreen';
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';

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
  onSwitchCamera,
  onEndCall,
  onMinimize,
  participantName,
  isProvider,
}) => {
  const { t } = useTranslation();
  const [showControls, setShowControls] = useState(true);
  const [controlsOpacity] = useState(new Animated.Value(1));
  const [isSpeakerOn, setIsSpeakerOn] = useState(false);
  const [pulseAnim] = useState(new Animated.Value(1));
  const [connectingDots, setConnectingDots] = useState('.');
  const [rtcViewKey, setRtcViewKey] = useState(0);
  
  // WhatsApp-like: Swap video frames
  const [isVideoSwapped, setIsVideoSwapped] = useState(false);
  
  // Smooth transition for swap
  const [swapOpacity] = useState(new Animated.Value(1));
  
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
        const pipWidth = 120;
        const pipHeight = 160;
        
        const constrainedX = Math.max(
          10,
          Math.min(screenWidth - pipWidth - 10, finalX)
        );
        const constrainedY = Math.max(
          100,
          Math.min(screenHeight - pipHeight - 200, finalY)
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

  // Force RTCView to refresh every 5 seconds to prevent Android rendering bug
  useEffect(() => {
    if (localStream && !isVideoOff) {
      const refreshInterval = setInterval(() => {
        setRtcViewKey(prev => prev + 1);
      }, 5000);
      
      return () => clearInterval(refreshInterval);
    }
  }, [localStream?.id, isVideoOff]);

  // NO ringback tone - silent calling experience
  useEffect(() => {
    const ringtoneService = require('../../services/ringtoneService').default;
    
    // Always stop ringback - we don't want any sound on caller side
    ringtoneService.stopRingback();
    
    return () => {
      ringtoneService.stopRingback();
    };
  }, [connectionState, isProvider]);

  // Verify video track state on mount
  useEffect(() => {
    if (localStream) {
      const videoTracks = localStream.getVideoTracks();
      if (videoTracks.length > 0 && !videoTracks[0].enabled && !isVideoOff) {
        videoTracks[0].enabled = true;
      }
    }
  }, [localStream?.id, isVideoOff]);
  
  useEffect(() => {
    if (remoteStream) {
      // Remote stream received
    }
  }, [remoteStream?.id]);

  // Initialize speaker state and auto-enable for video calls
  useEffect(() => {
    const initAudioRoute = async () => {
      try {
        const ringtoneService = require('../../services/ringtoneService').default;
        
        // Auto-enable speaker for video calls
        if (remoteStream || localStream) {
          console.log('📢 Auto-enabling loudspeaker for video call');
          const newSpeakerState = ringtoneService.toggleSpeaker(false); // false = current is off, so turn on
          setIsSpeakerOn(true);
        } else {
          const audioRoute = await ringtoneService.getCurrentAudioRoute();
          setIsSpeakerOn(audioRoute.isSpeakerOn);
        }
      } catch (error) {
        console.error('❌ Error setting audio route:', error);
      }
    };
    initAudioRoute();
  }, [remoteStream?.id, localStream?.id]);

  // CRITICAL FIX: Memoize stream URLs to prevent unnecessary re-renders
  const localStreamURL = useMemo(() => {
    if (!localStream) return null;
    try {
      return localStream.toURL();
    } catch (error) {
      console.error('Error getting local stream URL:', error);
      return null;
    }
  }, [localStream?.id]);

  const remoteStreamURL = useMemo(() => {
    if (!remoteStream) return null;
    try {
      return remoteStream.toURL();
    } catch (error) {
      console.error('Error getting remote stream URL:', error);
      return null;
    }
  }, [remoteStream?.id]);

  // DEBUG: Log when VideoCallOverlay is rendered
  useMemo(() => {
    console.log('📹 VideoCallOverlay rendered:', {
      hasLocalStream: !!localStream,
      hasRemoteStream: !!remoteStream,
      connectionState,
      isVideoOff,
    });
  }, [localStream?.id, remoteStream?.id, connectionState, isVideoOff]);

  // Auto-hide controls after 5 seconds when connected
  useEffect(() => {
    if (connectionState === 'connected' && showControls) {
      const timer = setTimeout(() => {
        hideControls();
      }, 5000);
      return () => clearTimeout(timer);
    } else if (connectionState !== 'connected') {
      // Always show controls when not connected
      setShowControls(true);
      controlsOpacity.setValue(1);
    }
  }, [showControls, connectionState]);

  // Pulse animation for connecting state
  useEffect(() => {
    if (connectionState === 'connecting') {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.2,
            duration: 1000,
            useNativeDriver: false,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: false,
          }),
        ])
      ).start();
    } else {
      pulseAnim.setValue(1);
    }
  }, [connectionState]);

  // Animated dots for connecting state
  useEffect(() => {
    if (connectionState === 'connecting') {
      const interval = setInterval(() => {
        setConnectingDots(prev => {
          if (prev === '...') return '.';
          return prev + '.';
        });
      }, 500);
      return () => clearInterval(interval);
    }
  }, [connectionState]);

  const hideControls = () => {
    Animated.timing(controlsOpacity, {
      toValue: 0,
      duration: 300,
      useNativeDriver: false,
    }).start(() => setShowControls(false));
  };

  const showControlsTemporary = () => {
    setShowControls(true);
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 300,
      useNativeDriver: false,
    }).start();
  };

  const formatDuration = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };
  
  // WhatsApp-like: Swap video frames with smooth transition
  const handleSwapVideoFrames = () => {
    console.log('🔄 Swapping video frames, current state:', isVideoSwapped);
    
    // Fade out
    Animated.timing(swapOpacity, {
      toValue: 0.3,
      duration: 150,
      useNativeDriver: false,
    }).start(() => {
      // Swap
      setIsVideoSwapped(prev => !prev);
      
      // Fade in
      Animated.timing(swapOpacity, {
        toValue: 1,
        duration: 150,
        useNativeDriver: false,
      }).start();
    });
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

  if (!RTCView) {
    console.log('❌ RTCView not available - WebRTC library issue');
    return (
      <View style={styles.fallbackContainer}>
        <VectorIcon
          name="videocam-off"
          size={64}
          color={COLORS.textSecondary}
        />
        <Text style={styles.fallbackText}>{t('callComponents.videoNotAvailable')}</Text>
        <Text style={styles.fallbackSubtext}>{t('callComponents.webrtcNotLoaded')}</Text>
      </View>
    );
  }

  // Show OutgoingCallScreen for caller when not connected
  if (!isProvider && !remoteStream && (connectionState === 'new' || connectionState === 'connecting')) {
    return (
      <OutgoingCallScreen
        receiverName={participantName}
        callType="video"
        connectionState={connectionState}
        onEndCall={onEndCall}
      />
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar 
        barStyle="light-content" 
        backgroundColor="rgba(0, 0, 0, 0.9)" 
        translucent 
      />
      
      <TouchableOpacity
        style={styles.videoContainer}
        activeOpacity={1}
        onPress={showControlsTemporary}
      >
        {/* Main Video (Swappable) - WhatsApp Style with smooth transition */}
        {/* Default: Remote in main, Local in PiP */}
        {/* Swapped: Local in main, Remote in PiP */}
        <Animated.View style={[styles.videoContainer, { opacity: swapOpacity }]}>
          {isVideoSwapped ? (
            // Show local video in main view when swapped
            localStream && localStreamURL && !isVideoOff ? (
              <RTCView
                key="local-video-stable"
                style={styles.remoteVideo}
                streamURL={localStreamURL}
                objectFit="cover"
                mirror={true}
                zOrder={0}
              />
            ) : (
              <View style={styles.noVideoOverlayWhatsApp}>
                <View style={styles.avatarLarge}>
                  <Text style={styles.avatarLargeText}>You</Text>
                </View>
                <Text style={styles.participantNameLarge}>You</Text>
                <Text style={styles.statusTextLarge}>{t('callComponents.cameraIsOff')}</Text>
              </View>
            )
          ) : (
            // Show remote video in main view (default)
            remoteStream && remoteStreamURL ? (
              <RTCView
                key="remote-video-stable"
                style={styles.remoteVideo}
                streamURL={remoteStreamURL}
                objectFit="cover"
                mirror={false}
                zOrder={0}
              />
            ) : (
              <View style={styles.noVideoOverlayWhatsApp}>
                <View style={styles.avatarLarge}>
                  <Text style={styles.avatarLargeText}>
                    {participantName?.charAt(0)?.toUpperCase() || 'U'}
                  </Text>
                </View>
                <Text style={styles.participantNameLarge}>{participantName}</Text>
                <Text style={styles.statusTextLarge}>{t('callComponents.connecting')}</Text>
              </View>
            )
          )}
        </Animated.View>

        {/* Professional Calling/Ringing Overlay - ONLY FOR CALLER */}
        {!remoteStream && !isProvider && (connectionState === 'new' || connectionState === 'connecting') && (
          <View style={styles.callingOverlay}>
            <Animated.View style={[styles.callingIconContainer, { transform: [{ scale: pulseAnim }] }]}>
              <View style={styles.callingIconCircle}>
                <VectorIcon name="call" size={48} color={COLORS.textLight} />
              </View>
            </Animated.View>
            
            <View style={styles.callingInfoContainer}>
              <View style={styles.avatarLarge}>
                <Text style={styles.avatarLargeText}>
                  {participantName?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
              <Text style={styles.participantNameLarge}>{participantName}</Text>
              
              {connectionState === 'new' && (
                <Text style={styles.callingStatusText}>{t('callComponents.calling')}{connectingDots}</Text>
              )}
              {connectionState === 'connecting' && (
                <Text style={styles.callingStatusText}>{t('callComponents.ringing')}{connectingDots}</Text>
              )}
            </View>
            
            {/* End Call Button - Always visible during calling */}
            <View style={styles.callingEndCallContainer}>
              <TouchableOpacity
                style={styles.callingEndCallButton}
                onPress={onEndCall}
                activeOpacity={0.7}
              >
                <View style={styles.callingEndCallIconCircle}>
                  <VectorIcon name="call-end" size={32} color={COLORS.textLight} />
                </View>
                <Text style={styles.callingEndCallText}>{t('callComponents.endCall')}</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        {/* Local Video (Picture-in-Picture) - Draggable and Swappable - WhatsApp Style */}
        {/* Default: Local in PiP, Remote in main */}
        {/* Swapped: Remote in PiP, Local in main */}
        {((isVideoSwapped && remoteStream && remoteStreamURL) || (!isVideoSwapped && localStream && localStreamURL)) && (
          <Animated.View
            {...panResponder.panHandlers}
            style={[
              styles.localVideoContainer,
              {
                transform: pan.getTranslateTransform(),
                opacity: isDragging ? 0.9 : swapOpacity,
                elevation: isDragging ? 12 : 20,
              },
            ]}
          >
            {/* PiP video (swappable) with stable keys */}
            {isVideoSwapped ? (
              // Show remote video in PiP when swapped
              remoteStream && remoteStreamURL ? (
                <RTCView
                  key="remote-pip-stable"
                  style={styles.localVideo}
                  streamURL={remoteStreamURL}
                  objectFit="cover"
                  mirror={false}
                  zOrder={10}
                />
              ) : (
                <View style={styles.videoOffContainer}>
                  <VectorIcon name="videocam-off" size={32} color={COLORS.textLight} />
                </View>
              )
            ) : (
              // Show local video in PiP (default)
              localStream && localStreamURL && !isVideoOff ? (
                <RTCView
                  key="local-pip-stable"
                  style={styles.localVideo}
                  streamURL={localStreamURL}
                  objectFit="cover"
                  mirror={true}
                  zOrder={10}
                />
              ) : (
                <View style={styles.videoOffContainer}>
                  <VectorIcon name="videocam-off" size={32} color={COLORS.textLight} />
                </View>
              )
            )}
            
            {/* PiP label */}
            <View style={styles.pipLabel}>
              <Text style={styles.pipLabelText}>
                {isVideoSwapped ? participantName : 'You'}
              </Text>
            </View>
            
            {/* Swap icon - WhatsApp style */}
            <View style={styles.swapIcon}>
              <VectorIcon name="swap-vert" size={14} color={COLORS.textLight} />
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

        {/* Top Bar - WhatsApp Style - Auto-hide with controls */}
        {(showControls || connectionState !== 'connected') && (
          <Animated.View
            style={[
              styles.topBar,
              { opacity: connectionState !== 'connected' ? 1 : controlsOpacity }
            ]}
          >
            <TouchableOpacity 
              style={styles.backButton} 
              onPress={onMinimize}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <VectorIcon name="arrow-back" size={24} color={COLORS.textLight} />
            </TouchableOpacity>
            
            <View style={styles.participantInfoTop}>
              <View style={styles.avatarSmall}>
                <Text style={styles.avatarText}>
                  {participantName?.charAt(0)?.toUpperCase() || 'U'}
                </Text>
              </View>
              <View style={styles.participantDetails}>
                <Text style={styles.participantNameTop} numberOfLines={1}>
                  {participantName}
                </Text>
                {connectionState === 'connected' ? (
                  <Text style={styles.callDurationTop}>
                    {formatDuration(callDuration)}
                  </Text>
                ) : (
                  <Text style={styles.callStatusTop}>
                    {getConnectionStatusText()}
                  </Text>
                )}
              </View>
            </View>
          </Animated.View>
        )}

        {/* Bottom Controls - Always show when not connected */}
        {(showControls || connectionState !== 'connected') && (
          <Animated.View
            style={[
              styles.bottomControls, 
              { opacity: connectionState !== 'connected' ? 1 : controlsOpacity }
            ]}
          >
            <View style={styles.controlsRow}>
              {/* Mute Button */}
              <TouchableOpacity
                style={styles.controlButtonWhatsApp}
                onPress={() => {
                  onToggleMute && onToggleMute();
                }}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.controlIconCircle,
                  isMuted && styles.controlIconCircleActive
                ]}>
                  <VectorIcon
                    name={isMuted ? 'mic-off' : 'mic'}
                    size={26}
                    color={COLORS.textLight}
                  />
                </View>
                <Text style={styles.controlLabel}>
                  {isMuted ? t('callComponents.unmute') : t('callComponents.mute')}
                </Text>
              </TouchableOpacity>

              {/* Switch Camera Button - Front/Back */}
              <TouchableOpacity
                style={styles.controlButtonWhatsApp}
                onPress={() => {
                  console.log('🔄 Switch camera pressed');
                  onSwitchCamera && onSwitchCamera();
                }}
                activeOpacity={0.7}
              >
                <View style={styles.controlIconCircle}>
                  <VectorIcon
                    name="flip-camera-ios"
                    size={26}
                    color={COLORS.textLight}
                  />
                </View>
                <Text style={styles.controlLabel}>
                  {t('callComponents.flip')}
                </Text>
              </TouchableOpacity>

              {/* Speaker Toggle Button */}
              <TouchableOpacity
                style={styles.controlButtonWhatsApp}
                onPress={() => {
                  try {
                    const ringtoneService = require('../../services/ringtoneService').default;
                    const newSpeakerState = ringtoneService.toggleSpeaker(isSpeakerOn);
                    setIsSpeakerOn(newSpeakerState);
                  } catch (error) {
                    console.error('❌ Error toggling speaker:', error);
                  }
                }}
                activeOpacity={0.7}
              >
                <View style={[
                  styles.controlIconCircle,
                  isSpeakerOn && styles.controlIconCircleActive
                ]}>
                  <VectorIcon
                    name={isSpeakerOn ? 'volume-up' : 'volume-down'}
                    size={26}
                    color={COLORS.textLight}
                  />
                </View>
                <Text style={styles.controlLabel}>
                  {t('callComponents.speaker')}
                </Text>
              </TouchableOpacity>

              {/* End Call Button */}
              <TouchableOpacity
                style={styles.controlButtonWhatsApp}
                onPress={onEndCall}
                activeOpacity={0.7}
              >
                <View style={styles.endCallButtonWhatsApp}>
                  <VectorIcon name="call-end" size={28} color={COLORS.textLight} />
                </View>
                <Text style={styles.controlLabel}>{t('callComponents.end')}</Text>
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}

        {/* No Video Overlay - WhatsApp Style */}
        {!remoteStream && !localStream && (
          <View style={styles.noVideoOverlayWhatsApp}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarLargeText}>
                {participantName?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            </View>
            <Text style={styles.participantNameLarge}>{participantName}</Text>
            {connectionState === 'connecting' && (
              <Text style={styles.statusTextLarge}>{t('callComponents.calling')}{connectingDots}</Text>
            )}
            {connectionState === 'failed' && (
              <Text style={styles.statusTextLarge}>{t('callComponents.connectionFailed')}</Text>
            )}
          </View>
        )}

        {/* Remote Video Off Overlay */}
        {remoteStream && !localStream && (
          <View style={styles.remoteVideoOffOverlay}>
            <View style={styles.avatarLarge}>
              <Text style={styles.avatarLargeText}>
                {participantName?.charAt(0)?.toUpperCase() || 'U'}
              </Text>
            </View>
            <Text style={styles.participantNameLarge}>{participantName}</Text>
            <View style={styles.videoOffBadge}>
              <VectorIcon name="videocam-off" size={16} color={COLORS.textLight} />
              <Text style={styles.videoOffText}>{t('callComponents.cameraIsOff')}</Text>
            </View>
          </View>
        )}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  videoContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  remoteVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: '#000',
  },
  
  // Top Bar - WhatsApp Style
  topBar: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 80,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingTop: Platform.OS === 'android' ? 30 : 40,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    zIndex: 10,
  },
  backButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  participantInfoTop: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
  },
  avatarSmall: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: SPACING.sm,
  },
  avatarText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
  },
  participantDetails: {
    flex: 1,
  },
  participantNameTop: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  callDurationTop: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.sm,
    opacity: 0.8,
    marginTop: 2,
  },
  callStatusTop: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.sm,
    opacity: 0.8,
    marginTop: 2,
  },
  topBarButton: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: SPACING.sm,
  },
  
  // Local Video - WhatsApp Style
  localVideoContainer: {
    position: 'absolute',
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.5,
    shadowRadius: 6,
    backgroundColor: '#1a1a1a',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.9)',
    zIndex: 20,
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
    color: COLORS.textLight,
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
    backgroundColor: COLORS.textLight,
  },
  localVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  localVideoBorder: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: 12,
  },
  localVideoContainerLarge: {
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    borderRadius: 0,
    elevation: 0,
    shadowOpacity: 0,
  },
  videoOffContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoOffIconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoLoadingContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoLoadingText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    marginTop: SPACING.md,
    opacity: 0.8,
  },
  
  // Bottom Controls - WhatsApp Style
  bottomControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingBottom: Platform.OS === 'android' ? 30 : 40,
    paddingTop: 20,
    paddingHorizontal: SPACING.lg,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
  controlsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  controlButtonWhatsApp: {
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 70,
  },
  controlIconCircle: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  controlIconCircleActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
  },
  endCallButtonWhatsApp: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  controlLabel: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xs,
    fontWeight: '500',
  },
  
  // No Video Overlay - WhatsApp Style
  noVideoOverlayWhatsApp: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
    paddingTop: 100,
  },
  remoteVideoOffOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarLarge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.xl,
  },
  avatarLargeText: {
    color: COLORS.textLight,
    fontSize: 48,
    fontWeight: '600',
  },
  participantNameLarge: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xxl,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  statusTextLarge: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.lg,
    opacity: 0.8,
  },
  videoOffBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: 20,
    marginTop: SPACING.md,
  },
  videoOffText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.sm,
    marginLeft: SPACING.xs,
  },
  
  // Calling/Ringing Overlay
  callingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.95)',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 120,
    paddingBottom: 60,
    zIndex: 5,
  },
  callingIconContainer: {
    marginBottom: SPACING.xl,
  },
  callingIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 8,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  callingInfoContainer: {
    alignItems: 'center',
    flex: 1,
    justifyContent: 'center',
  },
  callingStatusText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xl,
    fontWeight: '500',
    marginTop: SPACING.lg,
    letterSpacing: 0.5,
  },
  callingEndCallContainer: {
    width: '100%',
    alignItems: 'center',
    paddingBottom: 40,
  },
  callingEndCallButton: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  callingEndCallIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: '#dc3545',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.sm,
    elevation: 8,
    shadowColor: '#dc3545',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },
  callingEndCallText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  
  // Connecting Overlay
  connectingOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 5,
  },
  connectingIconContainer: {
    marginBottom: SPACING.xl,
  },
  connectingIconCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  connectingText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    marginTop: SPACING.md,
  },
  connectingSubtext: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    opacity: 0.7,
    marginTop: SPACING.xs,
  },
  
  // Fallback
  fallbackContainer: {
    flex: 1,
    backgroundColor: '#1a1a1a',
    justifyContent: 'center',
    alignItems: 'center',
  },
  fallbackText: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    marginTop: SPACING.md,
  },
  fallbackSubtext: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    opacity: 0.7,
    marginTop: SPACING.xs,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
    position: 'relative',
  },
  remoteVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
    backgroundColor: COLORS.background,
  },
  localVideo: {
    flex: 1,
    width: '100%',
    height: '100%',
  },
  localVideoContainerLarge: {
    // When no remote stream, make local video full screen
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    borderWidth: 0,
    borderRadius: 0,
    elevation: 0,
    shadowOpacity: 0,
    zIndex: 1,
    backgroundColor: '#000', // Add background to see if container is rendering
  },
  fallbackSubtext: {
    color: COLORS.textLight,
    fontSize: FONT_SIZES.md,
    opacity: 0.7,
    marginTop: SPACING.xs,
  },
});

// Wrap with React.memo to prevent unnecessary re-renders
// Only re-render when props actually change
export default React.memo(VideoCallOverlay, (prevProps, nextProps) => {
  // Custom comparison function
  // Return true if props are equal (skip re-render)
  // Return false if props changed (do re-render)
  
  // CRITICAL FIX: Compare track counts, not just stream IDs
  // During video upgrade, stream ID stays same but video tracks are added
  const prevLocalVideoTracks = prevProps.localStream?.getVideoTracks().length || 0;
  const nextLocalVideoTracks = nextProps.localStream?.getVideoTracks().length || 0;
  const prevRemoteVideoTracks = prevProps.remoteStream?.getVideoTracks().length || 0;
  const nextRemoteVideoTracks = nextProps.remoteStream?.getVideoTracks().length || 0;
  
  const streamsEqual = 
    prevProps.localStream?.id === nextProps.localStream?.id &&
    prevLocalVideoTracks === nextLocalVideoTracks &&
    prevProps.remoteStream?.id === nextProps.remoteStream?.id &&
    prevRemoteVideoTracks === nextRemoteVideoTracks;
  
  const stateEqual =
    prevProps.connectionState === nextProps.connectionState &&
    prevProps.callDuration === nextProps.callDuration &&
    prevProps.isMuted === nextProps.isMuted &&
    prevProps.isVideoOff === nextProps.isVideoOff;
  
  const participantEqual =
    prevProps.participantName === nextProps.participantName &&
    prevProps.isProvider === nextProps.isProvider;
  
  const shouldSkipRender = streamsEqual && stateEqual && participantEqual;
  
  if (!shouldSkipRender) {
    console.log('📹 VideoCallOverlay will re-render:', {
      streamsChanged: !streamsEqual,
      stateChanged: !stateEqual,
      participantChanged: !participantEqual,
      localVideoTracks: `${prevLocalVideoTracks} -> ${nextLocalVideoTracks}`,
      remoteVideoTracks: `${prevRemoteVideoTracks} -> ${nextRemoteVideoTracks}`,
    });
  }
  
  return shouldSkipRender;
});
