import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  StyleSheet,
  StatusBar,
  Alert,
  BackHandler,
  Modal,
  Text,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';

// Components
import VideoCallOverlay from '../../components/call/VideoCallOverlay';
import CallControls from '../../components/call/CallControls';
import BillingInfo from '../../components/billing/BillingInfo';
import MessageList from '../../components/chat/MessageList';
import MessageInput from '../../components/chat/MessageInput';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import Button from '../../components/common/Button';

// Services
import webrtcService from '../../services/webrtcService';
import chatSocketService from '../../services/chatSocket';
import billingService from '../../services/billingService';

// Redux
import { selectUser } from '../../store/slices/authSlice';
import {
  setCurrentConsultation,
  addMessage,
  clearCurrentConsultation,
} from '../../store/slices/consultationSlice';

// Constants
import { COLORS, SPACING } from '../../config/constants';

const ConsultationRoomScreenClean = ({ route, navigation }) => {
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
  const user = useSelector(selectUser);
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
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [callStartTime, setCallStartTime] = useState(null);

  // Billing state
  const [walletBalance, setWalletBalance] = useState(0);
  const [currentCost, setCurrentCost] = useState(0);
  const [perMinuteRate, setPerMinuteRate] = useState(
    rates.video || rates.audio || 0,
  );
  const [showInsufficientFunds, setShowInsufficientFunds] = useState(false);

  // UI state
  const [showEndModal, setShowEndModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Refs
  const callTimerRef = useRef(null);
  const billingTimerRef = useRef(null);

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

      // Initialize WebRTC if needed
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
      Alert.alert('Error', 'Failed to initialize consultation');
    }
  };

  const initializeWebRTC = async () => {
    try {
      await webrtcService.initialize(consultationId, callMode === 'video');

      if (callMode !== 'chat') {
        setCallStartTime(Date.now());
      }
    } catch (error) {
      console.error('WebRTC initialization failed:', error);
      Alert.alert('Call Error', 'Failed to initialize call');
    }
  };

  const setupWebRTCCallbacks = () => {
    webrtcService.onLocalStream = stream => {
      setLocalStream(stream);
    };

    webrtcService.onRemoteStream = stream => {
      setRemoteStream(stream);
    };

    webrtcService.onConnectionStateChange = state => {
      setConnectionState(state);

      if (state === 'connected' && !callStartTime) {
        setCallStartTime(Date.now());
      }
    };

    webrtcService.onError = error => {
      console.error('WebRTC Error:', error);
      Alert.alert('Call Error', error.message || 'Connection failed');
    };
  };

  const setupSocketListeners = () => {
    const socket = chatSocketService.getSocket();
    if (!socket) return;

    // Join consultation room
    socket.emit('consultation:join', { consultationId });

    // Listen for messages
    socket.on('consultation:message', message => {
      dispatch(addMessage(message));
    });

    // Listen for typing
    socket.on('typing:start', ({ userId }) => {
      if (userId !== user._id) {
        setIsTyping(true);
      }
    });

    socket.on('typing:stop', ({ userId }) => {
      if (userId !== user._id) {
        setIsTyping(false);
      }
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
    webrtcService.toggleMute();
    setIsMuted(!isMuted);
  }, [isMuted]);

  const handleToggleVideo = useCallback(() => {
    webrtcService.toggleVideo();
    setIsVideoOff(!isVideoOff);
  }, [isVideoOff]);

  const handleUpgradeToVideo = useCallback(async () => {
    try {
      await webrtcService.upgradeToVideo();
      setCallMode('video');
    } catch (error) {
      Alert.alert('Upgrade Failed', 'Could not upgrade to video call');
    }
  }, []);

  const handleEndCall = useCallback(() => {
    if (connectionState === 'connected') {
      setShowEndModal(true);
    } else {
      navigation.goBack();
    }
  }, [connectionState, navigation]);

  const confirmEndCall = useCallback(() => {
    const socket = chatSocketService.getSocket();
    if (socket) {
      socket.emit('consultation:end', { consultationId });
    }

    cleanup();
    setShowEndModal(false);
    navigation.goBack();
  }, [consultationId, navigation]);

  const handleAddFunds = useCallback(() => {
    // Navigate to wallet/add funds screen
    navigation.navigate('Wallet');
  }, [navigation]);

  const handleMinimizeCall = useCallback(() => {
    // Implement picture-in-picture or minimize functionality
    navigation.goBack();
  }, [navigation]);

  if (isLoading) {
    return <LoadingSpinner overlay text="Initializing consultation..." />;
  }

  const isVideoCall = callMode === 'video' && (localStream || remoteStream);
  const participantName = isProvider ? clientName : providerName;

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={COLORS.dark} />

      {/* Video Call Overlay */}
      {isVideoCall && (
        <VideoCallOverlay
          localStream={localStream}
          remoteStream={remoteStream}
          connectionState={connectionState}
          callDuration={callDuration}
          isMuted={isMuted}
          isVideoOff={isVideoOff}
          onToggleMute={handleToggleMute}
          onToggleVideo={handleToggleVideo}
          onEndCall={handleEndCall}
          onMinimize={handleMinimizeCall}
          participantName={participantName}
          isProvider={isProvider}
        />
      )}

      {/* Chat Interface */}
      {!isVideoCall && (
        <View style={styles.chatContainer}>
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
            currentUserId={user._id}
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
              onToggleMute={handleToggleMute}
              onToggleVideo={handleToggleVideo}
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
            <Text style={styles.modalTitle}>End Call?</Text>
            <Text style={styles.modalMessage}>
              Are you sure you want to end this consultation?
            </Text>

            <View style={styles.modalActions}>
              <Button
                title="Cancel"
                onPress={() => setShowEndModal(false)}
                variant="outline"
                style={styles.modalButton}
              />
              <Button
                title="End Call"
                onPress={confirmEndCall}
                variant="primary"
                style={styles.modalButton}
              />
            </View>
          </View>
        </View>
      </Modal>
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
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: SPACING.lg,
  },
  modalContainer: {
    backgroundColor: COLORS.white,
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
});

export default ConsultationRoomScreenClean;
