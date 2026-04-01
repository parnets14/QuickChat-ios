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
  Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSelector, useDispatch } from 'react-redux';
import AsyncStorage from '@react-native-async-storage/async-storage';
import VectorIcon from '../../components/common/VectorIcon';
import CallEndedModal from '../../components/CallEndedModal';
import CallCutModal from '../../components/call/CallCutModal';
import VideoUpgradeModal from '../../components/call/VideoUpgradeModal';
import { fixImageUrl } from '../../services/api';
// IncomingCallModal removed - handled by global IncomingCallProvider

// Conditional WebRTC import with fallback
let RTCView = null;
try {
  const webrtc = require('react-native-webrtc');
  RTCView = webrtc.RTCView;
} catch (error) {}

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
import { getWalletBalance } from '../../store/actions/walletActions';
import Button from '../../components/common/Button';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import MessageBubble from '../../components/chat/MessageBubble';
import NetworkStatus from '../../components/common/NetworkStatus';
import billingService from '../../services/billingService';
import webrtcService from '../../services/webrtcService';
import chatSocketService from '../../services/chatSocket';
import networkService from '../../services/networkService';
import { selectUser, selectGuest, selectIsGuest } from '../../store/slices/authSlice';
import { useTranslation } from 'react-i18next';

const { width: screenWidth, height: screenHeight } = Dimensions.get('window');

const ConsultationRoomScreen = ({ route, navigation }) => {
  const { t } = useTranslation();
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

  // Redux state - Handle both regular users and guests
  const user = useSelector(selectUser);
  const guest = useSelector(selectGuest);
  const isGuest = useSelector(selectIsGuest);
  
  // Use guest data if user is a guest, otherwise use regular user data
  const currentUser = isGuest ? guest : user;
  const userId = isGuest ? guest?.id : user?._id;
  const userName = isGuest ? guest?.name : user?.fullName;
  
  console.log('👤 ConsultationRoomScreen - User State:', {
    isGuest,
    userId,
    userName,
    hasUser: !!user,
    hasGuest: !!guest,
    hasCurrentUser: !!currentUser,
  });
  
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

  // Track call acceptance state changes
  useEffect(() => {
    // Call acceptance state tracking for internal logic
  }, [
    clientAccepted,
    providerAccepted,
    callStartTime,
    connectionState,
    timeElapsed,
  ]);

  // State declarations first
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [connectionState, setConnectionState] = useState('new');
  const [iceConnectionState, setIceConnectionState] = useState('new');
  const [isConnecting, setIsConnecting] = useState(false);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [showCallControls, setShowCallControls] = useState(false);
  const [notifications, setNotifications] = useState([]);

  // Wallet and billing states like web app
  const [walletBalance, setWalletBalance] = useState(0);
  const [maxCallTime, setMaxCallTime] = useState(0);
  const [canAffordCall, setCanAffordCall] = useState(true);
  const [billingActive, setBillingActive] = useState(false);

  // Watch for connection state changes and update UI accordingly
  useEffect(() => {
    if (connectionState === 'connected') {
      setIsConnecting(false);
      setShowCallControls(true);
    } else if (connectionState === 'connecting') {
      console.log(
        '📞 MOBILE UI: Connection in progress - setting connecting state',
      );
      setIsConnecting(true);
    } else if (
      connectionState === 'disconnected' ||
      connectionState === 'failed'
    ) {
      console.log('📞 MOBILE UI: Connection ended - clearing connecting state');
      setIsConnecting(false);
      setShowCallControls(false);
    }
  }, [connectionState]);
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

  // Call ended modal state
  const [showCallEndedModal, setShowCallEndedModal] = useState(false);
  const [callEndedData, setCallEndedData] = useState({
    title: 'Call Ended',
    message: 'The consultation has been ended by the other party',
    showRatingButton: false,
  });

  // Call cut modal state
  const [showCallCutModal, setShowCallCutModal] = useState(false);
  const [callCutData, setCallCutData] = useState(null);
  
  // Video upgrade modal state
  const [showVideoUpgradeModal, setShowVideoUpgradeModal] = useState(false);
  const [videoUpgradeRequestData, setVideoUpgradeRequestData] = useState(null);
  
  // Partner profile photo state
  const [partnerPhoto, setPartnerPhoto] = useState(null);

  // Refs
  const flatListRef = useRef(null);
  const typingTimeoutRef = useRef(null);
  const billingIntervalRef = useRef(null);
  const callTimerRef = useRef(null);
  const connectionTimeoutRef = useRef(null); // NEW: Connection timeout ref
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
        // CRITICAL FIX: Do NOT auto-initialize WebRTC until the call is actually accepted:
        // - Outgoing calls (client side): wait for providerAccepted (provider tapped Accept)
        // - Incoming calls (provider side): wait for providerAccepted (this user tapped Accept)
        // In both cases, handleStartCall sets providerAccepted=true before calling initializeWebRTC,
        // so this useEffect is only a safety net / fallback path.
        if (!providerAccepted && !callAccepted) {
          console.log('📞 MOBILE: Waiting for call to be accepted before initializing WebRTC...');
          return;
        }

        // Update WebRTC service with new consultation ID
        webrtcService.updateConsultationId(activeConsultationId);

        // Initialize WebRTC
        await initializeWebRTC(activeConsultationId);
      }
    };

    initWebRTCWhenReady();
  }, [activeConsultationId, callMode, providerAccepted, callAccepted]);

  // CRITICAL FIX: Request permissions upfront before call starts
  useEffect(() => {
    const requestPermissionsUpfront = async () => {
      // Only request permissions for audio/video calls
      if (callMode === 'video' || callMode === 'audio') {
        console.log('🔐 Requesting permissions upfront before call starts...');
        try {
          const granted = await webrtcService.requestPermissions(callMode);
          if (granted) {
            console.log('✅ Permissions granted upfront - call will connect smoothly');
          } else {
            console.log('❌ Permissions denied - showing error');
            showNotification(
              'Camera/microphone permissions required. Please enable in app settings.',
              'error',
            );
            // Navigate back if permissions denied
            setTimeout(() => {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
              });
            }, 2000);
          }
        } catch (error) {
          console.error('❌ Error requesting permissions upfront:', error);
        }
      }
    };

    requestPermissionsUpfront();
  }, [callMode]);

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
  
  // Debug: Log when video upgrade modal state changes
  useEffect(() => {
    console.log('📹 DEBUG: Video upgrade modal state changed:', {
      showVideoUpgradeModal,
      hasRequestData: !!videoUpgradeRequestData,
      requestData: videoUpgradeRequestData,
    });
  }, [showVideoUpgradeModal, videoUpgradeRequestData]);
  
  // Fetch partner profile photo
  useEffect(() => {
    const fetchPartnerPhoto = async () => {
      if (!providerId) return;
      
      try {
        const tokens = await AsyncStorage.getItem(STORAGE_KEYS.AUTH_TOKENS);
        if (!tokens) return;
        
        const { accessToken } = JSON.parse(tokens);
        const response = await fetch(
          `${API_CONFIG.BASE_URL}/users/profile/${providerId}`,
          {
            method: 'GET',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
          },
        );
        
        const data = await response.json();
        if (data.success && data.data && data.data.profilePhoto) {
          setPartnerPhoto(data.data.profilePhoto);
          console.log('📷 Partner photo fetched:', data.data.profilePhoto);
        }
      } catch (error) {
        console.error('❌ Error fetching partner photo:', error);
      }
    };
    
    fetchPartnerPhoto();
  }, [providerId]);

  // Track when user enters/exits this chat screen for push notification control
  useEffect(() => {
    // Emit room-focus when screen is mounted and consultation ID is available
    if (activeConsultationId) {
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('consultation:room-focus', {
          consultationId: activeConsultationId,
          userId: userId,
        });
        console.log(`👁️ MOBILE: Emitted room-focus for consultation ${activeConsultationId}`);
      }
    }

    // Setup navigation focus/blur listeners
    const unsubscribeFocus = navigation.addListener('focus', () => {
      if (activeConsultationId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-focus', {
            consultationId: activeConsultationId,
            userId: userId,
          });
          console.log(`👁️ MOBILE: Screen focused - emitted room-focus for consultation ${activeConsultationId}`);
        }
      }
    });

    const unsubscribeBlur = navigation.addListener('blur', () => {
      if (activeConsultationId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-blur', {
            consultationId: activeConsultationId,
            userId: userId,
          });
          console.log(`👁️ MOBILE: Screen blurred - emitted room-blur for consultation ${activeConsultationId}`);
        }
      }
    });

    // Cleanup: emit room-blur when component unmounts
    return () => {
      if (activeConsultationId) {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:room-blur', {
            consultationId: activeConsultationId,
            userId: userId,
          });
          console.log(`👁️ MOBILE: Component unmounting - emitted room-blur for consultation ${activeConsultationId}`);
        }
      }
      unsubscribeFocus();
      unsubscribeBlur();
    };
  }, [activeConsultationId, navigation, userId]);

  // Load existing chat history like web app
  const loadExistingChatHistory = async () => {
    try {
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

          // Set the active consultation ID
          setActiveConsultationId(recentConsultation._id);

          // Load the consultation data which includes messages
          await dispatch(getConsultation(recentConsultation._id));

          return recentConsultation._id;
        }
      }

      return null;
    } catch (error) {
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
        Alert.alert(t('consultation.endCall'), t('consultation.confirmEndCall'), [
          { text: t('common.cancel'), style: 'cancel' },
          { text: t('consultation.endCall'), onPress: handleEndConsultation },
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
      // Reconnect socket if needed
      if (!chatSocketService.isSocketConnected()) {
        await chatSocketService.connect();
        setupSocketListeners();
      }

      // Check WebRTC connection if in call
      if (callMode !== 'chat' && webrtcService.isWebRTCAvailable()) {
        const stats = webrtcService.getConnectionStats();
        if (stats.connectionState !== 'connected' && activeConsultationId) {
          showNotification('Reconnecting call...', 'info');
        }
      }
    } catch (error) {
      showNotification('Failed to reconnect. Please refresh the app.', 'error');
    }
  };

  // Initialize consultation like web app
  const initializeConsultation = async () => {
    try {
      let consultationIdToUse = activeConsultationId;

      // For direct chat, first try to load existing chat history
      if (isDirectChat && !activeConsultationId) {
        const existingConsultationId = await loadExistingChatHistory();

        if (existingConsultationId) {
          consultationIdToUse = existingConsultationId;
        }
      }

      // For video/audio calls, check wallet first if payment required
      if ((mode === 'video' || mode === 'audio') && requiresPayment) {
        const canAfford = await checkWalletBalance();
        if (!canAfford) {
          return;
        }
      }

      // CRITICAL FIX: Connect to socket FIRST and wait for full connection
      console.log('🔌 Connecting to socket...');
      await chatSocketService.connect();

      // CRITICAL FIX: Wait for socket to be fully connected with timeout
      const waitForSocketConnection = () => {
        return new Promise((resolve, reject) => {
          const startTime = Date.now();
          const checkConnection = () => {
            if (chatSocketService.isSocketConnected()) {
              console.log('✅ Socket connected successfully');
              resolve();
            } else if (Date.now() - startTime > 10000) {
              // 10 second timeout
              console.log('⚠️ Socket connection timeout - proceeding anyway');
              resolve();
            } else {
              setTimeout(checkConnection, 100);
            }
          };
          checkConnection();
        });
      };

      await waitForSocketConnection();

      // CRITICAL FIX: Small delay to ensure socket is fully ready
      await new Promise(resolve => setTimeout(resolve, 500));

      // Setup socket listeners after connection is established
      setupSocketListeners();

      // For video/audio calls, create consultation and send call notification
      if ((mode === 'video' || mode === 'audio') && !consultationIdToUse) {
        try {
          const newConsultationId = await createConsultation();
          consultationIdToUse = newConsultationId;
          setActiveConsultationId(newConsultationId);

          // Send call notification to provider immediately
          try {
            await sendCallNotificationToProvider(newConsultationId);

            // Show waiting state - don't initialize WebRTC yet
            showNotification(
              `Calling ${
                providerName || clientName || 'Partner'
              }... Waiting for response`,
              'info',
            );
          } catch (error) {
            showNotification('Failed to notify provider', 'error');
            navigation.reset({
              index: 0,
              routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
            });
            return;
          }
        } catch (error) {
          Alert.alert(
            t('common.error'),
            t('consultation.failedToStartConsultation'),
          );
          navigation.reset({
            index: 0,
            routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
          });
          return;
        }
      }

      // Load consultation data if we have an ID
      if (consultationIdToUse) {
        await dispatch(getConsultation(consultationIdToUse));
      }
    } catch (error) {
      Alert.alert(t('common.error'), t('consultation.failedToInitialize'));
      navigation.reset({
        index: 0,
        routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
      });
    }
  };

  // Send call notification to provider (like web app)
  const sendCallNotificationToProvider = async consultationId => {
    try {
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        // Send call notification (like web app)
        socket.emit('consultation:call-request', {
          consultationId: consultationId,
          callType: mode,
          from: userId,
          fromName: userName || 'User',
          to: providerId,
          message: `Incoming ${mode} call from ${userName || 'User'}`,
        });

        showNotification(`${mode} call request sent to provider...`, 'info');
      } else {
        throw new Error('Socket not connected');
      }
    } catch (error) {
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
        userId: userId,
      });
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
      console.log('📞 MOBILE: Consultation ended by other party', data);
      dispatch(setCurrentConsultation(data.consultation));

      // Check if call was established and should show rating (match web app logic)
      const callDuration = callStartTime ? Date.now() - callStartTime : 0;
      const wasConnected = connectionState === 'connected';
      
      // Show rating if call was connected (no minimum duration for connected calls)
      const callWasEstablished = wasConnected || 
        ((clientAccepted || providerAccepted) && callDuration > 5000);

      console.log('📞 MOBILE: Consultation ended - rating decision:', {
        callDuration,
        callWasEstablished,
        activeConsultationId,
        willShowRating: callWasEstablished && activeConsultationId,
        reason: data.reason,
      });

      // Check if call ended due to wallet exhaustion
      const isWalletExhausted = data.reason === 'wallet_exhausted' || data.reason === 'insufficient_funds';

      // 💰 REFRESH WALLET BALANCE after call ends
      console.log('💰 Refreshing wallet balance after call ended...');
      dispatch(getWalletBalance());

      // Show custom modal with appropriate message
      setCallEndedData({
        title: isWalletExhausted ? '💰 Wallet Balance Exhausted' : 'Call Ended',
        message: isWalletExhausted 
          ? `Your wallet balance has been exhausted. The call has ended automatically.\n\nCall Duration: ${data.duration || 0} minutes\nAmount Charged: ₹${data.finalAmount || 0}\nRemaining Balance: ₹${data.finalBalance || 0}`
          : 'The consultation has been ended by the other party',
        showRatingButton: callWasEstablished && activeConsultationId,
        showAddMoneyButton: isWalletExhausted, // Show "Add Money" button
      });
      setShowCallEndedModal(true);
    });

    // Handle call cancellation during ringing phase
    socket.on('consultation:cancelled', data => {
      console.log('📞 MOBILE: Call cancelled during ringing', data);
      
      // Check if call was established and should show rating
      const callDuration = callStartTime ? Date.now() - callStartTime : 0;
      const wasConnected = connectionState === 'connected';
      
      // Show rating if call was connected (no minimum duration for connected calls)
      const callWasEstablished = wasConnected || 
        ((clientAccepted || providerAccepted) && callDuration > 5000);

      console.log('📞 MOBILE: Call cancelled - rating decision:', {
        callDuration,
        callWasEstablished,
        activeConsultationId,
        willShowRating: callWasEstablished && activeConsultationId,
      });

      if (callWasEstablished && activeConsultationId) {
        // Show call ended modal with rating option
        setCallEndedData({
          title: 'Call Ended',
          message: 'The call was ended by the other party',
          showRatingButton: true,
        });
        setShowCallEndedModal(true);
      } else {
        // Show call cut modal for short/unanswered calls
        setCallCutData({
          cancelledByName: data.cancelledByName || 'Other party',
          cancelledByRole: data.cancelledBy || 'user',
          reason: data.reason || 'manual_cancel',
        });
        setShowCallCutModal(true);

        // Auto-close and navigate after 3 seconds
        setTimeout(() => {
          setShowCallCutModal(false);
          setCallCutData(null);
          cleanup();
          navigation.reset({
            index: 0,
            routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
          });
        }, 3000);
      }
    });

    // Handle call rejection (when receiver declines)
    socket.on('consultation:call-rejected', data => {
      console.log('📞 MOBILE: Call rejected by receiver', data);
      
      // Check if call was established and should show rating
      const callDuration = callStartTime ? Date.now() - callStartTime : 0;
      const wasConnected = connectionState === 'connected';
      
      // Show rating if call was connected (no minimum duration for connected calls)
      const callWasEstablished = wasConnected || 
        ((clientAccepted || providerAccepted) && callDuration > 5000);

      console.log('📞 MOBILE: Call rejected - rating decision:', {
        callDuration,
        callWasEstablished,
        activeConsultationId,
        willShowRating: callWasEstablished && activeConsultationId,
      });

      if (callWasEstablished && activeConsultationId) {
        // Show call ended modal with rating option
        setCallEndedData({
          title: 'Call Ended',
          message: 'The call was ended',
          showRatingButton: true,
        });
        setShowCallEndedModal(true);
      } else {
        // Show call cut modal for rejected calls
        setCallCutData({
          cancelledByName: data.rejectedByName || data.cancelledByName || 'Provider',
          cancelledByRole: data.rejectedBy || data.cancelledBy || 'provider',
          reason: 'rejected',
        });
        setShowCallCutModal(true);

        // Auto-close and navigate after 3 seconds
        setTimeout(() => {
          setShowCallCutModal(false);
          setCallCutData(null);
          cleanup();
          navigation.reset({
            index: 0,
            routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
          });
        }, 3000);
      }
    });

    // Call request events (like web app)
    socket.on('consultation:call-accepted', data => {
      console.log('📞 MOBILE: Call accepted event received:', {
        isIncomingCall,
        isProvider: isProvider || currentUser?.isServiceProvider,
        hasWebRTC: !!webrtcService.peerConnection,
        connectionState,
        isInitiator: webrtcService.isInitiator,
      });

      // Track that provider accepted the call
      setProviderAccepted(true);

      // Set call start time when provider accepts
      if (!callStartTime) {
        setCallStartTime(Date.now());
      }

      // CRITICAL FIX: Don't prevent processing if we're the client who needs to create offer
      const isProviderRole = isProvider || currentUser?.isServiceProvider;
      const shouldProcessAcceptance = !isProviderRole; // Only client processes acceptance

      if (!shouldProcessAcceptance) {
        console.log('📞 MOBILE: Provider received own acceptance - ignoring');
        return;
      }

      // Prevent duplicate processing only if already connected
      if (webrtcService.peerConnection && connectionState === 'connected') {
        console.log('📞 MOBILE: Already connected - ignoring duplicate acceptance');
        return;
      }

      showNotification('Call accepted! Connecting...', 'success');

      // NOW initialize WebRTC since provider accepted the call
      setTimeout(async () => {
        try {
          // Use the consultation ID from the acceptance data if activeConsultationId is not available
          const consultationIdToUse =
            activeConsultationId || data.consultationId;

          if (!consultationIdToUse) {
            showNotification(
              'Failed to start call - no consultation ID',
              'error',
            );
            return;
          }
          // Update the consultation ID if needed
          if (!activeConsultationId && data.consultationId) {
            setActiveConsultationId(data.consultationId);
          }

          // Check if WebRTC is already initialized
          if (webrtcService.peerConnection) {
            console.log('📞 MOBILE CLIENT: WebRTC already initialized, creating offer now...');
            
            // CRITICAL FIX: Client should ALWAYS create offer when provider accepts
            if (webrtcService.isInitiator && !webrtcService.offerCreated) {
              try {
                console.log('📞 MOBILE CLIENT: Creating offer after provider acceptance...');
                await webrtcService.createOffer();
                console.log('✅ MOBILE CLIENT: Offer created successfully');
              } catch (error) {
                console.error('❌ MOBILE CLIENT: Failed to create offer:', error);
                showNotification('Failed to create call offer', 'error');
              }
            } else {
              console.log('📞 MOBILE CLIENT: Offer already created or not initiator');
            }
            return;
          }

          // Initialize WebRTC with the correct consultation ID
          console.log('📞 MOBILE CLIENT: Initializing WebRTC after provider acceptance...');
          // Mark call as accepted so WebRTC offer creation is allowed
          webrtcService.callAccepted = true;
          await initializeWebRTC(consultationIdToUse);

          // CRITICAL FIX: Client should ALWAYS create offer after initialization
          if (webrtcService.isInitiator && !webrtcService.offerCreated) {
            // Wait a moment for WebRTC to be fully initialized
            setTimeout(async () => {
              try {
                console.log('📞 MOBILE CLIENT: Creating offer after WebRTC initialization...');
                await webrtcService.createOffer();
                console.log('✅ MOBILE CLIENT: Offer created successfully after init');
              } catch (error) {
                console.error('❌ MOBILE CLIENT: Failed to create offer after init:', error);
                showNotification('Failed to start call', 'error');
              }
            }, 1000);
          } else {
            console.log('📞 MOBILE CLIENT: Not creating offer - already created or not initiator');
          }
        } catch (error) {
          console.error('❌ MOBILE CLIENT: Error in call acceptance handler:', error);
          showNotification('Failed to start call', 'error');
        }
      }, 1000);
    });

    socket.on('consultation:call-rejected', data => {
      console.log('❌ Call rejected by provider:', data);
      
      // Extract rejection details
      const rejectedByName = data.rejectedByName || data.rejectedBy || 'Provider';
      const reason = data.reason || 'Call was declined';
      
      // Show custom modal with detailed information
      setCallEndedData({
        title: 'Call Rejected',
        message: `${rejectedByName} has declined your call.\n\nReason: ${reason}`,
        showRatingButton: false,
      });
      setShowCallEndedModal(true);
    });

    socket.on('consultation:call-timeout', data => {
      // Show custom modal instead of notification
      setCallEndedData({
        title: 'Call Timeout',
        message: 'The provider did not answer the call within 1 minute',
        showRatingButton: false,
      });
      setShowCallEndedModal(true);
    });

    // Web app compatibility - listen for user-joined events
    socket.on('user-joined', data => {
      // Notify that someone joined - this can trigger call initiation on web side
      showNotification('User joined the consultation', 'info');
    });

    // Billing events like web app
    socket.on('billing:update', data => {
      dispatch(updateBillingInfo(data));
    });

    socket.on('billing:terminated', data => {
      // Check if call was established and should show rating
      const callDuration = callStartTime ? Date.now() - callStartTime : 0;
      const wasConnected = connectionState === 'connected';
      
      // Show rating if call was connected (no minimum duration for connected calls)
      const callWasEstablished = wasConnected || 
        ((clientAccepted || providerAccepted) && callDuration > 5000);

      console.log('📞 MOBILE: Billing terminated - rating decision:', {
        callDuration,
        callWasEstablished,
        activeConsultationId,
        willShowRating: callWasEstablished && activeConsultationId,
      });

      // Show custom modal with rating option if call was established
      setCallEndedData({
        title: 'Consultation Ended',
        message: 'Your consultation has been terminated due to insufficient balance',
        showRatingButton: callWasEstablished && activeConsultationId,
      });
      setShowCallEndedModal(true);
    });

    // Typing events like web app
    socket.on('chat:typing', ({ isTyping: typing, userId: typingUserId }) => {
      if (typingUserId !== userId) {
        setPartnerTyping(typing);

        if (typing) {
          setTimeout(() => {
            setPartnerTyping(false);
          }, 3000);
        }
      }
    });
    
    // Video upgrade request listener (direct backup to webrtcService)
    socket.on('consultation:video-upgrade-request', data => {
      console.log('📹 DIRECT LISTENER: Video upgrade request received:', data);
      console.log('📹 DIRECT LISTENER: Data:', JSON.stringify(data, null, 2));
      console.log('📹 DIRECT LISTENER: activeConsultationId:', activeConsultationId);
      console.log('📹 DIRECT LISTENER: consultationId:', consultationId);
      console.log('📹 DIRECT LISTENER: Match check:', {
        matchesActive: data.consultationId === activeConsultationId,
        matchesParam: data.consultationId === consultationId,
      });
      
      if (data.consultationId === activeConsultationId || data.consultationId === consultationId) {
        console.log('📹 DIRECT LISTENER: Consultation ID matches - showing modal...');
        console.log('📹 DIRECT LISTENER: Setting state with data:', {
          fromName: data.fromName,
          fromPhoto: data.fromPhoto,
          consultationId: data.consultationId,
        });
        setVideoUpgradeRequestData(data);
        setShowVideoUpgradeModal(true);
        console.log('📹 DIRECT LISTENER: State updated - modal should show');
      } else {
        console.log('📹 DIRECT LISTENER: Consultation ID mismatch - ignoring');
      }
    });
    
    // Video upgrade accepted listener
    socket.on('consultation:video-upgrade-accepted', async data => {
      console.log('📹 DIRECT LISTENER: Video upgrade accepted:', data);
      if (data.consultationId === activeConsultationId || data.consultationId === consultationId) {
        console.log('📹 DIRECT LISTENER: Switching to video mode...');
        setCallMode('video');
        showNotification('Other party accepted video upgrade!', 'success');
      }
    });
    
    // Video upgrade rejected listener
    socket.on('consultation:video-upgrade-rejected', data => {
      console.log('📹 DIRECT LISTENER: Video upgrade rejected:', data);
      if (data.consultationId === activeConsultationId || data.consultationId === consultationId) {
        console.log('📹 DIRECT LISTENER: Video upgrade was declined');
        showNotification('Video upgrade was declined', 'info');
      }
    });
  };
  // Check wallet balance and affordability like web app
  const checkWalletBalance = async () => {
    try {
      if (!providerId) {
        return;
      }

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
      showNotification('Failed to check wallet balance', 'error');
      return false;
    }
  };
  // Setup billing callbacks like web app
  const setupBillingCallbacks = () => {
    billingService.onBillingUpdate = data => {
      setTotalBilled(data.totalCharged || data.totalBilled || 0);
      setMinutesBilled(data.minutesBilled || 0);
      if (data.userBalance !== undefined) {
        setWalletBalance(data.userBalance);
      }
    };

    billingService.onInsufficientFunds = balance => {
      setWalletBalance(balance);
      setShowInsufficientFundsModal(true);
      showNotification('Low wallet balance! Call may end soon.', 'warning');
    };

    billingService.onBillingTerminated = data => {
      setBillingActive(false);
      showNotification(
        data.message || 'Call ended due to insufficient funds',
        'error',
      );
      handleEndConsultation();
    };
  };
  const setupWebRTCCallbacks = () => {
    console.log('🔧 Setting up WebRTC callbacks...');
    
    webrtcService.onLocalStream = stream => {
      setLocalStream(stream);
    };

    webrtcService.onRemoteStream = stream => {
      console.log('🎥 UI: Remote stream callback triggered:', {
        hasStream: !!stream,
        streamId: stream?.id,
        videoTracks: stream?.getVideoTracks().length,
        audioTracks: stream?.getAudioTracks().length,
        active: stream?.active,
      });
      
      // CRITICAL FIX: Always update state even if stream looks the same
      setRemoteStream(stream);
      
      // CRITICAL FIX: Force re-render by creating a new stream reference if needed
      if (stream) {
        // Log video track status
        const videoTracks = stream.getVideoTracks();
        videoTracks.forEach((track, index) => {
          console.log(`🎥 UI: Remote video track ${index}:`, {
            id: track.id,
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
          });
        });
      }
    };

    webrtcService.onConnectionStateChange = state => {
      console.log('📞 MOBILE UI: WebRTC connection state changed to:', state);
      setConnectionState(state);

      if (state === 'connecting') {
        console.log('📞 MOBILE UI: Setting connecting state');
        setIsConnecting(true);
        showNotification('Connecting to call...', 'info');
      } else if (state === 'connected') {
        console.log('📞 MOBILE UI: Call connected - updating UI state');
        setIsConnecting(false);
        setShowCallControls(true);
        showNotification('Call connected!', 'success');

        // Track that both sides are now connected for rating purposes
        setClientAccepted(true);
        setProviderAccepted(true);

        // Set call start time when connection is established (if not already set)
        if (!callStartTime) {
          setCallStartTime(Date.now());
        }

        // Start call timer when connection is established
        startCallTimer();

        // START BILLING WHEN CALL IS CONNECTED (not when initiated)
        if (perMinuteRate > 0 && !billingActive) {
          startBillingWhenConnected();
        }
      } else if (state === 'disconnected') {
        console.log('📞 MOBILE UI: Call disconnected');
        setShowCallControls(false);
        setIsConnecting(false);
        showNotification('Call disconnected', 'warning');

        // Check if call was established and should show rating
        const callDuration = callStartTime ? Date.now() - callStartTime : 0;
        const wasConnected = state === 'connected' || connectionState === 'connected';
        
        // Show rating if call was connected (no minimum duration for connected calls)
        const callWasEstablished = wasConnected || 
          ((clientAccepted || providerAccepted) && callDuration > 5000);

        console.log('📞 MOBILE: Call disconnected - rating decision:', {
          callDuration,
          callWasEstablished,
          activeConsultationId,
          willShowRating: callWasEstablished && activeConsultationId,
        });

        // If call was established, show rating option after a delay
        if (callWasEstablished && activeConsultationId) {
          setTimeout(() => {
            setCallEndedData({
              title: 'Call Disconnected',
              message: 'The call was disconnected',
              showRatingButton: true,
            });
            setShowCallEndedModal(true);
          }, 2000); // Wait 2 seconds to see if it reconnects
        }
      } else if (state === 'failed') {
        console.log('📞 MOBILE UI: Call failed');
        setShowCallControls(false);
        setIsConnecting(false);
        showNotification('Call failed to connect', 'error');

        // CLEAR CONNECTION TIMEOUT - Call failed
        if (connectionTimeoutRef.current) {
          console.log('📞 MOBILE: Call failed - clearing connection timeout');
          clearTimeout(connectionTimeoutRef.current);
          connectionTimeoutRef.current = null;
        }

        // Check if call was established and should show rating
        const callDuration = callStartTime ? Date.now() - callStartTime : 0;
        const wasConnected = connectionState === 'connected';
        
        // Show rating if call was connected (no minimum duration for connected calls)
        const callWasEstablished = wasConnected || 
          ((clientAccepted || providerAccepted) && callDuration > 5000);

        console.log('📞 MOBILE: Call failed - rating decision:', {
          callDuration,
          callWasEstablished,
          activeConsultationId,
          willShowRating: callWasEstablished && activeConsultationId,
        });

        // If call was established, show rating option
        if (callWasEstablished && activeConsultationId) {
          setTimeout(() => {
            setCallEndedData({
              title: 'Call Failed',
              message: 'The call connection failed',
              showRatingButton: true,
            });
            setShowCallEndedModal(true);
          }, 1000);
        }
      }
    };

    webrtcService.onIceConnectionStateChange = state => {
      console.log('🧊 MOBILE UI: ICE connection state changed to:', state);
      setIceConnectionState(state);
    };

    webrtcService.onCallTimer = elapsed => {
      setTimeElapsed(elapsed);
    };

    webrtcService.onNotification = (message, type = 'info') => {
      showNotification(message, type);
    };

    webrtcService.onError = error => {
      console.error('📞 MOBILE UI: WebRTC error:', error);
      setIsConnecting(false);
      showNotification('Call connection error', 'error');
    };

    webrtcService.onVideoUpgradeRequest = data => {
      console.log('📹 MOBILE UI: Video upgrade request received in callback:', data);
      console.log('📹 MOBILE UI: Setting modal state...');
      setVideoUpgradeRequestData(data);
      setShowVideoUpgradeModal(true);
      console.log('📹 MOBILE UI: Modal state set to true');
    };
    
    console.log('✅ WebRTC callbacks setup complete');
  };
  // Initialize WebRTC like web app
  const initializeWebRTC = async (consultationIdOverride = null) => {
    try {
      // Check if WebRTC is available
      if (!webrtcService.isWebRTCAvailable()) {
        showNotification('Video calls not supported on this device', 'warning');
        setCallMode('chat');
        // Fallback to chat mode
        return;
      }

      // Use provided consultation ID or fall back to activeConsultationId
      const consultationIdToUse =
        consultationIdOverride || activeConsultationId;
      // Make sure we have a consultation ID before initializing WebRTC
      if (!consultationIdToUse) {
        showNotification('Waiting for consultation to be ready...', 'info');
        return;
      }

      // Prevent duplicate initialization
      if (webrtcService.peerConnection) {
        return;
      }

      // CRITICAL FIX: Verify permissions before initializing
      console.log('🔐 Verifying permissions before WebRTC initialization...');
      const hasPermissions = await webrtcService.checkPermissions(callMode);
      if (!hasPermissions) {
        console.log('🔐 Permissions not granted, requesting now...');
        const granted = await webrtcService.requestPermissions(callMode);
        if (!granted) {
          showNotification(
            'Camera/microphone permissions required. Please enable in app settings.',
            'error',
          );
          return;
        }
      }
      console.log('✅ Permissions verified - proceeding with WebRTC initialization');

      // Don't set connecting if already connected
      if (connectionState !== 'connected') {
        setIsConnecting(true);
      }

      // START CONNECTION TIMEOUT - 2 MINUTES (increased for first-time app opens)
      console.log('📞 MOBILE: Starting 2-minute connection timeout...');
      connectionTimeoutRef.current = setTimeout(() => {
        if (connectionState !== 'connected' && isConnecting) {
          console.log('⏰ MOBILE: Call connection timeout after 2 minutes');

          // Clear connecting state
          setIsConnecting(false);

          // Show timeout notification
          showNotification(
            'Call connection timeout - unable to connect within 2 minutes',
            'error',
          );

          // End the call
          handleEndConsultation();

          // Navigate back after showing message
          setTimeout(() => {
            navigation.reset({
              index: 0,
              routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
            });
          }, 2000);
        }
      }, 120000); // 2 minutes timeout (increased from 1 minute)

      // CRITICAL FIX: Determine correct role based on call direction
      // For incoming calls (web-to-mobile), mobile should be answerer (isInitiator = false)
      // For outgoing calls (mobile-to-web), mobile should be initiator (isInitiator = true)
      const isProviderRole = isProvider || currentUser?.isServiceProvider || false;

      let shouldBeInitiator;
      if (isIncomingCall) {
        // For incoming calls, mobile is always the answerer regardless of role
        shouldBeInitiator = false;
        console.log('📞 MOBILE: Incoming call - acting as ANSWERER (will wait for offer)');
      } else {
        // For outgoing calls, CLIENT is always initiator, PROVIDER is always answerer
        shouldBeInitiator = !isProviderRole; // Client initiates, provider answers
        console.log(
          `📞 MOBILE: Outgoing call - acting as ${
            shouldBeInitiator ? 'INITIATOR (will create offer)' : 'ANSWERER (will wait for offer)'
          }`,
        );
      }

      await webrtcService.initialize(
        consultationIdToUse,
        callMode,
        shouldBeInitiator, // Use corrected initiator role
      );
      // Show call controls after successful initialization
      if (callMode !== 'chat') {
        setShowCallControls(true);
      }

      setIsConnecting(false);
    } catch (error) {
      setIsConnecting(false);

      if (error.message.includes('WebRTC not available')) {
        setCallMode('chat');
        // Fallback to chat mode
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
    const currentUserId = userId;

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
  const handleMessageStatus = statusData => {};
  // Send message like web app
  const sendMessage = async () => {
    if (!messageText.trim()) return;

    const messageTextTrimmed = messageText.trim();
    // Check if we need to create a consultation first (like web app)
    let consultationIdToUse = activeConsultationId;

    if (!consultationIdToUse && isDirectChat) {
      try {
        const newConsultationId = await createConsultation();
        consultationIdToUse = newConsultationId;
        setActiveConsultationId(newConsultationId);
        // Join the new consultation room
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:join', {
            consultationId: consultationIdToUse,
            userId: userId,
          });
        }
      } catch (error) {
        Alert.alert(t('common.error'), t('consultation.failedToStartConversation'));
        return;
      }
    }

    // Add message to local state immediately (optimistic update)
    const tempId = `temp_${Date.now()}`;
    const tempMessage = {
      _id: tempId,
      message: messageTextTrimmed,
      sender: {
        _id: userId,
        name: userName || 'You',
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
          userId: userId,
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
          userId: userId,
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
      const isProviderRole = isProvider || currentUser?.isServiceProvider;

      // Track that the current user started/accepted the call
      if (isProviderRole) {
        setProviderAccepted(true);
        console.log('📞 MOBILE PROVIDER: Accepting call');
      } else {
        setClientAccepted(true);
        console.log('📞 MOBILE CLIENT: Starting call');
      }

      // Set call start time when starting (if not already set)
      if (!callStartTime) {
        setCallStartTime(Date.now());
      }

      // Check wallet balance first for paid calls (clients only)
      if (callMode !== 'chat' && perMinuteRate > 0 && !isProviderRole) {
        const canAfford = await checkWalletBalance();
        if (!canAfford) {
          return;
        }
      }

      // Don't set connecting if already connected
      if (connectionState !== 'connected') {
        setIsConnecting(true);
      }

      // Initialize WebRTC if not already done
      if (!webrtcService.peerConnection) {
        await initializeWebRTC(activeConsultationId);
      }

      // Check if we have an active consultation ID
      if (!activeConsultationId) {
        showNotification(
          'Failed to start call - no consultation found',
          'error',
        );
        setIsConnecting(false);
        return;
      }

      const socket = chatSocketService.getSocket();
      if (!socket || !socket.connected) {
        throw new Error('Socket not connected');
      }

      if (isProviderRole) {
        // PROVIDER: Accept the incoming call
        console.log('📞 MOBILE PROVIDER: Sending call acceptance...');

        // CRITICAL FIX: Initialize WebRTC BEFORE sending acceptance
        // This ensures provider is ready to receive offer from client
        if (!webrtcService.peerConnection) {
          console.log('📞 MOBILE PROVIDER: Initializing WebRTC before accepting...');
          webrtcService.callAccepted = true; // Provider accepted, allow WebRTC
          await initializeWebRTC(activeConsultationId);
          console.log('✅ MOBILE PROVIDER: WebRTC initialized, ready to receive offer');
        }

        socket.emit('consultation:call-accepted', {
          consultationId: activeConsultationId,
          acceptedBy: userId,
          acceptedByName: userName || 'Provider',
        });

        // Provider waits for client to create offer
        showNotification(
          'Call accepted! Waiting for client to connect...',
          'success',
        );
        setIsConnecting(false); // Provider doesn't need to stay in connecting state
      } else {
        // CLIENT: Send call notification and create offer
        console.log('📞 MOBILE CLIENT: Sending call notification...');

        socket.emit('consultation:call-request', {
          consultationId: activeConsultationId,
          type: callMode,
          from: userId,
          fromName: userName || 'User',
          to: providerId,
          clientName: userName || 'User',
          clientPhoto: currentUser?.photo || null,
          amount: perMinuteRate || 0,
          isFirstMinuteFree: false,
          isFree: perMinuteRate === 0,
          timestamp: new Date().toISOString(),
          source: 'mobile-client',
        });

        showNotification('Calling... Waiting for provider to accept', 'info');

        // DON'T start billing here - only start when call is connected
        // Store billing info for later use when call connects
        if (callMode !== 'chat' && perMinuteRate > 0 && providerId) {
          console.log('💰 MOBILE: Preparing billing for when call connects', {
            providerId,
            callMode,
            perMinuteRate,
          });

          // Store billing info but don't start billing yet
          setBillingConsultationId(null); // Will be set when billing actually starts
          setPerMinuteRate(perMinuteRate);
          setBillingActive(false); // Will be set to true when billing starts
        }

        // Client will create offer when provider accepts (handled in consultation:call-accepted event)
      }
    } catch (error) {
      console.error('❌ Error in handleStartCall:', error);
      setIsConnecting(false);
      showNotification('Failed to start call', 'error');
    }
  };

  // Start billing when call is connected (not when initiated)
  const startBillingWhenConnected = async () => {
    try {
      console.log('💰 MOBILE: Starting billing now that call is connected');

      const providerId =
        route.params?.providerId || currentConsultation?.provider?._id;
      const callMode = route.params?.mode || 'video';

      if (!providerId) {
        console.error('❌ No provider ID available for billing');
        return;
      }

      const billingResponse = await billingService.startBillingConsultation(
        providerId,
        callMode,
      );

      if (billingResponse.success) {
        setBillingConsultationId(billingResponse.data.consultationId);
        setPerMinuteRate(billingResponse.data.ratePerMinute);
        setBillingActive(true);
        setBillingStartTime(Date.now());

        // Setup billing socket listeners
        const socket = chatSocketService.getSocket();
        if (socket) {
          billingService.setupSocketListeners(socket);
        }

        showNotification(
          '💰 Billing started! You will be charged per minute.',
          'success',
        );

        console.log(
          '✅ MOBILE: Billing started successfully when call connected',
        );
      }
    } catch (error) {
      console.error('❌ Error starting billing when connected:', error);

      if (error.affordabilityData) {
        setWalletBalance(error.affordabilityData.userWallet || 0);
        setShowInsufficientFundsModal(true);
      }

      showNotification('Failed to start billing', 'error');
    }
  };

  // Accept/Decline call functions removed - handled by global IncomingCallProvider
  // These functions are now handled by IncomingCallProvider which shows the global modal

  // Handle call ended modal close
  const handleCallEndedModalClose = () => {
    console.log('🔔 MOBILE: CallEndedModal Close button clicked');
    console.log('🔔 MOBILE: callEndedData:', callEndedData);
    console.log('🔔 MOBILE: activeConsultationId:', activeConsultationId);
    
    setShowCallEndedModal(false);
    
    // Navigate based on whether rating is needed
    if (callEndedData.showRatingButton && activeConsultationId) {
      console.log('✅ MOBILE: Should show rating screen - preparing navigation...');
      
      // Navigate to rating screen
      setTimeout(() => {
        // Determine who is being rated based on current user role
        const participantName = isProvider 
          ? (clientName || currentConsultation?.client?.name || 'Client')
          : (providerName || currentConsultation?.provider?.name || 'Provider');
        
        const participantPhoto = isProvider
          ? (currentConsultation?.client?.photo || route.params?.clientPhoto)
          : (currentConsultation?.provider?.photo || route.params?.providerPhoto);
        
        const participantId = isProvider
          ? (currentConsultation?.client?._id || currentConsultation?.client?.id)
          : (currentConsultation?.provider?._id || currentConsultation?.provider?.id || providerId);

        console.log('📊 MOBILE: Navigating to rating screen from modal close:', {
          isProvider,
          participantName,
          participantId,
          consultationId: activeConsultationId,
          callMode,
        });

        try {
          navigation.navigate('RatingScreen', {
            consultationId: activeConsultationId,
            participantName,
            participantPhoto,
            participantId,
            consultationType: callMode,
            isProvider, // Pass role so rating screen knows who is rating
          });
          console.log('✅ MOBILE: Navigation to RatingScreen called successfully');
        } catch (error) {
          console.error('❌ MOBILE: Error navigating to RatingScreen:', error);
        }
      }, 300);
    } else {
      console.log('❌ MOBILE: Not showing rating - navigating to search screen');
      console.log('   Reason:', {
        showRatingButton: callEndedData.showRatingButton,
        hasConsultationId: !!activeConsultationId,
      });
      
      // Navigate to search screen for short calls or when no rating needed
      setTimeout(() => {
        navigation.reset({
          index: 0,
          routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
        });
      }, 500);
    }
  };

  // Handle rate consultation from modal
  const handleRateConsultation = () => {
    console.log('⭐ MOBILE: Rate Consultation button clicked');
    console.log('⭐ MOBILE: activeConsultationId:', activeConsultationId);
    
    setShowCallEndedModal(false);
    
    setTimeout(() => {
      // Determine who is being rated based on current user role
      const participantName = isProvider 
        ? (clientName || currentConsultation?.client?.name || 'Client')
        : (providerName || currentConsultation?.provider?.name || 'Provider');
      
      const participantPhoto = isProvider
        ? (currentConsultation?.client?.photo || route.params?.clientPhoto)
        : (currentConsultation?.provider?.photo || route.params?.providerPhoto);
      
      const participantId = isProvider
        ? (currentConsultation?.client?._id || currentConsultation?.client?.id)
        : (currentConsultation?.provider?._id || currentConsultation?.provider?.id || providerId);

      console.log('📊 MOBILE: Navigating to rating screen from Rate button:', {
        isProvider,
        participantName,
        participantId,
        consultationId: activeConsultationId,
        callMode,
      });

      try {
        navigation.navigate('RatingScreen', {
          consultationId: activeConsultationId,
          participantName,
          participantPhoto,
          participantId,
          consultationType: callMode,
          isProvider, // Pass role so rating screen knows who is rating
        });
        console.log('✅ MOBILE: Navigation to RatingScreen called successfully');
      } catch (error) {
        console.error('❌ MOBILE: Error navigating to RatingScreen:', error);
      }
    }, 300);
  };

  // End consultation like web app
  const handleEndConsultation = async () => {
    try {
      // IMPORTANT: Capture these values BEFORE cleanup
      const wasClientAccepted = clientAccepted;
      const wasProviderAccepted = providerAccepted;
      const wasCallStartTime = callStartTime;
      const wasConnectionState = connectionState;
      
      console.log('📞 MOBILE: Ending consultation...', {
        activeConsultationId,
        callStartTime: wasCallStartTime,
        clientAccepted: wasClientAccepted,
        providerAccepted: wasProviderAccepted,
        connectionState: wasConnectionState,
      });

      // 💰 REFRESH WALLET BALANCE when ending call
      console.log('💰 Refreshing wallet balance after ending call...');
      dispatch(getWalletBalance());

      // Check if call was established and should show rating
      const callDuration = wasCallStartTime ? Date.now() - wasCallStartTime : 0;
      const wasConnected = wasConnectionState === 'connected';
      
      // Show rating if call was connected (no minimum duration required for connected calls)
      // OR if call was accepted and lasted > 5 seconds
      const callWasEstablished = wasConnected || 
        ((wasClientAccepted || wasProviderAccepted) && callDuration > 5000);

      console.log('📞 MOBILE: Call duration and rating decision:', {
        callDuration,
        callDurationSeconds: Math.floor(callDuration / 1000),
        wasClientAccepted,
        wasProviderAccepted,
        wasConnected,
        callWasEstablished,
        willShowRating: callWasEstablished && activeConsultationId,
      });

      // Check if call is still in ringing phase (not answered yet)
      const isStillRinging = !wasClientAccepted && !wasProviderAccepted && wasConnectionState === 'new';

      if (isStillRinging && activeConsultationId) {
        // Call is still ringing - emit cancel event instead of end
        console.log('📞 MOBILE: Call still ringing, sending cancel event...');
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('consultation:cancel', {
            consultationId: activeConsultationId,
          });
        }
      } else {
        // CRITICAL: End consultation via WebRTC service first to emit consultation:end event
        // This ensures both sides are notified that the call has ended
        if (webrtcService.consultationId && wasConnectionState !== 'new') {
          console.log('📞 MOBILE: Ending consultation via WebRTC service...');
          // CRITICAL FIX: Await the endConsultation call to ensure billing API is called
          await webrtcService.endConsultation();
          console.log('✅ MOBILE: WebRTC endConsultation completed (billing processed)');
        }

        // Then end via Redux action for local state management
        if (activeConsultationId) {
          console.log('📞 MOBILE: Ending consultation via Redux action...');
          await dispatch(endConsultation(activeConsultationId));
        }
      }

      // Cleanup local resources
      cleanup();

      // Show rating screen for established calls, otherwise navigate to SearchScreen
      if (callWasEstablished && activeConsultationId) {
        console.log('📞 MOBILE: ✅ SHOWING RATING SCREEN - Call was established');
        
        // Determine who is being rated based on current user role
        const participantName = isProvider 
          ? (clientName || currentConsultation?.client?.name || 'Client')
          : (providerName || currentConsultation?.provider?.name || 'Provider');
        
        const participantPhoto = isProvider
          ? (currentConsultation?.client?.photo || route.params?.clientPhoto)
          : (currentConsultation?.provider?.photo || route.params?.providerPhoto);
        
        const participantId = isProvider
          ? (currentConsultation?.client?._id || currentConsultation?.client?.id)
          : (currentConsultation?.provider?._id || currentConsultation?.provider?.id || providerId);

        setTimeout(() => {
          navigation.navigate('RatingScreen', {
            consultationId: activeConsultationId,
            participantName,
            participantPhoto,
            participantId,
            consultationType: mode,
            isProvider, // Pass role so rating screen knows who is rating
          });
        }, 500);
      } else {
        // Navigate directly to SearchScreen for short calls
        console.log('📞 MOBILE: ❌ NOT showing rating - Call was too short or not established', {
          callDuration,
          callDurationSeconds: Math.floor(callDuration / 1000),
          wasClientAccepted,
          wasProviderAccepted,
          wasConnected,
        });
        // Use reset to SearchScreen instead of navigate to avoid navigation errors
        navigation.reset({
          index: 0,
          routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
        });
      }
    } catch (error) {
      console.error('❌ Error ending consultation:', error);
      Alert.alert(t('common.error'), t('consultation.failedToEnd'));
      // Navigate to SearchScreen even on error
      navigation.reset({
        index: 0,
        routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
      });
    }
  };
  // Request video upgrade (sends request to other party)
  const handleUpgradeToVideo = async () => {
    try {
      const success = await webrtcService.requestVideoUpgrade();
      if (success) {
        showNotification('Video upgrade request sent', 'info');
      }
    } catch (error) {
      showNotification('Failed to send video upgrade request', 'error');
    }
  };

  // Handle video upgrade acceptance
  const handleAcceptVideoUpgrade = async () => {
    try {
      setShowVideoUpgradeModal(false);
      const success = await webrtcService.acceptVideoUpgrade();
      if (success) {
        setCallMode('video');
        showNotification('Video call started!', 'success');
      }
    } catch (error) {
      showNotification('Failed to accept video upgrade', 'error');
    }
  };

  // Handle video upgrade rejection
  const handleRejectVideoUpgrade = async () => {
    try {
      setShowVideoUpgradeModal(false);
      await webrtcService.rejectVideoUpgrade();
      showNotification('Video upgrade declined', 'info');
    } catch (error) {
      console.error('Error rejecting video upgrade:', error);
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

    const startTime = Date.now();

    callTimerRef.current = setInterval(() => {
      const elapsed = Math.floor((Date.now() - startTime) / 1000);
      setTimeElapsed(elapsed);
      // Log every 10 seconds to avoid spam
      if (elapsed % 10 === 0) {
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
        Alert.alert(t('consultation.lowBalance'), t('consultation.lowBalanceMessage'), [
          { text: t('common.ok') },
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
    if (billingIntervalRef.current) {
      clearInterval(billingIntervalRef.current);
    }

    if (callTimerRef.current) {
      clearInterval(callTimerRef.current);
    }

    if (typingTimeoutRef.current) {
      clearTimeout(typingTimeoutRef.current);
    }

    // CLEANUP CONNECTION TIMEOUT
    if (connectionTimeoutRef.current) {
      console.log('📞 MOBILE: Cleaning up connection timeout');
      clearTimeout(connectionTimeoutRef.current);
      connectionTimeoutRef.current = null;
    }

    // Cleanup billing service
    billingService.cleanup();

    // CRITICAL: Reset WebRTC service completely for next call
    console.log('🔄 Resetting WebRTC service for next call...');
    webrtcService.reset();

    const socket = chatSocketService.getSocket();
    if (socket && activeConsultationId) {
      socket.emit('consultation:leave', activeConsultationId);
      // Remove video upgrade listener
      socket.off('consultation:video-upgrade-request');
    }

    // Don't disconnect socket here - let it stay connected for next call
    // chatSocketService.disconnect();
  };
  // Render message like web app
  const renderMessage = ({ item, index }) => {
    const senderId = item.sender?._id || item.sender;
    const currentUserId = userId;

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
                t('consultation.endCall'),
                t('consultation.confirmEndCall'),
                [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'End Call', onPress: handleEndConsultation },
                ],
              );
            } else {
              navigation.reset({
                index: 0,
                routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
              });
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
              {partnerPhoto ? (
                <Image
                  source={{ uri: fixImageUrl(partnerPhoto) }}
                  style={styles.avatarPlaceholder}
                />
              ) : (
                <View style={styles.avatarPlaceholder}>
                  <Text style={styles.avatarText}>
                    {(providerName || clientName || 'P').charAt(0).toUpperCase()}
                  </Text>
                </View>
              )}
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
              <Text style={styles.selfLabelText}>{t('consultation.you')}</Text>
            </View>

            {/* Video off state */}
            {isVideoOff && (
              <View style={styles.localVideoOffState}>
                <VectorIcon
                  name="videocam-off"
                  size={20}
                  color={COLORS.surface}
                />
                <Text style={styles.videoOffText}>{t('consultation.cameraOff')}</Text>
              </View>
            )}
          </View>
        )}

        {/* Connection status overlay */}
        {isConnecting && (
          <View style={styles.connectionOverlay}>
            <ActivityIndicator size="large" color={COLORS.surface} />
            <Text style={styles.connectionText}>{t('consultation.connecting')}...</Text>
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
      showNotification('Failed to switch camera', 'error');
    }
  };
  // Render call controls - Beautiful, standardized design
  const renderCallControls = () => {
    if (callMode === 'chat') return null;

    const webrtcAvailable = webrtcService.isWebRTCAvailable();
    const isProviderRole = isProvider || currentUser?.isServiceProvider || false;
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
      !isProviderRole &&
      connectionState === 'new' &&
      !isConnecting &&
      activeConsultationId;

    const canStartCall =
      isProviderRole &&
      connectionState === 'new' &&
      !isConnecting &&
      activeConsultationId;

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
              onPress={() =>
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
                })
              }
            >
              <VectorIcon name="call-end" size={24} color={COLORS.surface} />
              <Text style={styles.cancelCallText}>{t('consultation.cancelCall')}</Text>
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
                <Text style={styles.controlButtonText}>{t('consultation.startCall')}</Text>
              </>
            )}
          </TouchableOpacity>
        )}

        {/* Connection status when initializing */}
        {isCallConnecting && !canStartCall && (
          <View style={styles.connectionStatusContainer}>
            <ActivityIndicator size="small" color={COLORS.primary} />
            <Text style={styles.connectionStatusText}>
              {connectionState === 'connecting'
                ? 'Connecting...'
                : 'Initializing call...'}
            </Text>
          </View>
        )}

        {/* Active call controls - Beautiful design matching web app */}
        {(isCallActive || isCallConnecting) && (
          <View style={styles.activeCallControls}>
            {/* Video Toggle (video calls only) - matches web app */}
            {callMode === 'video' && (
              <TouchableOpacity
                style={[
                  styles.callControlButton,
                  styles.videoButton,
                  isVideoOff && styles.callControlButtonInactive,
                ]}
                onPress={toggleVideo}
              >
                <VectorIcon
                  name={isVideoOff ? 'videocam-off' : 'videocam'}
                  size={24}
                  color={COLORS.surface}
                />
                <Text style={styles.controlButtonLabel}>{t('consultation.video')}</Text>
              </TouchableOpacity>
            )}

            {/* Audio/Mic Toggle - matches web app */}
            <TouchableOpacity
              style={[
                styles.callControlButton,
                styles.micButton,
                isMuted && styles.callControlButtonInactive,
              ]}
              onPress={toggleMute}
            >
              <VectorIcon
                name={isMuted ? 'mic-off' : 'mic'}
                size={24}
                color={COLORS.surface}
              />
              <Text style={styles.controlButtonLabel}>{t('consultation.mic')}</Text>
            </TouchableOpacity>

            {/* Video Upgrade Button (audio calls only) - matches web app */}
            {callMode === 'audio' && connectionState === 'connected' && (
              <TouchableOpacity
                style={[
                  styles.callControlButton,
                  styles.upgradeButton,
                ]}
                onPress={handleUpgradeToVideo}
              >
                <VectorIcon
                  name="videocam"
                  size={24}
                  color={COLORS.surface}
                />
                <Text style={styles.controlButtonLabel}>{t('consultation.upgradeToVideo')}</Text>
              </TouchableOpacity>
            )}

            {/* Chat Toggle (show message count if messages exist) - matches web app */}
            {messages.length > 0 && (
              <TouchableOpacity
                style={[
                  styles.callControlButton,
                  styles.chatButton,
                  showMinimizedChat && styles.callControlButtonActive,
                ]}
                onPress={() => setShowMinimizedChat(!showMinimizedChat)}
              >
                <VectorIcon
                  name="chatbubble"
                  size={22}
                  color={COLORS.surface}
                />
                <Text style={styles.controlButtonLabel}>{t('consultation.chat')}</Text>
                {messages.length > 0 && (
                  <View style={styles.chatBadge}>
                    <Text style={styles.chatBadgeText}>
                      {messages.length > 99 ? '99+' : messages.length}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

            {/* Camera Flip (video calls only) - additional mobile feature */}
            {callMode === 'video' && !isVideoOff && (
              <TouchableOpacity
                style={[styles.callControlButton, styles.flipButton]}
                onPress={handleFlipCamera}
              >
                <VectorIcon name="refresh" size={20} color={COLORS.surface} />
                <Text style={styles.controlButtonLabel}>{t('consultation.flip')}</Text>
              </TouchableOpacity>
            )}

            {/* End Call Button - Prominent red design matching web app */}
            <TouchableOpacity
              style={[styles.callControlButton, styles.endCallButton]}
              onPress={handleEndConsultation}
            >
              <VectorIcon name="call-end" size={24} color={COLORS.surface} />
              <Text style={styles.controlButtonLabel}>{t('consultation.end')}</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* No consultation ID warning */}
        {!activeConsultationId &&
          (isProvider || currentUser?.isServiceProvider) &&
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
            <Text style={styles.typingText}>{t('consultation.partnerTyping')}</Text>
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
            <Text style={styles.closeChatText}>{t('consultation.closeChat')}</Text>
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
          <Text style={styles.modalTitle}>{t('consultation.consultationEnded')}</Text>
          <Text style={styles.modalMessage}>
            {t('consultation.thankYouMessage')}
          </Text>

          {(timeElapsed > 0 || currentCost > 0) && (
            <View style={styles.summaryContainer}>
              <View style={styles.summaryRow}>
                <Text style={styles.summaryLabel}>{t('consultation.duration')}:</Text>
                <Text style={styles.summaryValue}>
                  {formatTime(timeElapsed)}
                </Text>
              </View>
              {currentCost > 0 && (
                <View style={styles.summaryRow}>
                  <Text style={styles.summaryLabel}>{t('consultation.totalCost')}:</Text>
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
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
                });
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
          <Text style={styles.modalTitle}>{t('consultation.insufficientBalance')}</Text>
          <Text style={styles.modalSubtitle}>
            {t('consultation.insufficientBalanceMessage', { rate: perMinuteRate })}
          </Text>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>{t('consultation.currentBalance')}:</Text>
            <Text style={styles.balanceAmount}>₹{walletBalance}</Text>
          </View>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>{t('consultation.required')}:</Text>
            <Text style={styles.balanceAmount}>₹{perMinuteRate}</Text>
          </View>

          <View style={styles.balanceInfo}>
            <Text style={styles.balanceLabel}>{t('consultation.maxTalkTime')}:</Text>
            <Text style={styles.balanceAmount}>{maxCallTime} {t('consultation.minutes')}</Text>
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
              <Text style={styles.addMoneyButtonText}>{t('consultation.addMoney')}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.modalButton, styles.cancelButton]}
              onPress={() => {
                setShowInsufficientFundsModal(false);
                navigation.reset({
                  index: 0,
                  routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
                });
              }}
            >
              <Text style={styles.cancelButtonText}>{t('common.cancel')}</Text>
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

        {/* Audio call interface - Enhanced beautiful UI */}
        {callMode === 'audio' && (
          <View style={styles.audioCallContainer}>
            {/* Animated Background Circles */}
            <View style={styles.audioCallBackground}>
              <View style={[styles.pulseCircle, styles.pulseCircle1]} />
              <View style={[styles.pulseCircle, styles.pulseCircle2]} />
              <View style={[styles.pulseCircle, styles.pulseCircle3]} />
            </View>

            {/* Main Content */}
            <View style={styles.audioCallContent}>
              {/* Avatar Section */}
              <View style={styles.audioAvatarContainer}>
                {partnerPhoto ? (
                  <Image
                    source={{ uri: fixImageUrl(partnerPhoto) }}
                    style={styles.audioAvatar}
                  />
                ) : (
                  <View style={styles.audioAvatar}>
                    <Text style={styles.audioAvatarText}>
                      {(providerName || clientName || 'P').charAt(0).toUpperCase()}
                    </Text>
                  </View>
                )}
                {/* Status Indicator */}
                <View style={[
                  styles.audioStatusIndicator,
                  connectionState === 'connected' && styles.audioStatusConnected
                ]} />
              </View>

              {/* Name and Status */}
              <Text style={styles.audioCallName}>
                {providerName || clientName || 'Partner'}
              </Text>
              <Text style={styles.audioCallStatus}>
                {connectionState === 'connected' ? (
                  <>
                    <VectorIcon name="checkmark-circle" size={16} color="#10B981" />
                    {' Connected'}
                  </>
                ) : connectionState === 'connecting' ? (
                  <>
                    <VectorIcon name="sync" size={16} color="#F59E0B" />
                    {' Connecting...'}
                  </>
                ) : (
                  <>
                    <VectorIcon name="time" size={16} color="#9CA3AF" />
                    {' Waiting...'}
                  </>
                )}
              </Text>

              {/* Call Duration */}
              {connectionState === 'connected' && (
                <View style={styles.audioCallDuration}>
                  <VectorIcon name="time" size={20} color="rgba(255, 255, 255, 0.9)" />
                  <Text style={styles.audioDurationText}>
                    {formatTime(timeElapsed)}
                  </Text>
                </View>
              )}

              {/* Billing Info */}
              {billingActive && perMinuteRate > 0 && (
                <View style={styles.audioBillingInfo}>
                  <View style={styles.audioBillingCard}>
                    <VectorIcon name="wallet" size={18} color="#10B981" />
                    <Text style={styles.audioBillingText}>
                      ₹{totalBilled.toFixed(2)} • {minutesBilled} min
                    </Text>
                  </View>
                  <Text style={styles.audioBillingRate}>
                    ₹{perMinuteRate}/min
                  </Text>
                </View>
              )}

              {/* Audio Wave Animation (when connected) */}
              {connectionState === 'connected' && (
                <View style={styles.audioWaveContainer}>
                  <View style={[styles.audioWaveBar, styles.audioWaveBar1]} />
                  <View style={[styles.audioWaveBar, styles.audioWaveBar2]} />
                  <View style={[styles.audioWaveBar, styles.audioWaveBar3]} />
                  <View style={[styles.audioWaveBar, styles.audioWaveBar4]} />
                  <View style={[styles.audioWaveBar, styles.audioWaveBar5]} />
                </View>
              )}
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

      {/* Call Ended Modal */}
      <CallEndedModal
        visible={showCallEndedModal}
        onClose={handleCallEndedModalClose}
        title={callEndedData.title}
        message={callEndedData.message}
        showRatingButton={callEndedData.showRatingButton}
        showAddMoneyButton={callEndedData.showAddMoneyButton}
        onRateConsultation={handleRateConsultation}
        onAddMoney={() => {
          setShowCallEndedModal(false);
          cleanup();
          // Navigate to wallet screen
          if (isGuest) {
            navigation.navigate('GuestWallet');
          } else {
            navigation.navigate('Wallet');
          }
        }}
      />

      {/* Call Cut Modal */}
      <CallCutModal
        visible={showCallCutModal}
        cancelledByName={callCutData?.cancelledByName}
        cancelledByRole={callCutData?.cancelledByRole}
        reason={callCutData?.reason}
        onClose={() => {
          setShowCallCutModal(false);
          setCallCutData(null);
          cleanup();
          navigation.reset({
            index: 0,
            routes: [{ name: 'Tabs', params: { screen: 'Search' } }],
          });
        }}
      />

      {/* Video Upgrade Modal - Always rendered at root level */}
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
    backgroundColor: '#1BB4AD', // Gradient-like background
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
    backgroundColor: '#1E293B', // Dark gradient background
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    overflow: 'hidden',
  },
  audioCallBackground: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    justifyContent: 'center',
    alignItems: 'center',
  },
  pulseCircle: {
    position: 'absolute',
    borderRadius: 9999,
    backgroundColor: 'rgba(59, 130, 246, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(59, 130, 246, 0.2)',
  },
  pulseCircle1: {
    width: 300,
    height: 300,
  },
  pulseCircle2: {
    width: 400,
    height: 400,
  },
  pulseCircle3: {
    width: 500,
    height: 500,
  },
  audioCallContent: {
    alignItems: 'center',
    zIndex: 1,
  },
  audioAvatarContainer: {
    position: 'relative',
    marginBottom: SPACING.xl,
  },
  audioAvatar: {
    width: 140,
    height: 140,
    borderRadius: 70,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 4,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    elevation: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
  },
  audioAvatarText: {
    fontSize: 56,
    fontWeight: 'bold',
    color: '#FFFFFF',
  },
  audioStatusIndicator: {
    position: 'absolute',
    bottom: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#9CA3AF',
    borderWidth: 3,
    borderColor: '#1E293B',
  },
  audioStatusConnected: {
    backgroundColor: '#10B981',
  },
  audioCallName: {
    fontSize: FONT_SIZES.xxl,
    fontWeight: 'bold',
    color: '#FFFFFF',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  audioCallStatus: {
    fontSize: FONT_SIZES.md,
    color: 'rgba(255, 255, 255, 0.8)',
    marginBottom: SPACING.lg,
    flexDirection: 'row',
    alignItems: 'center',
  },
  audioCallDuration: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: SPACING.lg,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.xl,
    marginBottom: SPACING.md,
    gap: SPACING.sm,
  },
  audioDurationText: {
    fontSize: FONT_SIZES.xl,
    fontWeight: '600',
    color: '#FFFFFF',
    letterSpacing: 1,
  },
  audioBillingInfo: {
    alignItems: 'center',
    marginTop: SPACING.md,
  },
  audioBillingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.15)',
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.lg,
    gap: SPACING.sm,
    marginBottom: SPACING.xs,
  },
  audioBillingText: {
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: '#10B981',
  },
  audioBillingRate: {
    fontSize: FONT_SIZES.sm,
    color: 'rgba(255, 255, 255, 0.6)',
  },
  audioWaveContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 60,
    marginTop: SPACING.xl,
    gap: 6,
  },
  audioWaveBar: {
    width: 4,
    backgroundColor: COLORS.primary,
    borderRadius: 2,
    opacity: 0.8,
  },
  audioWaveBar1: {
    height: 20,
  },
  audioWaveBar2: {
    height: 35,
  },
  audioWaveBar3: {
    height: 50,
  },
  audioWaveBar4: {
    height: 35,
  },
  audioWaveBar5: {
    height: 20,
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
  // Beautiful, standardized call control buttons
  callControlButton: {
    width: 70,
    height: 80,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.4)',
    elevation: 8,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    shadowColor: '#000',
    // Subtle backdrop blur effect
    backdropFilter: 'blur(10px)',
    marginHorizontal: SPACING.xs,
  },
  callControlButtonActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.9)', // Green for active state
    borderColor: 'rgba(34, 197, 94, 1)',
    elevation: 12,
    shadowOpacity: 0.4,
  },
  callControlButtonInactive: {
    backgroundColor: 'rgba(239, 68, 68, 0.9)', // Red for inactive/off state
    borderColor: 'rgba(239, 68, 68, 1)',
    elevation: 12,
    shadowOpacity: 0.4,
  },
  controlButtonLabel: {
    color: COLORS.surface,
    fontSize: FONT_SIZES.xs,
    fontWeight: '600',
    marginTop: SPACING.xs,
    textAlign: 'center',
  },
  // Specific button styles matching web app
  videoButton: {
    // Video button specific styles if needed
  },
  micButton: {
    // Mic button specific styles if needed
  },
  upgradeButton: {
    backgroundColor: 'rgba(34, 197, 94, 0.9)', // Green for upgrade action
    borderColor: 'rgba(34, 197, 94, 1)',
    elevation: 12,
    shadowOpacity: 0.4,
  },
  chatButton: {
    // Chat button specific styles if needed
  },
  flipButton: {
    width: 60,
    height: 70,
    // Smaller flip button
  },
  endCallButton: {
    width: 80,
    height: 80,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.95)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: 'rgba(255, 255, 255, 0.8)',
    elevation: 16,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    shadowColor: '#000',
    marginHorizontal: SPACING.xs,
  },
  callControlButtonSecondary: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: 'rgba(107, 114, 128, 0.8)',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.3)',
    elevation: 4,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    shadowColor: '#000',
  },
  chatBadge: {
    position: 'absolute',
    top: -8,
    right: -8,
    backgroundColor: COLORS.primary,
    borderRadius: 12,
    minWidth: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  chatBadgeText: {
    color: COLORS.surface,
    fontSize: 12,
    fontWeight: 'bold',
    textAlign: 'center',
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
