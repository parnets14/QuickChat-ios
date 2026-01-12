import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  TextInput,
  FlatList,
  Alert,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StatusBar,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import { useNavigation, useRoute } from '@react-navigation/native';

// WebRTC imports
let RTCView = null;
try {
  const webrtc = require('react-native-webrtc');
  RTCView = webrtc.RTCView;
} catch (error) {
  console.log('RTCView not available');
}

// Services
import webrtcService from '../../services/webrtcService';
import chatSocketService from '../../services/chatSocketService';

// Components
import VectorIcon from '../../components/common/VectorIcon';
import MessageBubble from '../../components/chat/MessageBubble';

// Redux
import {
  setCurrentConsultation,
  clearCurrentConsultation,
  addMessage,
} from '../../store/slices/consultationSlice';

// Constants
import { COLORS } from '../../config/constants';

const ConsultationRoomScreenProfessional = () => {
  const navigation = useNavigation();
  const route = useRoute();
  const dispatch = useDispatch();

  // Route params
  const {
    consultationId: routeConsultationId,
    providerId,
    providerName,
    mode = 'chat',
    isIncomingCall = false,
  } = route.params || {};

  // Redux state
  const { user } = useSelector(state => state.auth);

  // Local state - minimal and clean
  const [activeConsultationId, setActiveConsultationId] =
    useState(routeConsultationId);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [callMode, setCallMode] = useState(mode);

  // WebRTC state
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [connectionState, setConnectionState] = useState('new');
  const [isConnecting, setIsConnecting] = useState(false);

  // Call controls
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);

  // Refs
  const flatListRef = useRef(null);
  const callTimerRef = useRef(null);
  const autoConnectTimeoutRef = useRef(null);

  // Initialize on mount
  useEffect(() => {
    initializeConsultation();
    setupWebRTCCallbacks();

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      handleBackPress,
    );

    return () => {
      cleanup();
      backHandler.remove();
    };
  }, []);

  // Auto-connect for incoming calls
  useEffect(() => {
    if (isIncomingCall && callMode !== 'chat') {
      // Auto-connect after 2 seconds for incoming calls
      autoConnectTimeoutRef.current = setTimeout(() => {
        initializeWebRTC();
      }, 2000);
    }
  }, [isIncomingCall, callMode]);

  // Handle back press
  const handleBackPress = () => {
    if (connectionState === 'connected') {
      Alert.alert('End Call', 'Are you sure you want to end this call?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'End Call', onPress: handleEndConsultation },
      ]);
      return true;
    }
    return false;
  };

  // Initialize consultation
  const initializeConsultation = async () => {
    try {
      await chatSocketService.connect();
      setupSocketListeners();

      // Auto-initialize WebRTC for video/audio calls
      if (callMode !== 'chat') {
        setTimeout(() => {
          initializeWebRTC();
        }, 1000);
      }
    } catch (error) {
      console.error('Failed to initialize consultation:', error);
    }
  };

  // Setup socket listeners
  const setupSocketListeners = () => {
    const socket = chatSocketService.getSocket();
    if (!socket) return;

    if (activeConsultationId) {
      socket.emit('join-consultation', {
        consultationId: activeConsultationId,
      });
    }

    socket.on('consultation:message', handleIncomingMessage);
    socket.on('consultation:call-accepted', handleCallAccepted);
    socket.on('consultation:ended', handleConsultationEnded);
  };

  // Handle incoming message
  const handleIncomingMessage = messageData => {
    const message = {
      _id: messageData._id || Date.now().toString(),
      message: messageData.message,
      sender: messageData.sender,
      timestamp: messageData.timestamp,
    };
    setMessages(prev => [...prev, message]);
    scrollToBottom();
  };

  // Handle call accepted - auto-connect
  const handleCallAccepted = async () => {
    try {
      if (!webrtcService.peerConnection) {
        await initializeWebRTC();
      }

      if (!isIncomingCall) {
        await webrtcService.createOffer();
      }
    } catch (error) {
      console.error('Failed to handle call acceptance:', error);
    }
  };

  // Handle consultation ended
  const handleConsultationEnded = () => {
    setTimeout(() => {
      navigation.reset({
        index: 0,
        routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
      });
    }, 1000);
  };

  // Setup WebRTC callbacks
  const setupWebRTCCallbacks = () => {
    webrtcService.onLocalStream = setLocalStream;
    webrtcService.onRemoteStream = setRemoteStream;
    webrtcService.onConnectionStateChange = state => {
      setConnectionState(state);
      if (state === 'connected') {
        setIsConnecting(false);
        startCallTimer();
      } else if (state === 'connecting') {
        setIsConnecting(true);
      }
    };
  };

  // Initialize WebRTC
  const initializeWebRTC = async () => {
    try {
      if (!webrtcService.isWebRTCAvailable()) {
        setCallMode('chat');
        return;
      }

      if (!activeConsultationId) return;

      setIsConnecting(true);

      const shouldBeInitiator = !isIncomingCall;
      await webrtcService.initialize(
        activeConsultationId,
        callMode,
        shouldBeInitiator,
      );
    } catch (error) {
      console.error('Failed to initialize WebRTC:', error);
      setIsConnecting(false);
      setCallMode('chat');
    }
  };

  // Start call timer
  const startCallTimer = () => {
    if (callTimerRef.current) return;

    callTimerRef.current = setInterval(() => {
      setTimeElapsed(prev => prev + 1);
    }, 1000);
  };

  // Send message
  const sendMessage = async () => {
    if (!messageText.trim()) return;

    const message = {
      _id: Date.now().toString(),
      message: messageText.trim(),
      sender: { _id: user?._id, name: user?.fullName || 'You' },
      timestamp: new Date().toISOString(),
    };

    setMessages(prev => [...prev, message]);
    setMessageText('');
    scrollToBottom();

    const socket = chatSocketService.getSocket();
    if (socket?.connected) {
      socket.emit('consultation:message', {
        consultationId: activeConsultationId,
        message: messageText.trim(),
      });
    }
  };

  // Call controls
  const toggleMute = async () => {
    try {
      const muted = await webrtcService.toggleMute();
      setIsMuted(muted);
    } catch (error) {
      console.error('Failed to toggle mute:', error);
    }
  };

  const toggleVideo = async () => {
    try {
      const videoOff = await webrtcService.toggleVideo();
      setIsVideoOff(!videoOff);
    } catch (error) {
      console.error('Failed to toggle video:', error);
    }
  };

  const handleEndConsultation = async () => {
    try {
      webrtcService.reset();
      dispatch(clearCurrentConsultation());

      navigation.reset({
        index: 0,
        routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
      });
    } catch (error) {
      console.error('Failed to end consultation:', error);
    }
  };

  // Utility functions
  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  const formatTime = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };

  const cleanup = () => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }
    if (autoConnectTimeoutRef.current) {
      clearTimeout(autoConnectTimeoutRef.current);
    }
    webrtcService.reset();
  };

  // Render functions
  const renderHeader = () => (
    <View style={styles.header}>
      <TouchableOpacity style={styles.backButton} onPress={handleBackPress}>
        <VectorIcon name="arrow-left" size={24} color={COLORS.surface} />
      </TouchableOpacity>

      <View style={styles.partnerInfo}>
        <Text style={styles.partnerName}>{providerName || 'Consultation'}</Text>
        <Text style={styles.consultationStatus}>
          {connectionState === 'connected'
            ? `Connected • ${formatTime(timeElapsed)}`
            : isConnecting
            ? 'Connecting...'
            : 'Ready'}
        </Text>
      </View>
    </View>
  );

  const renderVideoViews = () => {
    if (callMode !== 'video' || !RTCView) return null;

    return (
      <View style={styles.videoContainer}>
        {/* Remote video */}
        <View style={styles.remoteVideoContainer}>
          {remoteStream ? (
            <RTCView
              style={styles.remoteVideo}
              streamURL={remoteStream.toURL()}
              objectFit="cover"
            />
          ) : (
            <View style={styles.noRemoteVideoContainer}>
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>
                  {(providerName || 'P').charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.waitingForVideoText}>
                {isConnecting
                  ? 'Connecting...'
                  : `Waiting for ${providerName || 'Partner'}`}
              </Text>
            </View>
          )}
        </View>

        {/* Local video */}
        {localStream && (
          <View style={styles.localVideoContainer}>
            <RTCView
              style={styles.localVideo}
              streamURL={localStream.toURL()}
              objectFit="cover"
              mirror={true}
            />
            {isVideoOff && (
              <View style={styles.localVideoOffState}>
                <VectorIcon
                  name="videocam-off"
                  size={20}
                  color={COLORS.surface}
                />
              </View>
            )}
          </View>
        )}

        {/* Connection overlay */}
        {isConnecting && (
          <View style={styles.connectionOverlay}>
            <ActivityIndicator size="large" color={COLORS.surface} />
            <Text style={styles.connectionText}>Connecting...</Text>
          </View>
        )}
      </View>
    );
  };

  const renderCallControls = () => {
    if (callMode === 'chat') return null;

    return (
      <View style={styles.callControlsWrapper}>
        <View style={styles.activeCallControls}>
          {/* Video toggle */}
          {callMode === 'video' && (
            <TouchableOpacity
              style={[
                styles.callControlButton,
                isVideoOff && styles.callControlButtonInactive,
              ]}
              onPress={toggleVideo}
            >
              <VectorIcon
                name={isVideoOff ? 'videocam-off' : 'videocam'}
                size={24}
                color={COLORS.surface}
              />
            </TouchableOpacity>
          )}

          {/* Mute toggle */}
          <TouchableOpacity
            style={[
              styles.callControlButton,
              isMuted && styles.callControlButtonInactive,
            ]}
            onPress={toggleMute}
          >
            <VectorIcon
              name={isMuted ? 'mic-off' : 'mic'}
              size={24}
              color={COLORS.surface}
            />
          </TouchableOpacity>

          {/* End call */}
          <TouchableOpacity
            style={[styles.callControlButton, styles.endCallButton]}
            onPress={handleEndConsultation}
          >
            <VectorIcon name="call-end" size={24} color={COLORS.surface} />
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  const renderMessages = () => (
    <View style={styles.messagesContainer}>
      <FlatList
        ref={flatListRef}
        data={messages}
        renderItem={({ item }) => (
          <MessageBubble
            message={item}
            isUser={item.sender?._id === user?._id}
          />
        )}
        keyExtractor={item => item._id}
        style={styles.messagesList}
        onContentSizeChange={scrollToBottom}
        ListEmptyComponent={() => (
          <View style={styles.emptyMessagesContainer}>
            <VectorIcon
              name="chatbubble"
              size={48}
              color={COLORS.textSecondary}
            />
            <Text style={styles.emptyMessagesTitle}>
              Start your conversation
            </Text>
            <Text style={styles.emptyMessagesSubtitle}>
              Send a message to {providerName || 'Partner'}
            </Text>
          </View>
        )}
      />
    </View>
  );

  const renderMessageInput = () => (
    <View style={styles.messageInputContainer}>
      <View style={styles.inputRow}>
        <TextInput
          style={styles.messageInput}
          value={messageText}
          onChangeText={setMessageText}
          placeholder="Type a message..."
          multiline
          onSubmitEditing={sendMessage}
          returnKeyType="send"
        />
        <TouchableOpacity
          style={[
            styles.sendButton,
            !messageText.trim() && styles.disabledSendButton,
          ]}
          onPress={sendMessage}
          disabled={!messageText.trim()}
        >
          <VectorIcon name="send" size={24} color={COLORS.surface} />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      {renderHeader()}

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Video views */}
        {callMode === 'video' && renderVideoViews()}

        {/* Audio call interface */}
        {callMode === 'audio' && (
          <View style={styles.audioCallContainer}>
            <View style={styles.avatarPlaceholder}>
              <Text style={styles.avatarText}>
                {(providerName || 'P').charAt(0).toUpperCase()}
              </Text>
            </View>
            <Text style={styles.audioCallTitle}>
              {providerName || 'Audio Call'}
            </Text>
            <Text style={styles.audioCallSubtitle}>
              {connectionState === 'connected'
                ? `Connected • ${formatTime(timeElapsed)}`
                : isConnecting
                ? 'Connecting...'
                : 'Ready'}
            </Text>
          </View>
        )}

        {/* Messages */}
        {callMode === 'chat' && renderMessages()}

        {/* Call controls */}
        {callMode !== 'chat' && renderCallControls()}

        {/* Message input */}
        {callMode === 'chat' && renderMessageInput()}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = {
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: COLORS.primary,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
  },
  backButton: {
    padding: 8,
    marginRight: 8,
  },
  partnerInfo: {
    flex: 1,
  },
  partnerName: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.surface,
  },
  consultationStatus: {
    fontSize: 14,
    color: COLORS.surface,
    opacity: 0.8,
    marginTop: 2,
  },
  videoContainer: {
    flex: 1,
    backgroundColor: '#000',
  },
  remoteVideoContainer: {
    flex: 1,
  },
  remoteVideo: {
    flex: 1,
  },
  noRemoteVideoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#1a1a1a',
  },
  avatarPlaceholder: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  avatarText: {
    fontSize: 32,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  waitingForVideoText: {
    fontSize: 16,
    color: COLORS.surface,
    textAlign: 'center',
  },
  localVideoContainer: {
    position: 'absolute',
    top: 60,
    right: 16,
    width: 120,
    height: 160,
    borderRadius: 12,
    overflow: 'hidden',
    backgroundColor: '#333',
  },
  localVideo: {
    flex: 1,
  },
  localVideoOffState: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectionOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectionText: {
    fontSize: 16,
    color: COLORS.surface,
    marginTop: 12,
  },
  audioCallContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    paddingHorizontal: 32,
  },
  audioCallTitle: {
    fontSize: 24,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  audioCallSubtitle: {
    fontSize: 16,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  callControlsWrapper: {
    position: 'absolute',
    bottom: 40,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  activeCallControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(0,0,0,0.8)',
    borderRadius: 30,
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  callControlButton: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: 8,
  },
  callControlButtonInactive: {
    backgroundColor: COLORS.error,
  },
  endCallButton: {
    backgroundColor: COLORS.error,
  },
  messagesContainer: {
    flex: 1,
    backgroundColor: COLORS.surface,
  },
  messagesList: {
    flex: 1,
    paddingHorizontal: 16,
  },
  emptyMessagesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: 60,
  },
  emptyMessagesTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: 16,
    marginBottom: 8,
  },
  emptyMessagesSubtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
    textAlign: 'center',
  },
  messageInputContainer: {
    backgroundColor: COLORS.surface,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginRight: 12,
    maxHeight: 100,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  sendButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledSendButton: {
    backgroundColor: COLORS.textSecondary,
  },
};

export default ConsultationRoomScreenProfessional;
