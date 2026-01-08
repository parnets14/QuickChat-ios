import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  StatusBar,
  FlatList,
  TextInput,
  TouchableOpacity,
  Alert,
  Modal,
  ActivityIndicator,
  Dimensions,
  KeyboardAvoidingView,
  Platform,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import VectorIcon from '../../components/common/VectorIcon';
// IncomingCallModal removed - handled by global IncomingCallProvider

// Conditional WebRTC import with fallback
let RTCView = null;
try {
  const webrtc = require('react-native-webrtc');
  RTCView = webrtc.RTCView;
} catch (error) {
  console.warn('WebRTC not available, video calls will be disabled');
}

import {
  COLORS,
  SPACING,
  FONT_SIZES,
  BORDER_RADIUS,
  API_CONFIG,
  STORAGE_KEYS,
} from '../../config/constants';
import {
  setCurrentConsultation,
  addMessage,
  setBillingInfo,
  updateBillingInfo,
  setCallState,
  clearCurrentConsultation,
} from '../../store/slices/consultationSlice';
import {
  getConsultation,
  getConsultations,
  startConsultation,
  endConsultation,
} from '../../store/actions/consultationActions';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import MessageBubble from '../../components/chat/MessageBubble';
import NetworkStatus from '../../components/common/NetworkStatus';
import billingService from '../../services/billingService';
import webrtcService from '../../services/webrtcService';
import chatSocketService from '../../services/chatSocket';
import networkService from '../../services/networkService';
import { selectUser } from '../../store/slices/authSlice';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const ConsultationRoomScreen = ({ route, navigation }) => {
  const {
    consultationId,
    providerId,
    providerName,
    clientName, // Add clientName from route params
    mode = 'chat',
    consultationType = 'chat',
    isDirectChat = false,
    rates = {},
    requiresPayment = false,
    isProvider = false, // Add isProvider from route params
    isIncomingCall = false, // Add isIncomingCall from route params
    callAccepted = false, // Add callAccepted from route params
  } = route.params || {};

  const dispatch = useDispatch();

  // Redux state
  const user = useSelector(selectUser);
  const { currentConsultation, messages, billingInfo, callState, loading } =
    useSelector(state => state.consultation);

  // Local state matching web app
  const [messageText, setMessageText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const [partnerTyping, setPartnerTyping] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [currentCost, setCurrentCost] = useState(0);
  const [callMode, setCallMode] = useState(mode);
  const [callStartTime, setCallStartTime] = useState(null);
  const [clientAccepted, setClientAccepted] = useState(false);
  const [providerAccepted, setProviderAccepted] = useState(false);

  // Track call acceptance state changes for debugging
  useEffect(() => {
    console.log('📊 Call acceptance state changed:', {
      clientAccepted,
      providerAccepted,
      bothAccepted: clientAccepted && providerAccepted,
      callStartTime: callStartTime
        ? new Date(callStartTime).toLocaleTimeString()
        : 'Not set',
      connectionState,
      timeElapsed,
    });
  }, [
    clientAccepted,
    providerAccepted,
    callStartTime,
    connectionState,
    timeElapsed,
  ]);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [connectionState, setConnectionState] = useState('new');
  const [iceConnectionState, setIceConnectionState] = useState('new');
  const [isConnecting, setIsConnecting] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [showCallControls, setShowCallControls] = useState(false);
  const [notifications, setNotifications] = useState([]);
  // showIncomingCall removed - handled by global IncomingCallProvider
  // const [incomingCallData, setIncomingCallData] = useState(null);

  // Wallet and billing states like web app
  const [walletBalance, setWalletBalance] = useState(0);
  const [maxCallTime, setMaxCallTime] = useState(0);
  const [canAffordCall, setCanAffordCall] = useState(true);
  const [billingActive, setBillingActive] = useState(false);
  const [billingStartTime, setBillingStartTime] = useState(null);
  const [totalBilled, setTotalBilled] = useState(0);
  const [minutesBilled, setMinutesBilled] = useState(0);
  const [perMinuteRate, setPerMinuteRate] = useState(0);
  const [showInsufficientFundsModal, setShowInsufficientFundsModal] =
    useState(false);
  const [billingConsultationId, setBillingConsultationId] = useState(null);

  const [activeConsultationId, setActiveConsultationId] =
    useState(consultationId);
  const [showEndModal, setShowEndModal] = useState(false);
  const [showMinimizedChat, setShowMinimizedChat] = useState(false);

  // Refs
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const billingIntervalRef = useRef(null);
  const callTimerRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  // Initialize WebRTC when consultation ID becomes available
  useEffect(() => {
    const initWebRTCWhenReady = async () => {
      if (
        activeConsultationId &&
        (callMode === 'video' || callMode === 'audio') &&
        !webrtcService.peerConnection // Prevent duplicate initialization
      ) {
        console.log(
          '🎥 Consultation ID now available, initializing WebRTC:',
          activeConsultationId,
        );

        // Update WebRTC service with new consultation ID
        webrtcService.updateConsultationId(activeConsultationId);

        // Initialize WebRTC
        await initializeWebRTC(activeConsultationId);
      }
    };

    initWebRTCWhenReady();
  }, [activeConsultationId, callMode]);

  // Initialize consultation and setup like web app
  useEffect(() => {
    initializeConsultation();
    setupWebRTCCallbacks();
    setupBillingCallbacks(); // Add billing callbacks
    setupBackHandler();
    setupNetworkListener();

    return () => {
      cleanup();
    };
  }, []);

  // Load existing chat history like web app
  const loadExistingChatHistory = async () => {
    try {
      console.log(
        '🔍 Loading existing chat history with provider:',
        providerId,
      );

      // Get all consultations for the user
      const result = await dispatch(getConsultations({ page: 1, limit: 50 }));

      if (result.payload && result.payload.consultations) {
        const consultations = result.payload.consultations;

        // Find existing consultations with this provider that have messages
        const providerConsultations = consultations.filter(c => {
          const isWithProvider =
            c.provider?._id === providerId || c.provider?.id === providerId;
          const hasMessages = c.messages && c.messages.length > 0;
          return isWithProvider && hasMessages;
        });

        if (providerConsultations.length > 0) {
          // Use the most recent consultation
          const recentConsultation = providerConsultations[0];
          console.log(
            '✅ Found existing consultation with messages:',
            recentConsultation._id,
          );

          // Set the active consultation ID
          setActiveConsultationId(recentConsultation._id);

          // Load the consultation data which includes messages
          await dispatch(getConsultation(recentConsultation._id));

          return recentConsultation._id;
        }
      }

      console.log('ℹ️ No existing chat history found with this provider');
      return null;
    } catch (error) {
      console.error('❌ Error loading chat history:', error);
      return null;
    }
  };

  // Setup billing timer like web app
  useEffect(() => {
    if (
      billingInfo?.billingActive &&
      currentConsultation?.status === 'active'
    ) {
      startBillingTimer();
    }

    return () => {
      if (billingIntervalRef.current) {
        clearInterval(billingIntervalRef.current);
      }
    };
  }, [billingInfo, currentConsultation?.status]);

  // Handle back button
  const setupBackHandler = useCallback(() => {
    const backAction = () => {
      if (callState === 'connecting' || callState === 'connected') {
        Alert.alert('End Call', 'Are you sure you want to end this call?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'End Call', onPress: handleEndConsultation },
        ]);
        return true;
      }
      return false;
    };

    const backHandler = BackHandler.addEventListener(
      'hardwareBackPress',
      backAction,
    );
    return () => backHandler.remove();
  }, [callState]);

  // Setup network change listener
  const setupNetworkListener = useCallback(() => {
    const unsubscribe = networkService.addListener((event, data) => {
      console.log('📱 ConsultationRoom received network event:', event, data);

      switch (event) {
        case 'disconnected':
          showNotification(
            'Network connection lost. Trying to reconnect...',
            'warning',
          );
          break;

        case 'connected':
        case 'reconnect':
          showNotification('Network connection restored!', 'success');
          // Force reconnection of services
          handleNetworkReconnection();
          break;

        case 'network_type_changed':
          showNotification(
            `Network switched to ${networkService.getNetworkTypeName(
              data.newType,
            )}`,
            'info',
          );
          break;
      }
    });

    return unsubscribe;
  }, []);

  // Handle network reconnection
  const handleNetworkReconnection = async () => {
    try {
      console.log('📱 Handling network reconnection in consultation room...');

      // Reconnect socket if needed
      if (!chatSocketService.isSocketConnected()) {
        console.log('📱 Reconnecting chat socket...');
        await chatSocketService.connect();
        setupSocketListeners();
      }

      // Check WebRTC connection if in call
      if (callMode !== 'chat' && webrtcService.isWebRTCAvailable()) {
        const stats = webrtcService.getConnectionStats();
        if (stats.connectionState !== 'connected' && activeConsultationId) {
          console.log('📱 WebRTC connection lost, attempting to reconnect...');
          showNotification('Reconnecting call...', 'info');
        }
      }
    } catch (error) {
      console.error('📱 Error handling network reconnection:', error);
      showNotification('Failed to reconnect. Please refresh the app.', 'error');
    }
  };

  // Initialize consultation like web app
  const initializeConsultation = async () => {
    try {
      console.log('🚀 Initializing consultation...', {
        consultationId: activeConsultationId,
        providerId,
        mode,
        isDirectChat,
        requiresPayment,
      });

      let consultationIdToUse = activeConsultationId;

      // For direct chat, first try to load existing chat history
      if (isDirectChat && !activeConsultationId) {
        console.log(
          '🔍 Direct chat mode - checking for existing chat history...',
        );
        const existingConsultationId = await loadExistingChatHistory();

        if (existingConsultationId) {
          consultationIdToUse = existingConsultationId;
          console.log(
            '✅ Using existing consultation:',
            existingConsultationId,
          );
        } else {
          // No existing chat found, will create new one when first message is sent
          console.log(
            'ℹ️ No existing chat found - will create new consultation when first message is sent',
          );
        }
      }

      // For video/audio calls, check wallet first if payment required
      if ((mode === 'video' || mode === 'audio') && requiresPayment) {
        console.log('💰 Checking wallet balance for paid call...');
        const canAfford = await checkWalletBalance();
        if (!canAfford) {
          console.log('❌ Insufficient funds for call');
          return;
        }
      }

      // Connect to socket FIRST and wait for connection
      await chatSocketService.connect();

      // Wait for socket to be fully connected before proceeding
      const waitForSocketConnection = () => {
        return new Promise((resolve, reject) => {
          const checkConnection = () => {
            if (chatSocketService.isSocketConnected()) {
              console.log('✅ Socket connection confirmed');
              resolve();
            } else {
              console.log('⏳ Waiting for socket connection...');
              setTimeout(checkConnection, 100);
            }
          };

          // Start checking immediately
          checkConnection();

          // Timeout after 10 seconds
          setTimeout(() => {
            if (!chatSocketService.isSocketConnected()) {
              reject(new Error('Socket connection timeout'));
            }
          }, 10000);
        });
      };

      try {
        await waitForSocketConnection();
        setupSocketListeners();
      } catch (error) {
        console.error('❌ Socket connection failed:', error);
        Alert.alert(
          'Connection Error',
          'Failed to connect to server. Please check your internet connection and try again.',
        );
        navigation.goBack();
        return;
      }

      // For video/audio calls, create consultation and send call notification
      // BUT DON'T initialize WebRTC yet - wait for provider to accept
      if ((mode === 'video' || mode === 'audio') && !consultationIdToUse) {
        console.log('📞 Creating consultation for video/audio call...');
        try {
          const newConsultationId = await createConsultation();
          consultationIdToUse = newConsultationId;
          setActiveConsultationId(newConsultationId);
          console.log('✅ Created consultation for call:', newConsultationId);

          // Send call notification to provider immediately
          try {
            await sendCallNotificationToProvider(newConsultationId);
            console.log(
              '📞 Call notification sent, waiting for provider response...',
            );

            // Show waiting state - don't initialize WebRTC yet
            showNotification(
              `Calling ${
                providerName || clientName || 'Partner'
              }... Waiting for response`,
              'info',
            );
          } catch (error) {
            console.error('❌ Failed to send call notification:', error);
            showNotification('Failed to notify provider', 'error');
            navigation.goBack();
            return;
          }
        } catch (error) {
          console.error('❌ Failed to create consultation for call:', error);
          Alert.alert(
            'Error',
            'Failed to start consultation. Please try again.',
          );
          navigation.goBack();
          return;
        }
      }

      // Load consultation data if we have an ID
      if (consultationIdToUse) {
        await dispatch(getConsultation(consultationIdToUse));
      }

      // For chat mode only, we can initialize WebRTC if needed
      // For video/audio calls, WebRTC will be initialized after provider accepts
      if (mode === 'chat' && consultationIdToUse) {
        console.log('💬 Chat mode - no WebRTC initialization needed');
      }

      console.log('✅ Consultation initialized successfully');
    } catch (error) {
      console.error('❌ Consultation initialization error:', error);
      Alert.alert('Error', 'Failed to initialize consultation');
      navigation.goBack();
    }
  };

  // Send call notification to provider (like web app)
  const sendCallNotificationToProvider = async consultationId => {
    try {
      console.log('📞 Sending call notification to provider...');

      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        // Send call notification (like web app)
        socket.emit('consultation:call-request', {
          consultationId: consultationId,
          callType: mode,
          from: user?._id || user?.id,
          fromName: user?.fullName || user?.name || 'User',
          to: providerId,
          message: `Incoming ${mode} call from ${
            user?.fullName || user?.name || 'User'
          }`,
        });

        console.log('✅ Call notification sent to provider');
        showNotification(`${mode} call request sent to provider...`, 'info');
      } else {
        throw new Error('Socket not connected');
      }
    } catch (error) {
      console.error('❌ Error sending call notification:', error);
      throw error;
    }
  };

  // Create consultation for direct chat
  const createConsultation = async () => {
    try {
      const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
      let token = null;

      if (tokens) {
        const { accessToken } = JSON.parse(tokens);
        token = accessToken;
      }

      if (!token) {
        throw new Error('No authentication token found');
      }

      const response = await fetch(`${API_CONFIG.BASE_URL}/consultations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          providerId,
          type: 'chat',
          paymentCompleted: true,
          status: 'active',
        }),
      });

      const data = await response.json();

      if (data.success) {
        dispatch(setCurrentConsultation(data.data));
        return data.data._id;
      } else {
        throw new Error(data.message || 'Failed to create consultation');
      }
    } catch (error) {
      console.error('❌ Create consultation error:', error);
      throw error;
    }
  };

  // Setup socket listeners like web app
  const setupSocketListeners = () => {
    const socket = chatSocketService.getSocket();
    if (!socket) return;

    // Join consultation room using web-compatible format
    if (activeConsultationId) {
      // Send both formats for compatibility
      socket.emit('join-consultation', {
        consultationId: activeConsultationId,
      });

      socket.emit('consultation:join', {
        consultationId: activeConsultationId,
        userId: user?._id || user?.id,
      });

      console.log(
        '🏠 Joined consultation room in both formats:',
        activeConsultationId,
      );
    }

    // Message events
    socket.on('consultation:message', handleIncomingMessage);
    socket.on('consultation:messageStatus', handleMessageStatus);

    // Consultation events
    socket.on('consultation:started', data => {
      dispatch(setCurrentConsultation(data.consultation));
      dispatch(setCallState('connected'));
      setShowCallControls(true);
    });

    socket.on('consultation:updated', data => {
      dispatch(setCurrentConsultation(data.consultation));
    });

    socket.on('consultation:ended', data => {
      dispatch(setCurrentConsultation(data.consultation));

      // Check if call was established and should show rating (match web app logic)
      const callDuration = callStartTime ? Date.now() - callStartTime : 0;
      const callWasEstablished =
        (clientAccepted || providerAccepted) && callDuration > 10000;

      console.log('📊 Call stats for rating decision (mobile):', {
        clientAccepted,
        providerAccepted,
        callDuration: Math.round(callDuration / 1000) + 's',
        callWasEstablished,
        shouldShowRating: callWasEstablished,
        callStartTime: callStartTime
          ? new Date(callStartTime).toLocaleTimeString()
          : 'Not set',
      });

      if (callWasEstablished) {
        // Show rating screen only for established calls (like web app)
        console.log(
          '✅ Showing rating screen - call was established and lasted >10s',
        );
        setTimeout(() => {
          navigation.navigate('RatingScreen', {
            consultationId: activeConsultationId,
            providerName: data.consultation?.provider?.name,
            providerPhoto: data.consultation?.provider?.photo,
          });
        }, 1000);
      } else {
        // For short calls, just go back without rating (like web app)
        console.log('📊 Call too short for rating, navigating back');
        setTimeout(() => {
          navigation.goBack();
        }, 1000);
      }
    });

    // Call request events (like web app)
    socket.on('consultation:call-accepted', data => {
      console.log('📞 Call accepted by provider:', data);

      // Track that provider accepted the call
      setProviderAccepted(true);

      // Set call start time when provider accepts
      if (!callStartTime) {
        setCallStartTime(Date.now());
        console.log(
          '⏰ Call start time set on provider acceptance:',
          new Date().toLocaleTimeString(),
        );
      }

      // Prevent multiple processing of the same acceptance
      if (webrtcService.peerConnection && connectionState !== 'new') {
        console.log(
          '⚠️ Call already being processed, ignoring duplicate acceptance',
        );
        return;
      }

      showNotification('Call accepted! Connecting...', 'success');

      // NOW initialize WebRTC since provider accepted the call
      setTimeout(async () => {
        try {
          console.log('🎥 Initializing WebRTC after provider acceptance...');
          console.log('🔍 Current activeConsultationId:', activeConsultationId);
          console.log('🔍 Data consultationId:', data.consultationId);

          // Use the consultation ID from the acceptance data if activeConsultationId is not available
          const consultationIdToUse =
            activeConsultationId || data.consultationId;

          if (!consultationIdToUse) {
            console.error(
              '❌ No consultation ID available for WebRTC initialization',
            );
            showNotification(
              'Failed to start call - no consultation ID',
              'error',
            );
            return;
          }

          // Update the consultation ID if needed
          if (!activeConsultationId && data.consultationId) {
            console.log('🔄 Updating activeConsultationId from event data');
            setActiveConsultationId(data.consultationId);
          }

          // Check if WebRTC is already initialized
          if (webrtcService.peerConnection) {
            console.log(
              '⚠️ WebRTC already initialized, starting call directly',
            );
            if (!(isProvider || user?.isServiceProvider)) {
              await handleStartCall();
            }
            return;
          }

          // Initialize WebRTC with the correct consultation ID
          await initializeWebRTC(consultationIdToUse);

          // If we're the caller (not provider), start the call
          if (!(isProvider || user?.isServiceProvider)) {
            console.log('📞 Starting WebRTC call as caller...');
            await handleStartCall();
          }
        } catch (error) {
          console.error(
            '❌ Error initializing WebRTC after acceptance:',
            error,
          );
          showNotification('Failed to start call', 'error');
        }
      }, 1000);
    });

    socket.on('consultation:call-rejected', data => {
      console.log('📞 Call rejected by provider:', data);
      showNotification('Call was declined by provider', 'error');

      // Navigate back or show options
      setTimeout(() => {
        navigation.goBack();
      }, 2000);
    });

    socket.on('consultation:call-timeout', data => {
      console.log('📞 Call timed out:', data);
      showNotification('Provider did not answer the call', 'warning');

      // Navigate back or show options
      setTimeout(() => {
        navigation.goBack();
      }, 2000);
    });

    // Incoming call notification - HANDLED BY IncomingCallProvider
    // Removed duplicate handling to prevent conflicts with global IncomingCallProvider
    // socket.on('consultation:incoming-call', data => {
    //   console.log('📞 Incoming call notification received:', data);
    //   const callerId = data.from;
    //   const currentUserId = user?._id || user?.id;
    //   if (callerId !== currentUserId) {
    //     setShowIncomingCall(true);
    //     setIncomingCallData(data);
    //     showNotification(
    //       `Incoming ${data.callType} call from ${data.fromName}`,
    //       'info',
    //     );
    //     // Auto-join logic would go here
    //   }
    // });

    // Web app compatibility - listen for user-joined events
    socket.on('user-joined', data => {
      console.log('👤 User joined consultation (web format):', data);
      // Notify that someone joined - this can trigger call initiation on web side
      showNotification('User joined the consultation', 'info');
    });

    // Billing events like web app
    socket.on('billing:update', data => {
      dispatch(updateBillingInfo(data));
    });

    socket.on('billing:terminated', data => {
      Alert.alert(
        'Consultation Ended',
        'Your consultation has been terminated due to insufficient balance.',
        [{ text: 'OK', onPress: () => navigation.goBack() }],
      );
    });

    // Typing events like web app
    socket.on('chat:typing', ({ isTyping: typing, userId: typingUserId }) => {
      if (typingUserId !== (user?._id || user?.id)) {
        setPartnerTyping(typing);

        if (typing) {
          setTimeout(() => {
            setPartnerTyping(false);
          }, 3000);
        }
      }
    });
  };

  // Check wallet balance and affordability like web app
  const checkWalletBalance = async () => {
    try {
      if (!providerId) {
        console.log('No provider ID available for wallet check');
        return;
      }

      console.log('💰 Checking wallet balance for consultation...');
      const response = await billingService.checkAffordability(
        providerId,
        callMode,
        30, // Default 30 minutes
      );

      if (response.success) {
        const {
          walletBalance,
          maxTalkTime,
          canAfford,
          estimatedCost,
          ratePerMinute,
        } = response.data;

        setWalletBalance(walletBalance);
        setMaxCallTime(maxTalkTime);
        setCanAffordCall(canAfford);
        setCurrentCost(estimatedCost);
        setPerMinuteRate(ratePerMinute);

        console.log('💰 Wallet check result:', {
          walletBalance,
          maxTalkTime,
          canAfford,
          estimatedCost,
          ratePerMinute,
        });

        // Show warning if insufficient funds
        if (!canAfford || maxTalkTime < 5) {
          // Less than 5 minutes
          setShowInsufficientFundsModal(true);
          showNotification(
            `Insufficient wallet balance. You need at least ₹${ratePerMinute} for 1 minute consultation.`,
            'error',
          );
          return false;
        }

        return true;
      }
    } catch (error) {
      console.error('Error checking wallet balance:', error);
      showNotification('Failed to check wallet balance', 'error');
      return false;
    }
  };

  // Setup billing callbacks like web app
  const setupBillingCallbacks = () => {
    billingService.onBillingUpdate = data => {
      console.log('💰 Billing update received:', data);
      setTotalBilled(data.totalCharged || data.totalBilled || 0);
      setMinutesBilled(data.minutesBilled || 0);
      if (data.userBalance !== undefined) {
        setWalletBalance(data.userBalance);
      }
    };

    billingService.onInsufficientFunds = balance => {
      console.log('💰 Insufficient funds detected:', balance);
      setWalletBalance(balance);
      setShowInsufficientFundsModal(true);
      showNotification('Low wallet balance! Call may end soon.', 'warning');
    };

    billingService.onBillingTerminated = data => {
      console.log('🛑 Billing terminated:', data);
      setBillingActive(false);
      showNotification(
        data.message || 'Call ended due to insufficient funds',
        'error',
      );
      handleEndConsultation();
    };
  };
  const setupWebRTCCallbacks = () => {
    webrtcService.onLocalStream = stream => {
      console.log('📹 Local stream received');
      setLocalStream(stream);
    };

    webrtcService.onRemoteStream = stream => {
      console.log('📹 Remote stream received');
      setRemoteStream(stream);
    };

    webrtcService.onConnectionStateChange = state => {
      console.log('🔗 Connection state:', state);
      setConnectionState(state);

      if (state === 'connecting') {
        setIsConnecting(true);
        showNotification('Connecting to call...', 'info');
      } else if (state === 'connected') {
        setIsConnecting(false);
        setShowCallControls(true);
        showNotification('Call connected!', 'success');

        // Track that both sides are now connected for rating purposes
        setClientAccepted(true);
        setProviderAccepted(true);
        console.log('✅ WebRTC connected - both sides accepted for rating');

        // Set call start time when connection is established (if not already set)
        if (!callStartTime) {
          setCallStartTime(Date.now());
          console.log(
            '⏰ Call start time set on WebRTC connection:',
            new Date().toLocaleTimeString(),
          );
        }

        // Start call timer when connection is established
        startCallTimer();
      } else if (state === 'disconnected') {
        setShowCallControls(false);
        setIsConnecting(false);
        showNotification('Call disconnected', 'warning');
      } else if (state === 'failed') {
        setShowCallControls(false);
        setIsConnecting(false);
        showNotification('Call failed to connect', 'error');
      }
    };

    webrtcService.onIceConnectionStateChange = state => {
      console.log('🧊 ICE connection state:', state);
      setIceConnectionState(state);
    };

    webrtcService.onCallTimer = elapsed => {
      setTimeElapsed(elapsed);
    };

    webrtcService.onNotification = (message, type = 'info') => {
      showNotification(message, type);
    };

    webrtcService.onError = error => {
      console.error('❌ WebRTC error:', error);
      setIsConnecting(false);
      showNotification('Call connection error', 'error');
    };

    // New callback for incoming calls like web app - DISABLED
    // We use our own IncomingCallProvider instead
    // webrtcService.onIncomingCall = data => {
    //   console.log('📞 Incoming call received:', data);
    //   setShowIncomingCall(true);
    //   setIncomingCallData(data);
    // };
  };

  // Initialize WebRTC like web app
  const initializeWebRTC = async (consultationIdOverride = null) => {
    try {
      // Check if WebRTC is available
      if (!webrtcService.isWebRTCAvailable()) {
        console.warn('⚠️ WebRTC not available, disabling video features');
        showNotification('Video calls not supported on this device', 'warning');
        setCallMode('chat'); // Fallback to chat mode
        return;
      }

      // Use provided consultation ID or fall back to activeConsultationId
      const consultationIdToUse =
        consultationIdOverride || activeConsultationId;

      // Make sure we have a consultation ID before initializing WebRTC
      if (!consultationIdToUse) {
        console.warn(
          '⚠️ No consultation ID available for WebRTC initialization',
        );
        showNotification('Waiting for consultation to be ready...', 'info');
        return;
      }

      // Prevent duplicate initialization
      if (webrtcService.peerConnection) {
        console.log('⚠️ WebRTC already initialized, skipping...');
        return;
      }

      console.log(
        '🎥 Initializing WebRTC with consultation ID:',
        consultationIdToUse,
      );
      setIsConnecting(true);

      const isProviderRole = isProvider || user?.isServiceProvider || false;
      await webrtcService.initialize(
        consultationIdToUse,
        callMode,
        isProviderRole,
      );

      console.log('✅ WebRTC initialized successfully');

      // Show call controls after successful initialization
      if (callMode !== 'chat') {
        setShowCallControls(true);
        console.log('✅ Call controls enabled');
      }

      setIsConnecting(false);
    } catch (error) {
      console.error('❌ WebRTC initialization error:', error);
      setIsConnecting(false);

      if (error.message.includes('WebRTC not available')) {
        setCallMode('chat'); // Fallback to chat mode
        showNotification('Video calls not supported, using chat mode', 'info');
      } else if (
        error.message.includes('Permission denied') ||
        error.name === 'SecurityError'
      ) {
        showNotification(
          'Camera/microphone permissions required. Please enable in app settings.',
          'error',
        );
      } else {
        showNotification('Failed to initialize call', 'error');
      }
    }
  };

  // Handle incoming messages like web app
  const handleIncomingMessage = messageData => {
    const senderId = messageData.sender?._id || messageData.sender;
    const currentUserId = user?._id || user?.id;

    if (senderId !== currentUserId) {
      const message = {
        _id: messageData._id || `${Date.now()}`,
        message: messageData.message,
        sender: {
          _id: senderId,
          name:
            senderId === providerId
              ? providerName || clientName || 'Provider'
              : 'User',
        },
        timestamp: messageData.timestamp,
        status: 'delivered',
      };

      // Check for duplicate messages
      const existingMessage = messages.find(msg => {
        const isSameMessage = msg.message === message.message;
        const timeDiff = Math.abs(
          new Date(msg.timestamp) - new Date(message.timestamp),
        );
        const isWithinWindow = timeDiff < 1000;

        return isSameMessage && isWithinWindow;
      });

      if (!existingMessage) {
        dispatch(addMessage(message));
        scrollToBottom();
      }
    }
  };

  // Handle message status updates
  const handleMessageStatus = statusData => {
    console.log('📨 Message status update:', statusData);
  };

  // Send message like web app
  const sendMessage = async () => {
    if (!messageText.trim()) return;

    const messageTextTrimmed = messageText.trim();

    // Check if we need to create a consultation first (like web app)
    let consultationIdToUse = activeConsultationId;

    if (!consultationIdToUse && isDirectChat) {
      try {
        console.log('📝 Creating new consultation for first message...');
        const newConsultationId = await createConsultation();
        consultationIdToUse = newConsultationId;
        setActiveConsultationId(newConsultationId);

        // Join the new consultation room
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:join', {
            consultationId: consultationIdToUse,
            userId: user?._id || user?.id,
          });
        }
      } catch (error) {
        console.error('❌ Failed to create consultation:', error);
        Alert.alert('Error', 'Failed to start conversation. Please try again.');
        return;
      }
    }

    // Add message to local state immediately (optimistic update)
    const tempId = `temp_${Date.now()}`;
    const tempMessage = {
      _id: tempId,
      message: messageTextTrimmed,
      sender: {
        _id: user?._id || user?.id,
        name: user?.fullName || user?.name || 'You',
      },
      timestamp: new Date().toISOString(),
      status: 'sending',
    };

    dispatch(addMessage(tempMessage));
    setMessageText('');
    stopTyping();
    scrollToBottom();

    try {
      // Send via socket (real-time)
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        const messagePayload = {
          consultationId: consultationIdToUse,
          message: messageTextTrimmed,
          type: 'text',
        };

        socket.emit('consultation:message', messagePayload);

        // Update status to sent
        // dispatch(updateMessageStatus({ messageId: tempId, status: 'sent' }));
      }

      // Save to database (background)
      // Note: Messages are automatically saved by the backend socket handler
      // when sent via socket, so no need for separate API call
    } catch (error) {
      console.error('❌ Send message error:', error);
      // Update message status to failed
      // dispatch(updateMessageStatus({ messageId: tempId, status: 'failed' }));
    }
  };

  // Typing handlers
  const startTyping = () => {
    if (!isTyping) {
      setIsTyping(true);
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('chat:typing', {
          chatId: activeConsultationId,
          isTyping: true,
          userId: user?.id || user?._id,
        });
      }
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    typingTimeoutRef.current = setTimeout(stopTyping, 3000);
  };

  const stopTyping = () => {
    if (isTyping) {
      setIsTyping(false);
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('chat:typing', {
          chatId: activeConsultationId,
          isTyping: false,
          userId: user?.id || user?._id,
        });
      }
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }
  };

  // Start call like web app
  const handleStartCall = async () => {
    try {
      console.log('📞 Starting call manually...');

      // Track that provider accepted/started the call
      if (isProvider || user?.isServiceProvider) {
        setProviderAccepted(true);
        console.log('✅ Provider starting call - setProviderAccepted(true)');
      } else {
        setClientAccepted(true);
        console.log('✅ Client starting call - setClientAccepted(true)');
      }

      // Set call start time when starting (if not already set)
      if (!callStartTime) {
        setCallStartTime(Date.now());
        console.log(
          '⏰ Call start time set on manual start:',
          new Date().toLocaleTimeString(),
        );
      }

      // Check wallet balance first for paid calls
      if (callMode !== 'chat' && perMinuteRate > 0) {
        console.log('💰 Checking wallet balance before starting call...');
        const canAfford = await checkWalletBalance();
        if (!canAfford) {
          console.log('❌ Cannot start call - insufficient funds');
          return;
        }
      }

      setIsConnecting(true);

      if (!webrtcService.peerConnection) {
        await initializeWebRTC(activeConsultationId);
      }

      // Check if we have an active consultation ID
      if (!activeConsultationId) {
        console.log('❌ No consultation ID available for call');
        showNotification(
          'Failed to start call - no consultation found',
          'error',
        );
        setIsConnecting(false);
        return;
      }

      // Notify the other party about incoming call first
      console.log('📞 Sending call notification to other party...');
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('consultation:incoming-call', {
          consultationId: activeConsultationId,
          callType: callMode,
          from: user?._id || user?.id,
          fromName: user?.fullName || user?.name || 'Provider',
        });

        showNotification('Calling... Waiting for response', 'info');

        // Wait a moment for the other party to join, then send offer
        setTimeout(async () => {
          try {
            // Start billing consultation if this is a paid call
            if (callMode !== 'chat' && perMinuteRate > 0 && providerId) {
              try {
                console.log('💰 Starting billing consultation...');
                const billingResponse =
                  await billingService.startBillingConsultation(
                    providerId,
                    callMode,
                  );

                if (billingResponse.success) {
                  setBillingConsultationId(billingResponse.data.consultationId);
                  setPerMinuteRate(billingResponse.data.ratePerMinute);
                  setBillingActive(true);

                  // Setup billing socket listeners
                  const socket = chatSocketService.getSocket();
                  if (socket) {
                    billingService.setupSocketListeners(socket);
                  }

                  showNotification(
                    'Billing consultation started! Waiting for provider...',
                    'success',
                  );
                }
              } catch (error) {
                console.error('❌ Error starting billing consultation:', error);
                if (error.affordabilityData) {
                  setWalletBalance(error.affordabilityData.userWallet || 0);
                  setShowInsufficientFundsModal(true);
                }
                showNotification('Failed to start paid consultation', 'error');
                setIsConnecting(false);
                return;
              }
            }

            // Use WebRTC service's startCall method
            await webrtcService.startCall();
          } catch (error) {
            console.error('❌ Error in delayed call start:', error);
            setIsConnecting(false);
            showNotification('Failed to start call', 'error');
          }
        }, 2000); // Give 2 seconds for the other party to join
      } else {
        throw new Error('Socket not connected');
      }
    } catch (error) {
      console.error('❌ Error starting call:', error);
      setIsConnecting(false);
      showNotification('Failed to start call', 'error');
    }
  };

  // Accept/Decline call functions removed - handled by global IncomingCallProvider
  // These functions are now handled by IncomingCallProvider which shows the global modal

  // End consultation like web app
  const handleEndConsultation = async () => {
    try {
      if (activeConsultationId) {
        await dispatch(endConsultation(activeConsultationId));
      }

      cleanup();
      navigation.goBack();
    } catch (error) {
      console.error('❌ Error ending consultation:', error);
      Alert.alert('Error', 'Failed to end consultation');
    }
  };

  // Upgrade to video like web app
  const handleUpgradeToVideo = async () => {
    try {
      console.log('📹 Upgrading to video call...');
      const success = await webrtcService.upgradeToVideo();
      if (success) {
        setCallMode('video');
        showNotification('Upgraded to video call', 'success');
      }
    } catch (error) {
      console.error('❌ Error upgrading to video:', error);
      showNotification('Failed to upgrade to video', 'error');
    }
  };

  // Toggle controls like web app
  const toggleMute = () => {
    const newMuted = !webrtcService.toggleMute();
    setIsMuted(newMuted);
    showNotification(newMuted ? 'Microphone off' : 'Microphone on', 'info');
  };

  const toggleVideo = () => {
    const newVideoOn = webrtcService.toggleVideo();
    setIsVideoOff(!newVideoOn);
    showNotification(newVideoOn ? 'Camera on' : 'Camera off', 'info');
  };

  // Call timer like web app (separate from billing timer)
  const startCallTimer = () => {
    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }

    console.log('⏰ Starting call timer...');
    const startTime = Date.now();

    callTimerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setTimeElapsed(elapsed);

      // Log every 10 seconds to avoid spam
      if (elapsed % 10 === 0) {
        console.log('⏰ Call timer:', elapsed + 's');
      }
    }, 1000);
  };

  // Billing timer like web app
  const startBillingTimer = () => {
    if (billingIntervalRef.current) {
      clearInterval(billingIntervalRef.current);
    }

    billingIntervalRef.current = setInterval(() => {
      const elapsed = Math.floor(
        (Date.now() - new Date(currentConsultation?.startTime).getTime()) /
          1000,
      );
      setTimeElapsed(elapsed);

      const minutes = Math.ceil(elapsed / 60);
      const cost = minutes * billingInfo?.ratePerMinute;
      setCurrentCost(cost);

      // Check balance warning
      if (billingInfo?.balance && cost > billingInfo.balance * 0.9) {
        Alert.alert('Low Balance', 'Your wallet balance is running low.', [
          { text: 'OK' },
        ]);
      }
    }, 1000);
  };

  // Notification counter to ensure unique IDs
  const notificationCounterRef = useRef(0);

  // Show notification like web app
  const showNotification = (message, type = 'info') => {
    const notification = {
      id: `${Date.now()}-${++notificationCounterRef.current}`, // Ensure unique ID
      message,
      type,
      timestamp: Date.now(),
    };

    setNotifications(prev => [...prev, notification]);

    // Auto remove after 3 seconds
    setTimeout(() => {
      setNotifications(prev => prev.filter(n => n.id !== notification.id));
    }, 3000);
  };

  // Scroll to bottom
  const scrollToBottom = () => {
    setTimeout(() => {
      flatListRef.current?.scrollToEnd({ animated: true });
    }, 100);
  };

  // Format time like web app
  const formatTime = seconds => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs
      .toString()
      .padStart(2, '0')}`;
  };

  // Cleanup
  const cleanup = () => {
    console.log('🧹 Cleaning up consultation...');

    if (billingIntervalRef.current) {
      clearInterval(billingIntervalRef.current);
    }

    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // Cleanup billing service
    billingService.cleanup();

    webrtcService.cleanup();

    const socket = chatSocketService.getSocket();
    if (socket && activeConsultationId) {
      socket.emit('consultation:leave', activeConsultationId);
    }

    chatSocketService.disconnect();
  };

  // Render message like web app
  const renderMessage = ({ item, index }) => {
    const senderId = item.sender?._id || item.sender;
    const currentUserId = user?._id || user?.id;

    const isUser = senderId === currentUserId;
    const showTime =
      index === 0 ||
      (messages[index - 1] &&
        new Date(item.timestamp).getTime() -
          new Date(messages[index - 1].timestamp).getTime() >
          300000);

    return (
      <MessageBubble
        message={{
          ...item,
          text: item.message || item.text,
        }}
        isUser={isUser}
        showTime={showTime}
      />
    );
  };

  // Render header
  const renderHeader = () => {
    const partnerName = providerName || clientName || 'Consultation';

    return (
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => {
            if (callState === 'connecting' || callState === 'connected') {
              Alert.alert(
                'End Call',
                'Are you sure you want to end this call?',
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'End Call', onPress: handleEndConsultation },
                ],
              );
            } else {
              navigation.goBack();
            }
          }}
        >
          <VectorIcon name="arrow-left" size={24} color={COLORS.surface} />
        </TouchableOpacity>

        <View style={styles.partnerInfo}>
          <View style={styles.partnerDetails}>
            <Text style={styles.partnerName}>{partnerName}</Text>
            <Text style={styles.consultationStatus}>
              {connectionState === 'connected'
                ? `Connected • ${formatTime(timeElapsed)}`
                : currentConsultation?.status || 'Connecting...'}
            </Text>
          </View>
        </View>

        {/* Billing and wallet info like web app */}
        <View style={styles.billingInfo}>
          {(billingActive || timeElapsed > 0) && (
            <View style={styles.timeContainer}>
              <VectorIcon name="time" size={16} color={COLORS.surface} />
              <Text style={styles.timeText}>{formatTime(timeElapsed)}</Text>
            </View>
          )}

          {/* Show wallet balance for paid calls */}
          {perMinuteRate > 0 && (
            <View style={styles.walletContainer}>
              <VectorIcon name="wallet" size={16} color={COLORS.surface} />
              <Text style={styles.walletText}>₹{walletBalance}</Text>
            </View>
          )}

          {totalBilled > 0 && (
            <Text style={styles.costText}>₹{totalBilled}</Text>
          )}
        </View>
      </View>
    );
  };

  // Render video views with mobile-responsive design like web app
  const renderVideoViews = () => {
    if (callMode !== 'video' || !RTCView) {
      return null;
    }

    return (
      <View style={styles.videoContainer}>
        {/* Remote video (full screen background) */}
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
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarText}>
                  {(providerName || clientName || 'P').charAt(0).toUpperCase()}
                </Text>
              </View>
              <Text style={styles.waitingForVideoText}>
                Waiting for {providerName || clientName || 'Partner'} to join...
              </Text>
            </View>
          )}
        </TouchableOpacity>

        {/* Local video (draggable picture-in-picture) */}
        {localStream && (
          <View style={styles.localVideoContainer}>
            <RTCView
              style={styles.localVideo}
              streamURL={localStream.toURL()}
              objectFit="cover"
              mirror={true}
            />

            {/* Local video controls overlay */}
            <View style={styles.localVideoOverlay}>
              {/* Camera flip button */}
              <TouchableOpacity
                style={styles.flipCameraButton}
                onPress={handleFlipCamera}
              >
                <VectorIcon name="refresh" size={16} color={COLORS.surface} />
              </TouchableOpacity>

              {/* Microphone status indicator */}
              {isMuted && (
                <View style={styles.micStatusIndicator}>
                  <VectorIcon name="mic-off" size={12} color={COLORS.surface} />
                </View>
              )}
            </View>

            {/* Self label */}
            <View style={styles.selfLabel}>
              <Text style={styles.selfLabelText}>You</Text>
            </View>

            {/* Video off state */}
            {isVideoOff && (
              <View style={styles.localVideoOffState}>
                <VectorIcon
                  name="videocam-off"
                  size={20}
                  color={COLORS.surface}
                />
                <Text style={styles.videoOffText}>Camera Off</Text>
              </View>
            )}
          </View>
        )}

        {/* Connection status overlay */}
        {isConnecting && (
          <View style={styles.connectionOverlay}>
            <ActivityIndicator size="large" color={COLORS.surface} />
            <Text style={styles.connectionText}>Connecting...</Text>
          </View>
        )}

        {/* Top status bar - mobile optimized */}
        <View style={styles.topStatusBar}>
          {/* Connection status */}
          <View style={styles.connectionStatusBadge}>
            <View
              style={[
                styles.connectionDot,
                connectionState === 'connected'
                  ? styles.connectedDot
                  : connectionState === 'connecting'
                  ? styles.connectingDot
                  : styles.disconnectedDot,
              ]}
            />
            <Text style={styles.connectionStatusText}>
              {connectionState === 'connected'
                ? 'Connected'
                : connectionState === 'connecting'
                ? 'Connecting...'
                : 'Disconnected'}
            </Text>
          </View>

          {/* Call timer */}
          {connectionState === 'connected' && (
            <View style={styles.callTimerBadge}>
              <VectorIcon name="time" size={12} color={COLORS.surface} />
              <Text style={styles.callTimerText}>
                {Math.floor(timeElapsed / 60)
                  .toString()
                  .padStart(2, '0')}
                :{(timeElapsed % 60).toString().padStart(2, '0')}
              </Text>
            </View>
          )}
        </View>

        {/* Participant name overlay */}
        {remoteStream && (
          <View style={styles.participantNameOverlay}>
            <Text style={styles.participantNameText}>
              {providerName || clientName || 'Partner'}
            </Text>
          </View>
        )}

        {/* Chat toggle button for video calls */}
        {messages.length > 0 && (
          <TouchableOpacity
            style={styles.videoChatToggleButton}
            onPress={() => setShowMinimizedChat(!showMinimizedChat)}
          >
            <VectorIcon name="chatbubble" size={20} color={COLORS.surface} />
            <View style={styles.chatBadge}>
              <Text style={styles.chatBadgeText}>{messages.length}</Text>
            </View>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // Handle camera flip functionality
  const handleFlipCamera = async () => {
    try {
      if (webrtcService.isWebRTCAvailable()) {
        await webrtcService.switchCamera();
        showNotification('Camera switched', 'success');
      }
    } catch (error) {
      console.error('❌ Error flipping camera:', error);
      showNotification('Failed to switch camera', 'error');
    }
  };

  // Render call controls like web app
  const renderCallControls = () => {
    if (callMode === 'chat') return null;

    const webrtcAvailable = webrtcService.isWebRTCAvailable();
    // Use route parameter instead of user role for provider detection
    const isProviderRole = isProvider || user?.isServiceProvider || false;

    console.log('🎮 Render call controls debug:', {
      isProviderRole,
      isProvider,
      userIsServiceProvider: user?.isServiceProvider,
      connectionState,
      isConnecting,
      activeConsultationId,
      callAccepted,
      isIncomingCall,
      canStartCall:
        isProviderRole &&
        connectionState === 'new' &&
        !isConnecting &&
        activeConsultationId,
    });

    // Show call controls if WebRTC is available and we're in video/audio mode
    if (!webrtcAvailable) {
      return (
        <View style={styles.webrtcUnavailableContainer}>
          <Text style={styles.webrtcUnavailableText}>
            Video calls not supported on this device. Chat is available.
          </Text>
        </View>
      );
    }

    // Determine what controls to show
    const isWaitingForProvider =
      (mode === 'video' || mode === 'audio') &&
      !isProviderRole && // Only clients wait for provider
      connectionState === 'new' &&
      !isConnecting &&
      activeConsultationId;
    // Removed showIncomingCall check - handled globally

    // Provider can start call when:
    // 1. They are the provider
    // 2. Connection state is new (no call started yet)
    // 3. They have accepted the call (handled by global IncomingCallProvider)
    // 4. WebRTC is initialized but no local description exists
    const canStartCall =
      isProviderRole &&
      connectionState === 'new' &&
      !isConnecting &&
      activeConsultationId;
    // Removed showIncomingCall check - handled globally

    const canAcceptCall = false; // Handled by global IncomingCallProvider
    const isCallConnecting = connectionState === 'connecting' || isConnecting;
    const isCallActive = connectionState === 'connected';

    return (
      <View style={styles.callControlsWrapper}>
        {/* Waiting for provider to accept call */}
        {isWaitingForProvider && (
          <View style={styles.waitingContainer}>
            <ActivityIndicator size="large" color={COLORS.primary} />
            <Text style={styles.waitingText}>
              Calling {providerName || clientName || 'Partner'}...
            </Text>
            <Text style={styles.waitingSubtext}>
              Waiting for provider to accept
            </Text>
            <TouchableOpacity
              style={styles.cancelCallButton}
              onPress={() => navigation.goBack()}
            >
              <VectorIcon name="call-end" size={24} color={COLORS.surface} />
              <Text style={styles.cancelCallText}>Cancel Call</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* Manual Start Call Button (Provider only) */}
        {canStartCall && (
          <TouchableOpacity
            style={styles.startCallButton}
            onPress={handleStartCall}
            disabled={isConnecting}
          >
            {isConnecting ? (
              <ActivityIndicator size="small" color={COLORS.surface} />
            ) : (
              <>
                <VectorIcon name="call" size={24} color={COLORS.surface} />
                <Text style={styles.controlButtonText}>Start Call</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Accept Call Button - REMOVED, handled by global IncomingCallProvider */}
        {/* canAcceptCall is now always false since IncomingCallProvider handles this */}

        {/* Connection status when initializing */}
        {isCallConnecting && !canStartCall && !canAcceptCall && (
          <View style={styles.connectionStatusContainer}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.connectionStatusText}>
              {connectionState === 'connecting'
                ? 'Waiting for answer...'
                : 'Initializing call...'}
            </Text>
          </View>
        )}

        {/* Active call controls - mobile responsive design */}
        {(isCallActive || isCallConnecting) && (
          <View style={styles.activeCallControls}>
            {/* Audio toggle - mobile optimized */}
            <TouchableOpacity
              style={[
                styles.mobileControlButton,
                isMuted && styles.mobileControlButtonActive,
              ]}
              onPress={toggleMute}
            >
              <VectorIcon
                name={isMuted ? 'mic-off' : 'mic'}
                size={20}
                color={COLORS.surface}
              />
            </TouchableOpacity>

            {/* Video toggle (video calls only) - mobile optimized */}
            {callMode === 'video' && (
              <TouchableOpacity
                style={[
                  styles.mobileControlButton,
                  isVideoOff && styles.mobileControlButtonActive,
                ]}
                onPress={toggleVideo}
              >
                <VectorIcon
                  name={isVideoOff ? 'videocam-off' : 'videocam'}
                  size={20}
                  color={COLORS.surface}
                />
              </TouchableOpacity>
            )}

            {/* Camera flip (video calls only) - mobile specific */}
            {callMode === 'video' && !isVideoOff && (
              <TouchableOpacity
                style={styles.mobileControlButtonSecondary}
                onPress={handleFlipCamera}
              >
                <VectorIcon name="refresh" size={18} color={COLORS.surface} />
              </TouchableOpacity>
            )}

            {/* Upgrade to video (audio calls only) - hidden on mobile for clean interface */}
            {callMode === 'audio' && false && (
              <TouchableOpacity
                style={styles.mobileControlButtonUpgrade}
                onPress={handleUpgradeToVideo}
              >
                <VectorIcon name="videocam" size={20} color={COLORS.surface} />
              </TouchableOpacity>
            )}

            {/* End call button - mobile optimized */}
            <TouchableOpacity
              style={[styles.mobileControlButton, styles.mobileEndCallButton]}
              onPress={handleEndConsultation}
            >
              <VectorIcon name="call-end" size={20} color={COLORS.surface} />
            </TouchableOpacity>
          </View>
        )}

        {/* No consultation ID warning */}
        {!activeConsultationId &&
          (isProvider || user?.isServiceProvider) &&
          showCallControls && (
            <View style={styles.warningContainer}>
              <Text style={styles.warningText}>
                Creating consultation for call...
              </Text>
            </View>
          )}
      </View>
    );
  };

  // Render message input
  const renderMessageInput = () => {
    const canSendMessage =
      currentConsultation?.status === 'active' ||
      currentConsultation?.status === 'ongoing' ||
      !currentConsultation;

    // Don't show input during video calls unless chat is toggled open
    if (callMode === 'video' && !showMinimizedChat) {
      return null;
    }

    return (
      <View style={styles.messageInputContainer}>
        {partnerTyping && (
          <View style={styles.typingIndicator}>
            <Text style={styles.typingText}>Partner is typing...</Text>
          </View>
        )}

        <View style={styles.inputRow}>
          <TextInput
            style={[
              styles.messageInput,
              !canSendMessage && styles.disabledInput,
            ]}
            value={messageText}
            onChangeText={text => {
              setMessageText(text);
              if (text.length > 0) {
                startTyping();
              } else {
                stopTyping();
              }
            }}
            placeholder="Type a message..."
            multiline
            maxLength={500}
            editable={canSendMessage}
            onSubmitEditing={sendMessage}
            returnKeyType="send"
          />

          <TouchableOpacity
            style={[
              styles.sendButton,
              (!messageText.trim() || !canSendMessage) &&
                styles.disabledSendButton,
            ]}
            onPress={sendMessage}
            disabled={!messageText.trim() || !canSendMessage}
          >
            <VectorIcon name="send" size={24} color={COLORS.surface} />
          </TouchableOpacity>
        </View>

        {/* Close chat button for video calls */}
        {callMode === 'video' && showMinimizedChat && (
          <TouchableOpacity
            style={styles.closeChatButton}
            onPress={() => setShowMinimizedChat(false)}
          >
            <VectorIcon name="close" size={20} color={COLORS.textSecondary} />
            <Text style={styles.closeChatText}>Close Chat</Text>
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // Render notifications like web app
  const renderNotifications = () => {
    return (
      <View style={styles.notificationsContainer}>
        {notifications.map(notification => (
          <View
            key={notification.id}
            style={[
              styles.notification,
              styles[
                `notification${
                  notification.type.charAt(0).toUpperCase() +
                  notification.type.slice(1)
                }`
              ],
            ]}
          >
            <Text style={styles.notificationText}>{notification.message}</Text>
          </View>
        ))}
      </View>
    );
  };

  // Render end consultation modal like web app
  const renderEndModal = () => (
    <Modal
      visible={showEndModal}
      animationType="fade"
      transparent
      onRequestClose={() => setShowEndModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <VectorIcon name="check-circle" size={64} color={COLORS.success} />
          <Text style={styles.modalTitle}>Consultation Ended</Text>
          <Text style={styles.modalMessage}>
            Thank you for using QuickChat. Your consultation has been completed
            successfully.
          </Text>

          {(timeElapsed > 0 || currentCost > 0) && (
            <View style={styles.summaryContainer}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>Duration:</Text>
                <Text style={styles.summaryValue}>
                  {formatTime(timeElapsed)}
                </Text>
              </View>
              {currentCost > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>Total Cost:</Text>
                  <Text style={styles.summaryValue}>₹{currentCost}</Text>
                </View>
              )}
            </View>
          )}

          <View style={styles.modalButtons}>
            {/* Only show Rate Experience button for established calls (like web app) */}
            {(() => {
              const callDuration = callStartTime
                ? Date.now() - callStartTime
                : 0;
              const callWasEstablished =
                (clientAccepted || providerAccepted) && callDuration > 10000;

              console.log('📊 End modal rating decision:', {
                clientAccepted,
                providerAccepted,
                callDuration: Math.round(callDuration / 1000) + 's',
                callWasEstablished,
                callStartTime: callStartTime
                  ? new Date(callStartTime).toLocaleTimeString()
                  : 'Not set',
              });

              if (callWasEstablished) {
                return (
                  <Button
                    title="Rate Experience"
                    variant="outline"
                    style={styles.rateButton}
                    onPress={() => {
                      setShowEndModal(false);
                      navigation.navigate('RatingScreen', {
                        consultationId: activeConsultationId,
                      });
                    }}
                  />
                );
              }
              return null;
            })()}

            <Button
              title="Close"
              style={styles.closeButton}
              onPress={() => {
                setShowEndModal(false);
                dispatch(clearCurrentConsultation());
                navigation.goBack();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );

  // Render insufficient funds modal like web app
  const renderInsufficientFundsModal = () => (
    <Modal
      visible={showInsufficientFundsModal}
      transparent={true}
      animationType="fade"
      onRequestClose={() => setShowInsufficientFundsModal(false)}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalContent}>
          <VectorIcon name="wallet" size={64} color={COLORS.warning} />
          <Text style={styles.modalTitle}>Insufficient Wallet Balance</Text>
          <Text style={styles.modalSubtitle}>
            You need at least ₹{perMinuteRate} for 1 minute consultation
          </Text>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>Current Balance:</Text>
            <Text style={styles.balanceAmount}>₹{walletBalance}</Text>
          </View>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>Required:</Text>
            <Text style={styles.balanceAmount}>₹{perMinuteRate}</Text>
          </View>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>Max Talk Time:</Text>
            <Text style={styles.balanceAmount}>{maxCallTime} minutes</Text>
          </View>

          <View style={styles.modalButtons}>
            <TouchableOpacity
              style={[styles.modalButton, styles.addMoneyButton]}
              onPress={() => {
                setShowInsufficientFundsModal(false);
                // Navigate to wallet/payment screen
                navigation.navigate('Wallet');
              }}
            >
              <Text style={styles.addMoneyButtonText}>Add Money</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => {
                setShowInsufficientFundsModal(false);
                navigation.goBack();
              }}
            >
              <Text style={styles.cancelButtonText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );

  // Render incoming call modal - REMOVED, handled by global IncomingCallProvider
  // const renderIncomingCallModal = () => (...)

  if (loading && !currentConsultation && !isDirectChat) {
    return (
      <SafeAreaView style={styles.container}>
        <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
        <LoadingSpinner text="Loading consultation..." color={COLORS.primary} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor={COLORS.surface} />
      {renderHeader()}

      <NetworkStatus />

      {renderNotifications()}

      <KeyboardAvoidingView
        style={styles.content}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Video views for video calls - takes full screen */}
        {callMode === 'video' && renderVideoViews()}

        {/* Audio call interface - show minimal video area */}
        {callMode === 'audio' && (
          <View style={styles.audioCallContainer}>
            <View style={styles.audioCallHeader}>
              <VectorIcon name="call" size={48} color={COLORS.primary} />
              <Text style={styles.audioCallTitle}>Audio Call</Text>
              <Text style={styles.audioCallSubtitle}>
                {connectionState === 'connected'
                  ? 'Connected'
                  : 'Connecting...'}
              </Text>
            </View>
          </View>
        )}

        {/* Messages List - only show for chat mode or when minimized chat is open */}
        {(callMode === 'chat' ||
          (callMode !== 'chat' && showMinimizedChat)) && (
          <View
            style={[
              styles.messagesContainer,
              callMode === 'video' && styles.messagesVideoOverlay,
              callMode === 'audio' && styles.messagesAudioContainer,
            ]}
          >
            <FlatList
              ref={flatListRef}
              data={messages}
              renderItem={renderMessage}
              keyExtractor={(item, index) => item._id || index.toString()}
              style={styles.messagesList}
              contentContainerStyle={styles.messagesContent}
              showsVerticalScrollIndicator={false}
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
                    Send a message to {providerName || clientName || 'Partner'}
                  </Text>
                </View>
              )}
            />
          </View>
        )}

        {/* Call Controls - positioned appropriately for each mode */}
        {callMode !== 'chat' && (
          <View
            style={[
              callMode === 'video' && styles.videoCallControls,
              callMode === 'audio' && styles.audioCallControls,
            ]}
          >
            {renderCallControls()}
          </View>
        )}

        {/* Message Input - only show for chat mode or when chat is visible */}
        {(callMode === 'chat' || showMinimizedChat) && renderMessageInput()}
      </KeyboardAvoidingView>

      {/* End Consultation Modal */}
      {renderEndModal()}

      {/* Incoming Call Modal - REMOVED, handled by global IncomingCallProvider */}

      {/* Insufficient Funds Modal */}
      {renderInsufficientFundsModal()}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.surface, // Use white background instead of dark
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.primary,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  backButton: {
    padding: SPACING.xs,
    marginRight: SPACING.sm,
  },
  partnerInfo: {
    flex: 1,
  },
  partnerDetails: {
    flex: 1,
  },
  partnerName: {
    fontSize: FONT_SIZES.lg,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  consultationStatus: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    marginTop: 2,
  },
  billingInfo: {
    alignItems: 'flex-end',
  },
  timeContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  timeText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
    marginLeft: SPACING.xs,
    fontWeight: '600',
  },
  costText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
    fontWeight: '600',
  },
  content: {
    flex: 1,
  },
  videoContainer: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: '#1F2937', // Dark background like web app
  },
  remoteVideoContainer: {
    flex: 1,
    backgroundColor: '#1F2937',
  },
  remoteVideo: {
    flex: 1,
    backgroundColor: '#000000',
  },
  noRemoteVideoContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#667eea', // Gradient-like background
  },
  avatarPlaceholder: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: 'rgba(255, 255, 255, 0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  avatarText: {
    fontSize: 48,
    fontWeight: 'bold',
    color: COLORS.surface,
  },
  waitingForVideoText: {
    fontSize: FONT_SIZES.lg,
    color: COLORS.surface,
    textAlign: 'center',
    opacity: 0.8,
  },
  localVideoContainer: {
    position: 'absolute',
    top: SPACING.lg,
    right: SPACING.md,
    width: 100, // Mobile optimized size like web app
    height: 75,
    borderRadius: BORDER_RADIUS.md,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    elevation: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowColor: '#000',
  },
  localVideo: {
    flex: 1,
  },
  localVideoOverlay: {
    position: 'absolute',
    top: 4,
    right: 4,
    flexDirection: 'column',
    gap: 4,
  },
  flipCameraButton: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  micStatusIndicator: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  selfLabel: {
    position: 'absolute',
    bottom: 4,
    left: 4,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  selfLabelText: {
    fontSize: 10,
    color: COLORS.surface,
    fontWeight: '600',
  },
  localVideoOffState: {
    position: 'absolute',
    inset: 0,
    backgroundColor: 'rgba(55, 65, 81, 1)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  videoOffText: {
    fontSize: 8,
    color: COLORS.surface,
    marginTop: 2,
    fontWeight: '500',
  },
  connectionOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  connectionText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    marginTop: SPACING.sm,
  },
  // Mobile-responsive status overlays
  topStatusBar: {
    position: 'absolute',
    top: SPACING.lg,
    left: SPACING.md,
    flexDirection: 'row',
    gap: SPACING.sm,
    zIndex: 10,
  },
  connectionStatusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.xs,
  },
  connectionDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  connectedDot: {
    backgroundColor: COLORS.success,
  },
  connectingDot: {
    backgroundColor: COLORS.warning,
  },
  disconnectedDot: {
    backgroundColor: COLORS.error,
  },
  connectionStatusText: {
    fontSize: 12,
    color: COLORS.surface,
    fontWeight: '500',
  },
  callTimerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: SPACING.sm,
    paddingVertical: SPACING.xs,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.xs,
  },
  callTimerText: {
    fontSize: 12,
    color: COLORS.surface,
    fontWeight: '600',
  },
  participantNameOverlay: {
    position: 'absolute',
    bottom: 100, // Above call controls
    left: SPACING.md,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
  },
  participantNameText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.surface,
    fontWeight: '600',
  },
  videoChatToggleButton: {
    position: 'absolute',
    bottom: 160, // Above participant name
    right: SPACING.md,
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: COLORS.error,
    justifyContent: 'center',
    alignItems: 'center',
  },
  chatBadgeText: {
    fontSize: 10,
    color: COLORS.surface,
    fontWeight: 'bold',
  },
  videoCallOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    pointerEvents: 'box-none',
  },
  minimizedChatContainer: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.md,
    right: 140, // Leave space for local video
  },
  chatToggleButton: {
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.xs,
  },
  chatToggleText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },
  audioCallContainer: {
    flex: 1,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  audioCallHeader: {
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
  },
  audioCallTitle: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: COLORS.surface,
    marginTop: SPACING.md,
  },
  audioCallSubtitle: {
    fontSize: FONT_SIZES.lg,
    color: COLORS.surface,
    marginTop: SPACING.sm,
    opacity: 0.8,
  },
  messagesContainer: {
    flex: 1,
  },
  messagesVideoOverlay: {
    position: 'absolute',
    bottom: 100, // Above call controls
    left: 0,
    right: 0,
    height: 200,
    backgroundColor: 'rgba(255, 255, 255, 0.95)',
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
  },
  messagesAudioContainer: {
    flex: 0.4,
    backgroundColor: COLORS.surface,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingVertical: SPACING.sm,
  },
  emptyMessagesContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.xxl,
    paddingHorizontal: SPACING.lg,
  },
  emptyMessagesTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  emptyMessagesSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 22,
  },
  callControls: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  callControlsWrapper: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.md,
    alignItems: 'center',
  },
  activeCallControls: {
    position: 'absolute',
    bottom: SPACING.xl,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
    paddingHorizontal: SPACING.lg,
  },
  // Mobile-responsive call controls
  mobileControlButton: {
    width: 56, // Mobile optimized size like web app
    height: 56,
    borderRadius: 28,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    shadowColor: '#000',
  },
  mobileControlButtonActive: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  mobileControlButtonSecondary: {
    width: 48, // Smaller for secondary actions
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(107, 114, 128, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
  },
  mobileControlButtonUpgrade: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#3B82F6', // Gradient-like blue
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  mobileEndCallButton: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  videoCallControls: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    paddingVertical: SPACING.lg,
    paddingHorizontal: SPACING.md,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SPACING.lg,
  },
  audioCallControls: {
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    paddingVertical: SPACING.lg,
  },
  chatCallControls: {
    backgroundColor: COLORS.surface,
  },
  controlButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(255, 255, 255, 0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    marginHorizontal: SPACING.xs,
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.5)',
  },
  activeControlButton: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  startCallButton: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minWidth: 140,
    justifyContent: 'center',
  },
  acceptCallButton: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    minWidth: 140,
    justifyContent: 'center',
  },
  endCallButton: {
    backgroundColor: COLORS.error,
    borderColor: COLORS.error,
  },
  messageInputContainer: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  typingIndicator: {
    paddingVertical: SPACING.xs,
    borderTopWidth: 1,
    borderTopColor: '#E5E7EB',
  },
  typingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
  },
  messageInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    borderRadius: 20,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    maxHeight: 100,
    marginRight: SPACING.sm,
    backgroundColor: COLORS.surface,
  },
  disabledInput: {
    backgroundColor: '#F9FAFB',
    color: COLORS.textSecondary,
  },
  sendButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
  },
  disabledSendButton: {
    backgroundColor: COLORS.textSecondary,
  },
  notificationsContainer: {
    position: 'absolute',
    top: 80,
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 1000,
  },
  notification: {
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    borderRadius: 8,
    marginBottom: SPACING.xs,
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowColor: '#000',
  },
  notificationSuccess: {
    backgroundColor: COLORS.success,
  },
  notificationError: {
    backgroundColor: COLORS.error,
  },
  notificationWarning: {
    backgroundColor: '#FF9800',
  },
  notificationInfo: {
    backgroundColor: COLORS.primary,
  },
  notificationText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: SPACING.xl,
    marginHorizontal: SPACING.lg,
    alignItems: 'center',
    maxWidth: 400,
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    marginBottom: SPACING.sm,
  },
  modalMessage: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  summaryContainer: {
    backgroundColor: COLORS.background,
    borderRadius: 8,
    padding: SPACING.md,
    marginBottom: SPACING.lg,
    width: '100%',
  },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: SPACING.xs,
  },
  summaryLabel: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
  },
  summaryValue: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
  },
  rateButton: {
    flex: 1,
    marginRight: SPACING.sm,
  },
  closeButton: {
    flex: 1,
    marginLeft: SPACING.sm,
  },
  webrtcUnavailableContainer: {
    padding: SPACING.md,
    backgroundColor: 'rgba(255, 152, 0, 0.1)',
    borderRadius: 8,
    marginHorizontal: SPACING.md,
  },
  webrtcUnavailableText: {
    color: '#FF9800',
    fontSize: FONT_SIZES.sm,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Connection status styles
  connectionStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
  },
  connectionStatusText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    marginLeft: SPACING.xs,
    fontWeight: '500',
  },

  // Warning container styles
  warningContainer: {
    padding: SPACING.md,
    backgroundColor: 'rgba(255, 152, 0, 0.2)',
    borderRadius: 8,
    marginHorizontal: SPACING.md,
  },
  warningText: {
    color: '#FF9800',
    fontSize: FONT_SIZES.sm,
    textAlign: 'center',
    fontWeight: '500',
  },

  // Incoming call modal styles
  incomingCallOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  incomingCallModal: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginHorizontal: SPACING.lg,
    minWidth: 280,
  },
  incomingCallTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  incomingCallSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  incomingCallButtons: {
    flexDirection: 'row',
    marginTop: SPACING.xl,
    gap: SPACING.lg,
  },
  callActionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    minWidth: 100,
    justifyContent: 'center',
  },
  acceptButton: {
    backgroundColor: COLORS.success,
  },
  declineButton: {
    backgroundColor: COLORS.error,
  },
  acceptButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },
  declineButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    marginLeft: SPACING.xs,
  },

  // Additional call control styles
  controlButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
    marginTop: SPACING.xs,
  },
  acceptCallButton: {
    backgroundColor: COLORS.success,
  },

  // Wallet and billing styles
  walletContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  walletText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
    marginLeft: SPACING.xs,
    fontWeight: '600',
  },

  // Insufficient funds modal styles
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.lg,
    padding: SPACING.xl,
    alignItems: 'center',
    marginHorizontal: SPACING.lg,
    minWidth: 300,
  },
  modalTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.text,
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  modalSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.xs,
    textAlign: 'center',
    marginBottom: SPACING.lg,
  },
  balanceInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: '100%',
    paddingVertical: SPACING.xs,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    marginBottom: SPACING.xs,
  },
  balanceLabel: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
  },
  balanceAmount: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
    fontWeight: '600',
  },
  modalButtons: {
    flexDirection: 'row',
    marginTop: SPACING.xl,
    gap: SPACING.md,
  },
  modalButton: {
    flex: 1,
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  addMoneyButton: {
    backgroundColor: COLORS.primary,
  },
  addMoneyButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  cancelButton: {
    backgroundColor: COLORS.error,
  },
  cancelButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  // Missing styles for WebRTC and call controls
  webrtcUnavailableContainer: {
    padding: SPACING.lg,
    alignItems: 'center',
    backgroundColor: COLORS.warning + '20',
    margin: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  webrtcUnavailableText: {
    fontSize: FONT_SIZES.md,
    color: COLORS.warning,
    textAlign: 'center',
    fontWeight: '500',
  },
  startCallButton: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  acceptCallButton: {
    backgroundColor: COLORS.success,
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
  },
  endCallButton: {
    backgroundColor: COLORS.error,
  },
  controlButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.sm,
    fontWeight: '600',
  },
  connectionStatusContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.md,
    backgroundColor: 'rgba(0, 0, 0, 0.1)',
    borderRadius: BORDER_RADIUS.md,
  },
  connectionStatusText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.sm,
    marginLeft: SPACING.sm,
  },
  warningContainer: {
    padding: SPACING.md,
    backgroundColor: COLORS.warning + '20',
    borderRadius: BORDER_RADIUS.md,
    alignItems: 'center',
  },
  warningText: {
    color: COLORS.warning,
    fontSize: FONT_SIZES.sm,
    fontWeight: '500',
  },
  walletContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: SPACING.xs,
  },
  walletText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.surface,
    marginLeft: SPACING.xs,
    fontWeight: '600',
  },
  typingIndicator: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
  },
  typingText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textSecondary,
    fontStyle: 'italic',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    backgroundColor: COLORS.surface,
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
  },
  messageInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: BORDER_RADIUS.lg,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    fontSize: FONT_SIZES.md,
    color: COLORS.textPrimary,
    backgroundColor: COLORS.surface,
    maxHeight: 100,
    marginRight: SPACING.sm,
  },
  disabledInput: {
    backgroundColor: COLORS.disabled,
    color: COLORS.textSecondary,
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
    backgroundColor: COLORS.disabled,
  },
  notificationsContainer: {
    position: 'absolute',
    top: SPACING.md,
    left: SPACING.md,
    right: SPACING.md,
    zIndex: 1000,
  },
  notification: {
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    marginBottom: SPACING.xs,
    flexDirection: 'row',
    alignItems: 'center',
  },
  notificationInfo: {
    backgroundColor: COLORS.info + '20',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.info,
  },
  notificationSuccess: {
    backgroundColor: COLORS.success + '20',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.success,
  },
  notificationWarning: {
    backgroundColor: COLORS.warning + '20',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.warning,
  },
  notificationError: {
    backgroundColor: COLORS.error + '20',
    borderLeftWidth: 4,
    borderLeftColor: COLORS.error,
  },
  notificationText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textPrimary,
    flex: 1,
  },
  // Incoming call modal styles
  incomingCallOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  incomingCallModal: {
    backgroundColor: COLORS.surface,
    borderRadius: BORDER_RADIUS.xl,
    padding: SPACING.xl,
    alignItems: 'center',
    margin: SPACING.lg,
    minWidth: 280,
  },
  incomingCallTitle: {
    fontSize: FONT_SIZES.xl,
    fontWeight: 'bold',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  incomingCallSubtitle: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  incomingCallButtons: {
    flexDirection: 'row',
    marginTop: SPACING.xl,
    gap: SPACING.lg,
  },
  callActionButton: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    borderRadius: BORDER_RADIUS.lg,
    alignItems: 'center',
    minWidth: 100,
    flexDirection: 'row',
    justifyContent: 'center',
    gap: SPACING.sm,
  },
  declineButton: {
    backgroundColor: COLORS.error,
  },
  acceptButton: {
    backgroundColor: COLORS.success,
  },
  declineButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  acceptButtonText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
  closeChatButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    gap: SPACING.xs,
  },
  closeChatText: {
    color: COLORS.textSecondary,
    fontSize: FONT_SIZES.sm,
  },
  waitingContainer: {
    alignItems: 'center',
    paddingVertical: SPACING.xl,
    paddingHorizontal: SPACING.lg,
  },
  waitingText: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.textPrimary,
    marginTop: SPACING.md,
    textAlign: 'center',
  },
  waitingSubtext: {
    fontSize: FONT_SIZES.md,
    color: COLORS.textSecondary,
    marginTop: SPACING.sm,
    textAlign: 'center',
  },
  cancelCallButton: {
    backgroundColor: COLORS.error,
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: SPACING.sm,
    marginTop: SPACING.lg,
  },
  cancelCallText: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
  },
});

export default ConsultationRoomScreen;
