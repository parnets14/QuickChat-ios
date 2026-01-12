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
import NetworkStatus from '../../components/common/NetworkStatus';

// Redux
import {
  setCurrentConsultation,
  clearCurrentConsultation,
  addMessage,
} from '../../store/slices/consultationSlice';

// Constants
import { COLORS } from '../../config/constants';
import { styles } from './ConsultationRoomScreen.styles';

const ConsultationRoomScreenOptimized = () => {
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
  const { currentConsultation } = useSelector(state => state.consultation);

  // Local state - simplified
  const [activeConsultationId, setActiveConsultationId] =
    useState(routeConsultationId);
  const [messages, setMessages] = useState([]);
  const [messageText, setMessageText] = useState('');
  const [callMode, setCallMode] = useState(mode);

  // WebRTC state - minimal
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [connectionState, setConnectionState] = useState('new');
  const [isConnecting, setIsConnecting] = useState(false);

  // Call controls - simplified
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [showCallControls, setShowCallControls] = useState(true);
  const [timeElapsed, setTimeElapsed] = useState(0);

  // Refs
  const flatListRef = useRef(null);
  const callTimerRef = useRef(null);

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

      if (callMode !== 'chat') {
        await initializeWebRTC();
      }
    } catch (error) {
      console.error('Failed to initialize consultation:', error);
      Alert.alert('Error', 'Failed to initialize consultation');
    }
  };

  // Setup socket listeners - minimal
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

  // Handle call accepted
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

  // Setup WebRTC callbacks - simplified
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

  // Initialize WebRTC - simplified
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

  // Send message - simplified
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
      webrtcService.cleanup();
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

    // CRITICAL: Reset WebRTC service completely for next call
    console.log('🔄 Resetting WebRTC service for next call...');
    webrtcService.reset();

    // Don't disconnect socket - keep it connected for subsequent calls
    // chatSocketService.disconnect();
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
            : 'Connecting...'}
        </Text>
      </View>
    </View>
  );

  const renderVideoViews = () => {
    if (callMode !== 'video' || !RTCView) return null;

    return (
      <View style={styles.videoContainer}>
        {/* Remote video */}
        <TouchableOpacity
          style={styles.remoteVideoContainer}
          activeOpacity={1}
          onPress={() => setShowCallControls(!showCallControls)}
        >
          {remoteStream ? (
            <RTCView
              style={styles.remoteVideo}
              streamURL={remoteStream.toURL()}
              objectFit="cover"
            />
          ) : (
            <View style={styles.noRemoteVideoContainer}>
              <Text style={styles.waitingForVideoText}>
                Waiting for {providerName || 'Partner'}...
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Local video */}
        {localStream && (
          <View style={styles.localVideoContainer}>
            <RTCView
              style={styles.localVideo}
              streamURL={localStream.toURL()}
              objectFit="cover"
              mirror={true}
            />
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
        {isConnecting ? (
          <View style={styles.connectionStatusContainer}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.connectionStatusText}>Connecting...</Text>
          </View>
        ) : (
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
        )}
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
      <NetworkStatus />

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Video views */}
        {callMode === 'video' && renderVideoViews()}

        {/* Audio call interface */}
        {callMode === 'audio' && (
          <View style={styles.audioCallContainer}>
            <VectorIcon name="call" size={48} color={COLORS.primary} />
            <Text style={styles.audioCallTitle}>Audio Call</Text>
            <Text style={styles.audioCallSubtitle}>
              {connectionState === 'connected' ? 'Connected' : 'Connecting...'}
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

export default ConsultationRoomScreenOptimized;
