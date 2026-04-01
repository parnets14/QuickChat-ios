import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  Alert,
  BackHandler,
  Modal,
  Text,
  TouchableOpacity,
  ToastAndroid,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';

// Components
import VideoCallOverlay from '../../components/call/VideoCallOverlay';
import CallControls from '../../components/call/CallControls';
import VideoUpgradeModal from '../../components/call/VideoUpgradeModal';
import BillingInfo from '../../components/billing/BillingInfo';
import MessageList from '../../components/chat/MessageList';
import MessageInput from '../../components/chat/MessageInput';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';
import CustomAlert from '../../components/common/CustomAlert';
import VectorIcon from '../../components/common/VectorIcon';

// Services
import webrtcService from '../../services/webrtcService';
import chatSocketService from '../../services/chatSocket';
import billingService from '../../services/billingService';
import api from '../../services/api';

// Redux
import { selectUser, selectGuest, selectIsGuest } from '../../store/slices/authSlice';
import {
  setCurrentConsultation,
  addMessage,
  clearCurrentConsultation,
} from '../../store/slices/consultationSlice';

// Constants
import { COLORS, SPACING, FONT_SIZES, BORDER_RADIUS } from '../../config/constants';
import { useTranslation } from 'react-i18next';

const ConsultationRoomScreenClean = ({ route, navigation }) => {
  const { t } = useTranslation();
  const {
    consultationId,
    providerId,
    providerName,
    clientName,
    mode = 'chat',
    isProvider = false,
    rates = {},
  } = route.params || {};

  const dispatch = useDispatch();
  
  // Redux state - Handle both regular users and guests
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isGuest = useSelector(selectIsGuest);
  
  // Use guest data if user is a guest, otherwise use regular user data
  const currentUser = isGuest ? guest : user;
  const userId = isGuest ? guest?.id : user?._id;
  const userName = isGuest ? guest?.name : user?.fullName;
  
  console.log('👤 ConsultationRoomScreenClean - User State:', {
    isGuest,
    userId,
    userName,
    hasUser: !!user,
    hasGuest: !!guest,
    hasCurrentUser: !!currentUser,
  });
  
  const { currentConsultation, messages } = useSelector(
    state => state.consultation,
  );

  // Core state
  const [callMode, setCallMode] = useState(mode);
  const [connectionState, setConnectionState] = useState('new');
  const [callDuration, setCallDuration] = useState(0);
  const [messageText, setMessageText] = useState('');
  const [isTyping, setIsTyping] = useState(false);

  // Call state
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true); // ADDED: Speaker state (default ON for video calls)
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callStartTime, setCallStartTime] = useState(null);

  // Billing state
  const [walletBalance, setWalletBalance] = useState(0);
  const [currentCost, setCurrentCost] = useState(0);
  const [perMinuteRate, setPerMinuteRate] = useState(
    (rates && (rates.video || rates.audio)) || 0,
  );
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);

  // UI state
  const [showEndModal, setShowEndModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [showCallEndAlert, setShowCallEndAlert] = useState(false);
  const [callEndedBy, setCallEndedBy] = useState('');
  
  // Video upgrade modal state
  const [showVideoUpgradeModal, setShowVideoUpgradeModal] = useState(false);
  const [videoUpgradeRequestData, setVideoUpgradeRequestData] = useState(null);

  // Refs
  const callTimerRef = useRef(null);
  const billingTimerRef = useRef(null);

  // Toast utility function
  const showToast = (message, type = 'info') => {
    if (Platform.OS === 'android') {
      const duration = type === 'error' ? ToastAndroid.LONG : ToastAndroid.SHORT;
      ToastAndroid.show(message, duration);
    } else {
      // Fallback for iOS
      Alert.alert('Info', message);
    }
  };

  // Initialize consultation
  useEffect(() => {
    initializeConsultation();
    setupWebRTCCallbacks();
    setupSocketListeners();
    setupBackHandler();

    return cleanup;
  }, []);

  // Call timer
  useEffect(() => {
    if (callStartTime && connectionState === 'connected') {
      callTimerRef.current = setInterval(() => {
        const elapsed = Math.floor((Date.now() - callStartTime) / 1000);
        setCallDuration(elapsed);
      }, 1000);
    } else {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
        callTimerRef.current = null;
      }
    }

    return () => {
      if (callTimerRef.current) {
        clearInterval(callTimerRef.current);
      }
    };
  }, [callStartTime, connectionState]);

  // Billing timer (for clients only)
  useEffect(() => {
    if (!isProvider && connectionState === 'connected' && perMinuteRate > 0) {
      billingTimerRef.current = setInterval(() => {
        updateBilling();
      }, 1000);
    } else {
      if (billingTimerRef.current) {
        clearInterval(billingTimerRef.current);
        billingTimerRef.current = null;
      }
    }

    return () => {
      if (billingTimerRef.current) {
        clearInterval(billingTimerRef.current);
      }
    };
  }, [connectionState, isProvider, perMinuteRate]);

  const initializeConsultation = async () => {
    try {
      setIsLoading(true);

      // Load consultation data
      // dispatch(getConsultation(consultationId));

      // CRITICAL FIX: If provider is accepting a call, call the billing/accept API
      if (isProvider && consultationId) {
        try {
          console.log('💰 Provider accepting call - calling billing/accept API...');
          const response = await api.post('/billing/accept', {
            consultationId,
          });
          console.log('✅ Billing accept API response:', response.data);
          
          if (response.data.success) {
            console.log('💰 Billing started successfully:', {
              billingStarted: response.data.data.billingStarted,
              startTime: response.data.data.startTime,
              bothSidesAccepted: response.data.data.bothSidesAccepted,
            });
          }
        } catch (error) {
          console.error('❌ Error calling billing/accept API:', error);
          // Don't fail the call if billing API fails, but log it
        }
      }

      // Initialize WebRTC if needed - AUTO CONNECT
      if (callMode !== 'chat') {
                await initializeWebRTC();
      }

      // Load wallet balance for clients
      if (!isProvider) {
        await loadWalletBalance();
      }

      setIsLoading(false);
    } catch (error) {
      console.error('Failed to initialize consultation:', error);
      setIsLoading(false);
      showToast('Failed to initialize consultation', 'error');
    }
  };

  const initializeWebRTC = async () => {
    try {
      // FIXED: Ensure callMode is properly set based on route params for app-to-app calls
      const actualCallMode = mode || route.params?.consultationType || route.params?.mode || 'audio';
      
      console.log('🎥 Initializing WebRTC with mode:', actualCallMode);
      
      // Update callMode if it doesn't match the intended mode
      if (callMode !== actualCallMode && actualCallMode !== 'chat') {
        console.log('🔄 Updating callMode from', callMode, 'to', actualCallMode);
        setCallMode(actualCallMode);
      }

      // CRITICAL FIX: Determine if this user should be the initiator
      // For app-to-app calls:
      // - If isIncomingCall is true, this user is answering (not initiator)
      // - If isIncomingCall is false/undefined, this user is calling (initiator)
      // - If isProvider is true and isIncomingCall is true, provider is answering
      // - If isProvider is false, client is calling (initiator)
      const isIncomingCall = route.params?.isIncomingCall || route.params?.callAccepted || false;
      const shouldBeInitiator = !isIncomingCall && !isProvider;
      
      console.log('🎯 WebRTC Initiator Logic:', {
        isProvider,
        isIncomingCall,
        shouldBeInitiator,
        routeParams: route.params,
        finalCallMode: actualCallMode,
        consultationId: consultationId,
      });

      console.log('🐛 DEBUG: Manual WebRTC controls available:');
      console.log('🐛 webrtcService.debugCreateOffer() - Create offer manually');
      console.log('🐛 webrtcService.forceCreateOffer() - Force create offer');
      console.log('🐛 webrtcService.getConnectionStats() - Check connection status');
      console.log('🐛 webrtcService.testRestartCamera() - Restart camera if black screen');
      console.log('🐛 webrtcService.testVideoDisplay() - Check video display details');
      console.log('🐛 webrtcService.resetPeerConnection() - Reset peer connection');
      console.log('🐛 webrtcService.testCameraPermissions() - Test camera permissions');
      console.log('🐛 webrtcService.testBasicCamera() - Test camera with basic constraints');

      // CRITICAL: Make local video visible immediately
      global.webrtcService = webrtcService; // Make accessible for debugging

      // DISABLED: Auto-test causes camera to stop
      // setTimeout(() => {
      //   console.log('🔍 AUTO-TESTING: Running video display test...');
      //   webrtcService.testVideoDisplay();
      // }, 3000);

      await webrtcService.initialize(
        consultationId, 
        actualCallMode, // Pass the actual mode string, not boolean
        shouldBeInitiator
      );

      if (actualCallMode !== 'chat') {
        setCallStartTime(Date.now());
      }
    } catch (error) {
      console.error('WebRTC initialization failed:', error);
      showToast('Call connection failed', 'error');
    }
  };

  const setupWebRTCCallbacks = () => {
    webrtcService.onLocalStream = stream => {
      console.log('📹 CALLBACK: Local stream received:', !!stream);
      if (stream) {
        console.log('📹 CALLBACK: Local stream details:', {
          id: stream.id,
          active: stream.active,
          videoTracks: stream.getVideoTracks().length,
          audioTracks: stream.getAudioTracks().length,
        });
        
        // Log video track details
        const videoTracks = stream.getVideoTracks();
        videoTracks.forEach((track, index) => {
          console.log(`📹 CALLBACK: Local video track ${index}:`, {
            id: track.id,
            enabled: track.enabled,
            readyState: track.readyState,
            muted: track.muted,
          });
        });
        
              }
      setLocalStream(stream);
    };

    // Add mode change callback to update UI when switching to video
    webrtcService.onModeChange = (newMode) => {
      console.log('📹 CALLBACK: Mode changed to:', newMode);
      setCallMode(newMode);
      if (newMode === 'video') {
        showToast('Video call started!', 'success');
      }
    };

    webrtcService.onRemoteStream = stream => {
      console.log('📹 CALLBACK: Remote stream received:', !!stream);
      
      // CRITICAL DEBUG: Log detailed stream info
      if (stream) {
        console.log('📹 CALLBACK: Remote stream details:', {
          id: stream.id,
          active: stream.active,
          videoTracks: stream.getVideoTracks().length,
          audioTracks: stream.getAudioTracks().length,
        });
        
        // Log video track details
        const videoTracks = stream.getVideoTracks();
        videoTracks.forEach((track, index) => {
          console.log(`📹 CALLBACK: Remote video track ${index}:`, {
            id: track.id,
            enabled: track.enabled,
            readyState: track.readyState,
            muted: track.muted,
          });
        });
        
        // Test if stream URL is valid
        try {
          const streamUrl = stream.toURL();
          console.log('📹 CALLBACK: Remote stream URL generated:', streamUrl);
        } catch (error) {
          console.error('❌ CALLBACK: Error generating remote stream URL:', error);
        }
        
              } else {
        console.log('❌ CALLBACK: Remote stream is null/undefined');
        
        // CRITICAL FIX: Try to force refresh remote stream
        setTimeout(() => {
          console.log('🔧 Attempting to force refresh remote stream...');
          webrtcService.forceRefreshRemoteStream();
        }, 2000);
      }
      
      setRemoteStream(stream);
    };

    webrtcService.onConnectionStateChange = state => {
      console.log('🔗 Connection state changed:', state);
      setConnectionState(state);

      // Show connection status via toast
      switch (state) {
        case 'connecting':
                    
          // CRITICAL FIX: If stuck in connecting for too long, try creating offer
          setTimeout(() => {
            if (connectionState === 'connecting' && !webrtcService.remoteStream) {
              console.log('🔧 Still connecting after 10 seconds, trying to create offer...');
              webrtcService.forceCreateOfferNow();
            }
          }, 10000); // 10 seconds
          
          // CRITICAL FIX: Check for stuck 'have-local-offer' state
          setTimeout(() => {
            if (webrtcService.peerConnection?.signalingState === 'have-local-offer' && 
                connectionState === 'connecting') {
              console.log('🚨 DETECTED STUCK STATE: have-local-offer for 20 seconds');
              webrtcService.handleStuckOfferState();
            }
          }, 20000); // 20 seconds
          break;
        case 'connected':
                    if (!callStartTime) {
            setCallStartTime(Date.now());
          }
          break;
        case 'disconnected':
          showToast(t('consultation.callDisconnected'), 'error');
          break;
        case 'failed':
          showToast(t('consultation.connectionFailed'), 'error');
          break;
      }
    };

    webrtcService.onError = error => {
      console.error('WebRTC Error:', error);
      showToast(error.message || 'Connection error', 'error');
    };

    // Video upgrade request callback
    webrtcService.onVideoUpgradeRequest = data => {
      console.log('📹 CLEAN: Video upgrade request received in callback:', data);
      console.log('📹 CLEAN: Setting modal state...');
      setVideoUpgradeRequestData(data);
      setShowVideoUpgradeModal(true);
      console.log('📹 CLEAN: Modal state set to true');
    };
    
    console.log('✅ WebRTC callbacks setup complete (including video upgrade)');
  };

  const setupSocketListeners = () => {
    const socket = chatSocketService.getSocket();
    if (!socket) return;

    // Join consultation room
    socket.emit('consultation:join', { consultationId });

    // Listen for messages
    socket.on('consultation:message', message => {
      console.log('📨 CLIENT: Received message:', {
        messageId: message._id,
        sender: message.sender,
        senderType: typeof message.sender,
        currentUserId: userId,
        currentUserIdType: typeof userId,
        match: message.sender === userId,
        messageText: message.message?.substring(0, 20),
      });
      dispatch(addMessage(message));
    });

    // Listen for typing
    socket.on('typing:start', ({ userId: typingUserId }) => {
      if (typingUserId !== userId) {
        setIsTyping(true);
      }
    });

    socket.on('typing:stop', ({ userId: typingUserId }) => {
      if (typingUserId !== userId) {
        setIsTyping(false);
      }
    });

    // Note: Video upgrade acceptance/rejection is handled in webrtcService
    // We just need to update UI state when mode changes via onConnectionStateChange callback

    // Listen for consultation end events
    socket.on('consultation:ended', (data) => {
      console.log('📞 Consultation ended by other party:', data);
      
      // Use the name from backend if available, otherwise determine from role
      let endedByName = data.endedByName || 'the other party';
      
      // If backend didn't provide name, determine from role
      if (!data.endedByName && data.endedBy) {
        if (data.endedBy === 'provider') {
          endedByName = isProvider ? 'You' : providerName;
        } else {
          endedByName = isProvider ? clientName : 'You';
        }
      }
      
      // Only show alert if ended by other party
      const wasEndedByMe = (data.endedBy === 'provider' && isProvider) || 
                           (data.endedBy === 'client' && !isProvider);
      
      if (!wasEndedByMe) {
        setCallEndedBy(endedByName);
        setShowCallEndAlert(true);
      } else {
        // If we ended it, just cleanup and go back
        cleanup();
        navigation.goBack();
      }
    });

    // Listen for connection issues
    socket.on('consultation:connection-lost', (data) => {
      console.log('📞 Connection lost:', data);
      Alert.alert(
        t('consultation.connectionLost'),
        t('consultation.connectionLostMessage'),
        [
          {
            text: t('consultation.retry'),
            onPress: () => {
              // Attempt to reconnect
              initializeConsultation();
            },
          },
          {
            text: t('consultation.endCall'),
            onPress: () => {
              confirmEndCall();
            },
          },
        ]
      );
    });

    // Listen for billing issues
    socket.on('billing:insufficient-funds', (data) => {
      console.log('💰 Insufficient funds:', data);
      setShowInsufficientFunds(true);
    });

    socket.on('billing:terminated', (data) => {
      console.log('💰 Call terminated due to billing:', data);
      Alert.alert(
        t('consultation.callEnded'),
        t('consultation.callEndedInsufficientFunds'),
        [
          {
            text: t('common.ok'),
            onPress: () => {
              cleanup();
              navigation.goBack();
            },
          },
        ],
        { cancelable: false }
      );
    });
  };

  const setupBackHandler = () => {
    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      () => {
        if (connectionState === 'connected') {
          setShowEndModal(true);
          return true;
        }
        return false;
      },
    );

    return () => backHandler.remove();
  };

  const loadWalletBalance = async () => {
    try {
      const balance = await billingService.getWalletBalance();
      setWalletBalance(balance);
    } catch (error) {
      console.error('Failed to load wallet balance:', error);
    }
  };

  const updateBilling = () => {
    if (callDuration > 0 && perMinuteRate > 0) {
      const cost = (callDuration / 60) * perMinuteRate;
      setCurrentCost(cost);

      // Check if balance is sufficient
      if (cost >= walletBalance) {
        setShowInsufficientFunds(true);
      }
    }
  };

  const cleanup = () => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }
    if (billingTimerRef.current) {
      clearInterval(billingTimerRef.current);
    }

    webrtcService.cleanup();
    dispatch(clearCurrentConsultation());
  };

  // Event handlers
  const handleSendMessage = useCallback(
    text => {
      const socket = chatSocketService.getSocket();
      if (!socket || !text.trim()) return;

      const messageData = {
        consultationId,
        message: text,
        type: 'text',
      };

      socket.emit('consultation:message', messageData);
      setMessageText('');
    },
    [consultationId],
  );

  const handleToggleMute = useCallback(() => {
    const newMutedState = !isMuted;
    webrtcService.toggleMute();
    setIsMuted(newMutedState);
    console.log('🎤 Mute toggled to:', newMutedState);
  }, [isMuted]);

  const handleToggleVideo = useCallback(() => {
    const enabled = webrtcService.toggleVideo();
    setIsVideoOff(!enabled);
  }, [isVideoOff]);

  // Switch camera handler
  const handleSwitchCamera = useCallback(async () => {
    try {
      console.log('🔄 Switching camera...');
      await webrtcService.switchCamera();
      showToast(t('consultation.cameraSwitched'), 'info');
    } catch (error) {
      console.error('Failed to switch camera:', error);
      showToast(t('consultation.cameraSwitchFailed'), 'error');
    }
  }, []);

  // ADDED: Speaker toggle handler
  const handleToggleSpeaker = useCallback(async () => {
    try {
      const newSpeakerState = await webrtcService.toggleSpeaker();
      setIsSpeakerOn(newSpeakerState);
      showToast(newSpeakerState ? t('consultation.speakerOn') : t('consultation.earpiece'), 'info');
    } catch (error) {
      console.error('Failed to toggle speaker:', error);
      showToast(t('consultation.speakerToggleFailed'), 'error');
    }
  }, []);

  const handleUpgradeToVideo = useCallback(async () => {
    try {
      showToast(t('consultation.upgradingToVideo'), 'info');
      const success = await webrtcService.requestVideoUpgrade();
      if (success) {
              }
    } catch (error) {
      showToast(t('consultation.upgradeToVideoFailed'), 'error');
    }
  }, []);

  // Handle video upgrade acceptance
  const handleAcceptVideoUpgrade = useCallback(async () => {
    try {
      setShowVideoUpgradeModal(false);
            const success = await webrtcService.acceptVideoUpgrade();
      if (!success) {
        showToast('Failed to accept video upgrade', 'error');
      }
      // Note: callMode will be updated via onModeChange callback
    } catch (error) {
      console.error('❌ Error in handleAcceptVideoUpgrade:', error);
      showToast('Failed to accept video upgrade', 'error');
    }
  }, []);

  // Handle video upgrade rejection
  const handleRejectVideoUpgrade = useCallback(async () => {
    try {
      setShowVideoUpgradeModal(false);
      await webrtcService.rejectVideoUpgrade();
          } catch (error) {
      console.error('Error rejecting video upgrade:', error);
    }
  }, []);

  const handleEndCall = useCallback(() => {
    console.log('🔚 End call requested, connection state:', connectionState);
    
    if (connectionState === 'connected') {
      setShowEndModal(true);
    } else {
      // If not connected, end immediately with cleanup
      console.log('🔚 Ending call immediately (not connected)');
      confirmEndCall();
    }
  }, [connectionState, navigation]);

  const confirmEndCall = useCallback(async () => {
    console.log('🔚 Confirming end call...');
    
    // Calculate call duration
    const callDuration = callStartTime ? Date.now() - callStartTime : 0;
    const callWasEstablished = connectionState === 'connected' || callDuration > 5000;
    
    console.log('📊 Call end - rating decision:', {
      callDuration,
      callDurationSeconds: Math.floor(callDuration / 1000),
      connectionState,
      callWasEstablished,
      consultationId,
    });
    
    // CRITICAL FIX: Await the endConsultation call to ensure billing API is called
    console.log('📞 Ending consultation via WebRTC service...');
    await webrtcService.endConsultation();
    console.log('✅ WebRTC endConsultation completed (billing should be processed)');
    
    // Also send via socket directly as backup
    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      console.log('📤 Sending backup consultation:end event');
      socket.emit('consultation:end', { 
        consultationId,
        endedBy: isProvider ? 'provider' : 'client',
        timestamp: new Date().toISOString(),
      });
    }

    // Perform local cleanup
    cleanup();
    setShowEndModal(false);
    
    // Navigate to rating screen if call was established
    if (callWasEstablished && consultationId) {
      console.log('✅ Navigating to rating screen - call was established');
      
      setTimeout(() => {
        const participantName = isProvider ? clientName : providerName;
        const participantId = isProvider ? route.params?.clientId : providerId;
        
        navigation.navigate('RatingScreen', {
          consultationId,
          participantName: participantName || 'User',
          participantPhoto: null,
          participantId,
          consultationType: callMode,
          isProvider,
        });
      }, 300);
    } else {
      console.log('❌ Not showing rating - call too short or not established');
      // Navigate back for short calls
      setTimeout(() => {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
        });
      }, 100);
    }
  }, [consultationId, navigation, isProvider, callMode, connectionState, callStartTime, clientName, providerName, providerId, route.params]);

  const handleAddFunds = useCallback(() => {
    // Navigate to wallet/add funds screen
    navigation.navigate('Wallet');
  }, [navigation]);

  const handleMinimizeCall = useCallback(() => {
    // Implement picture-in-picture or minimize functionality
    navigation.goBack();
  }, [navigation]);

  const handleDebugRemoteStream = useCallback(() => {
    console.log('🐛 Manual debug remote stream triggered');
    webrtcService.debugRemoteStreamStatus();
    webrtcService.forceRefreshRemoteStream();
  }, []);

  const handleCallEndAlertClose = useCallback(() => {
    console.log('🔔 Call end alert closed');
    
    setShowCallEndAlert(false);
    setCallEndedBy('');
    
    // Calculate call duration
    const callDuration = callStartTime ? Date.now() - callStartTime : 0;
    const callWasEstablished = connectionState === 'connected' || callDuration > 5000;
    
    console.log('📊 Call ended by other party - rating decision:', {
      callDuration,
      callDurationSeconds: Math.floor(callDuration / 1000),
      connectionState,
      callWasEstablished,
      consultationId,
    });
    
    cleanup();
    
    // Navigate to rating screen if call was established
    if (callWasEstablished && consultationId) {
      console.log('✅ Navigating to rating screen - call was established');
      
      setTimeout(() => {
        const participantName = isProvider ? clientName : providerName;
        const participantId = isProvider ? route.params?.clientId : providerId;
        
        navigation.navigate('RatingScreen', {
          consultationId,
          participantName: participantName || 'User',
          participantPhoto: null,
          participantId,
          consultationType: callMode,
          isProvider,
        });
      }, 300);
    } else {
      console.log('❌ Not showing rating - call too short or not established');
      // Navigate back for short calls
      navigation.reset({
        index: 0,
        routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
      });
    }
  }, [navigation, callMode, connectionState, callStartTime, consultationId, isProvider, clientName, providerName, providerId, route.params]);

  if (isLoading) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />
        <View style={styles.loadingContainer}>
          <LoadingSpinner overlay text={t('consultation.connectingToCall')} />
          <Text style={styles.loadingText}>
            {callMode === 'video' ? t('consultation.preparingVideoCall') : t('consultation.preparingAudioCall')}
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // FIXED: More robust video call detection for app-to-app calls
  const isVideoCall = callMode === 'video' || 
    (callMode !== 'chat' && (localStream || remoteStream) && 
     (route.params?.consultationType === 'video' || route.params?.mode === 'video'));
  
  const participantName = isProvider ? clientName : providerName;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.background} />

      {/* Video Call Overlay - SINGLE INSTANCE ONLY */}
      {(isVideoCall || callMode === 'video') && (
        <VideoCallOverlay
          key={`video-overlay-${localStream?.id || 'no-stream'}`}
          localStream={localStream}
          remoteStream={remoteStream}
          connectionState={connectionState}
          callDuration={callDuration}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          isSpeakerOn={isSpeakerOn}
          onToggleMute={handleToggleMute}
          onToggleVideo={handleToggleVideo}
          onSwitchCamera={handleSwitchCamera}
          onToggleSpeaker={handleToggleSpeaker}
          onEndCall={handleEndCall}
          onMinimize={handleMinimizeCall}
          participantName={participantName}
          isProvider={isProvider}
        />
      )}

      {/* Chat Interface */}
      {!isVideoCall && callMode !== 'video' && (
        <View style={styles.chatContainer}>
          {/* Chat Header */}
          <View style={styles.chatHeader}>
            <TouchableOpacity
              style={styles.chatBackButton}
              onPress={() => {
                Alert.alert(
                  t('consultation.endCall'),
                  t('consultation.confirmEndCall'),
                  [
                    { text: t('common.cancel'), style: 'cancel' },
                    { text: t('consultation.endCall'), onPress: handleEndCall },
                  ],
                );
              }}
            >
              <VectorIcon name="arrow-back" size={24} color={COLORS.surface} />
            </TouchableOpacity>
            <Text style={styles.chatHeaderTitle} numberOfLines={1}>
              {participantName || 'Consultation'}
            </Text>
          </View>

          {/* Billing Info */}
          <BillingInfo
            isVisible={callMode !== 'chat'}
            walletBalance={walletBalance}
            currentCost={currentCost}
            perMinuteRate={perMinuteRate}
            callDuration={callDuration}
            isProvider={isProvider}
            onAddFunds={handleAddFunds}
            onEndCall={handleEndCall}
            showInsufficientFunds={showInsufficientFunds}
            onDismissInsufficientFunds={() => setShowInsufficientFunds(false)}
          />

          {/* Messages */}
          <MessageList
            messages={messages}
            currentUserId={userId}
            showTypingIndicator={isTyping}
            typingUserName={participantName}
          />

          {/* Message Input */}
          <MessageInput
            value={messageText}
            onChangeText={setMessageText}
            onSend={handleSendMessage}
            onTypingStart={() => {
              const socket = chatSocketService.getSocket();
              socket?.emit('typing:start', { consultationId });
            }}
            onTypingStop={() => {
              const socket = chatSocketService.getSocket();
              socket?.emit('typing:stop', { consultationId });
            }}
          />

          {/* Call Controls */}
          {callMode !== 'chat' && (
            <CallControls
              callMode={callMode}
              connectionState={connectionState}
              callDuration={callDuration}
              isMuted={isMuted}
              isVideoOff={isVideoOff}
              isSpeakerOn={isSpeakerOn}
              onToggleMute={handleToggleMute}
              onToggleVideo={handleToggleVideo}
              onToggleSpeaker={handleToggleSpeaker}
              onEndCall={handleEndCall}
              onUpgradeToVideo={handleUpgradeToVideo}
              canUpgradeToVideo={callMode === 'audio'}
              isConnecting={connectionState === 'connecting'}
            />
          )}
        </View>
      )}

      {/* End Call Confirmation Modal */}
      <Modal
        visible={showEndModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowEndModal(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <Text style={styles.modalTitle}>{t('consultation.endCallTitle')}</Text>
            <Text style={styles.modalMessage}>
              {t('consultation.endCallMessage')}
            </Text>

            <View style={styles.modalActions}>
              <Button
                title={t('common.cancel')}
                onPress={() => setShowEndModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title={t('consultation.endCall')}
                onPress={confirmEndCall}
                variant="primary"
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Call Ended Alert */}
      <CustomAlert
        visible={showCallEndAlert}
        title={t('consultation.callEnded')}
        message={t('consultation.callEndedBy', { name: callEndedBy })}
        icon="call-end"
        iconColor={COLORS.error}
        buttonText={t('common.ok')}
        onClose={handleCallEndAlertClose}
      />

      {/* Video Upgrade Modal */}
      <VideoUpgradeModal
        visible={showVideoUpgradeModal}
        fromName={videoUpgradeRequestData?.fromName || providerName || clientName || 'Partner'}
        onAccept={handleAcceptVideoUpgrade}
        onReject={handleRejectVideoUpgrade}
      />
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  chatContainer: {
    flex: 1,
  },
  chatHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  chatBackButton: {
    padding: SPACING.xs,
    marginRight: SPACING.sm,
  },
  chatHeaderTitle: {
    flex: 1,
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.surface,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.xl,
    alignItems: 'center',
    maxWidth: 320,
    width: '100%',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: SPACING.sm,
  },
  modalMessage: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: SPACING.xl,
  },
  modalActions: {
    flexDirection: 'row',
    gap: SPACING.md,
    width: '100%',
  },
  modalButton: {
    flex: 1,
  },
  videoCallPlaceholder: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.dark,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  videoCallPlaceholderText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.medium,
    marginBottom: SPACING.large,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.dark,
    padding: SPACING.xl,
  },
  loadingText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.medium,
    textAlign: 'center',
    marginTop: SPACING.large,
    opacity: 0.8,
  },
});

export default ConsultationRoomScreenClean;
