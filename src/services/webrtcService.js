// Conditional WebRTC imports with fallback
let mediaDevices = null;
let RTCPeerConnection = null;
let RTCIceCandidate = null;
let RTCSessionDescription = null;
let RTCView = null; 
let MediaStream = null;
let webrtcAvailable = false;
let webrtcError = null;

// Permission handling
let PermissionsAndroid = null;

// Toast utility
import { ToastAndroid, Platform } from 'react-native';

const showToast = (message, type = 'info') => {
  if (Platform.OS === 'android') {
    const duration = type === 'error' ? ToastAndroid.LONG : ToastAndroid.SHORT;
    ToastAndroid.show(message, duration);
  }
};

try {
  console.log('🔍 Attempting to load react-native-webrtc...');

  // More robust WebRTC loading with better error handling
  const webrtc = require('react-native-webrtc');

  if (webrtc) {
    console.log('✅ react-native-webrtc module loaded');

    // Extract components with individual checks
    mediaDevices = webrtc.mediaDevices;
    RTCPeerConnection = webrtc.RTCPeerConnection;
    RTCIceCandidate = webrtc.RTCIceCandidate;
    RTCSessionDescription = webrtc.RTCSessionDescription;
    RTCView = webrtc.RTCView; // Add RTCView
    MediaStream = webrtc.MediaStream; // Add MediaStream

    console.log('🔍 WebRTC components check:', {
      mediaDevices: !!mediaDevices,
      RTCPeerConnection: !!RTCPeerConnection,
      RTCIceCandidate: !!RTCIceCandidate,
      RTCSessionDescription: !!RTCSessionDescription,
      RTCView: !!RTCView,
      MediaStream: !!MediaStream,
    });

    // Verify critical components
    if (RTCPeerConnection && mediaDevices) {
      console.log('✅ Critical WebRTC components available');

      // Test peer connection creation with better error handling
      try {
        console.log('🧪 Testing RTCPeerConnection creation...');
        const testConfig = {
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        };
        const testPC = new RTCPeerConnection(testConfig);

        // Test basic operations
        console.log('🧪 Testing peer connection operations...');
        console.log('   - Connection state:', testPC.connectionState);
        console.log('   - Signaling state:', testPC.signalingState);
        console.log('   - ICE connection state:', testPC.iceConnectionState);
        console.log('   - ICE gathering state:', testPC.iceGatheringState);

        testPC.close();
        webrtcAvailable = true;
        console.log(
          '✅ RTCPeerConnection test successful - WebRTC fully available',
        );
      } catch (testError) {
        console.error('❌ RTCPeerConnection test failed:', testError);
        webrtcError = `Peer connection test failed: ${testError.message}`;
        webrtcAvailable = false;

        // Provide specific error guidance
        if (testError.message.includes('Constructor')) {
          console.error(
            '💡 Fix: RTCPeerConnection constructor issue - check library linking',
          );
        } else if (testError.message.includes('not supported')) {
          console.error('💡 Fix: WebRTC not supported on this device/platform');
        } else {
          console.error(
            '💡 Fix: Unknown WebRTC error - check device compatibility',
          );
        }
      }
    } else {
      const missing = [];
      if (!RTCPeerConnection) missing.push('RTCPeerConnection');
      if (!mediaDevices) missing.push('mediaDevices');

      webrtcError = `Missing WebRTC components: ${missing.join(', ')}`;
      console.warn('⚠️ WebRTC components missing:', missing);
      console.warn('💡 Fix: Reinstall react-native-webrtc and rebuild the app');
    }
  } else {
    webrtcError = 'react-native-webrtc module not found';
    console.warn('⚠️ react-native-webrtc module not found');
    console.warn(
      '💡 Fix: Install react-native-webrtc: npm install react-native-webrtc',
    );
  }

  // Import PermissionsAndroid for runtime permissions
  try {
    const { PermissionsAndroid: PA } = require('react-native');
    PermissionsAndroid = PA;
    console.log('✅ PermissionsAndroid available');
  } catch (permError) {
    console.warn('⚠️ PermissionsAndroid not available:', permError.message);
  }
} catch (error) {
  webrtcError = error.message;
  console.error('❌ WebRTC initialization failed:', error);
  console.error('💡 Possible fixes:');
  console.error('   1. Install WebRTC: npm install react-native-webrtc');
  console.error(
    '   2. Clean and rebuild: npx react-native clean && npx react-native run-android',
  );
  console.error(
    '   3. Clear Metro cache: npx react-native start --reset-cache',
  );
  console.error('   4. Test on real device (not emulator)');
  console.error('   5. Check permissions in device settings');
}

import chatSocketService from './chatSocket';
import networkService from './networkService';
import audioRoutingService from './audioRoutingService';
import api from './api'; // Import API module for billing calls
import { 
  VIDEO_QUALITY_PRESETS, 
  AUDIO_ONLY_CONSTRAINTS,
  getOptimalQuality 
} from '../config/videoQuality';

class WebRTCService {
  constructor() {
    this.peerConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.consultationId = null;
    this.userId = null; // Add userId for socket events
    this.isInitiator = false;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.callStartTime = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
    this.isConnecting = false;
    this.networkChangeTimeout = null;
    this.answerTimeout = null; // Timeout for waiting for answer
    this.offerCreated = false; // Track if offer has been created to prevent duplicates
    this.callAccepted = false; // CRITICAL: Only create offer after call is accepted by receiver
    this.isVideoManuallyDisabled = false; // Track if user manually disabled video
    this.videoTrackMonitorInterval = null; // Interval for monitoring video track state
    this._isTogglingVideo = false; // Lock to prevent rapid video toggling
    
    // CRITICAL FIX: Add locks to prevent race conditions
    this.isProcessingOffer = false;
    this.isProcessingAnswer = false;
    this.isCreatingOffer = false;

    // Quality monitoring
    this.currentQuality = 'HIGH';
    this.qualityMonitorInterval = null;
    this.statsHistory = [];

    // OPTIMIZED: WebRTC configuration for smooth video and reliable connectivity
    this.configuration = {
      iceServers: [
        // Primary Google STUN servers (most reliable)
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },
        { urls: 'stun:stun2.l.google.com:19302' },
        { urls: 'stun:stun3.l.google.com:19302' },
        { urls: 'stun:stun4.l.google.com:19302' },

        // Additional reliable STUN servers
        { urls: 'stun:stun.services.mozilla.com' },

        // Free TURN servers for NAT traversal (critical for connectivity)
        {
          urls: 'turn:openrelay.metered.ca:80',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:443',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
        {
          urls: 'turn:openrelay.metered.ca:443?transport=tcp',
          username: 'openrelayproject',
          credential: 'openrelayproject',
        },
      ],
      iceCandidatePoolSize: 10, // Pre-gather ICE candidates
      iceTransportPolicy: 'all', // Use all available transports
      bundlePolicy: 'max-bundle', // Bundle all media on one connection
      rtcpMuxPolicy: 'require', // Multiplex RTP and RTCP
      sdpSemantics: 'unified-plan', // Modern SDP format
    };

    // Callbacks
    this.onLocalStream = null;
    this.onRemoteStream = null;
    this.onConnectionStateChange = null;
    this.onIceConnectionStateChange = null;
    this.onError = null;
    this.onCallTimer = null;
    this.onNotification = null;
    this.onIncomingCall = null; // New callback for incoming calls
    this.onVideoUpgradeRequest = null; // New callback for video upgrade requests

    // Current mode (audio/video)
    this.mode = 'audio';

    // Queued ICE candidates
    this.queuedIceCandidates = [];

    // Setup network change listener
    this.setupNetworkListener();
  }

  // Setup network change listener
  setupNetworkListener() {
    networkService.addListener((event, data) => {
      console.log('🎥 WebRTC received network event:', event, data);

      switch (event) {
        case 'disconnected':
          this.handleNetworkDisconnection();
          break;

        case 'connected':
        case 'reconnect':
          this.handleNetworkReconnection();
          break;

        case 'network_type_changed':
          this.handleNetworkTypeChange(data);
          break;
      }
    });
  }

  // Handle network disconnection
  handleNetworkDisconnection() {
    console.log('🎥 Network disconnected, WebRTC connection may be affected');
    this.onNotification?.(
      'Network connection lost. Attempting to reconnect...',
      'warning',
    );

    // Don't immediately end the call, give it time to reconnect
    if (this.peerConnection && this.connectionState === 'connected') {
      // Set a timeout to end call only if connection doesn't recover
      setTimeout(() => {
        if (this.connectionState === 'disconnected' || this.connectionState === 'failed') {
          console.log('🚨 Network still disconnected after 30 seconds, ending call');
          this.onNotification?.(
            'Network connection lost. Call ended.',
            'error',
          );
          // Don't auto-end the call, let user decide
        }
      }, 30000); // 30 seconds grace period
    }
  }

  // Handle network reconnection
  async handleNetworkReconnection() {
    console.log('🎥 Network reconnected, checking WebRTC connection...');

    if (this.peerConnection && this.connectionState !== 'connected') {
      console.log('🎥 WebRTC connection lost, attempting ICE restart...');
      this.onNotification?.('Network restored. Reconnecting call...', 'info');

      try {
        await this.restartIceConnection();
      } catch (error) {
        console.error('🎥 ICE restart failed:', error);
        this.onNotification?.(
          'Failed to reconnect call. Please try again.',
          'error',
        );
      }
    }
  }

  // Handle network type change (WiFi ↔ Mobile Data)
  async handleNetworkTypeChange(data) {
    console.log(
      '🎥 Network type changed, handling WebRTC reconnection...',
      data,
    );

    if (
      this.peerConnection &&
      (this.connectionState === 'connected' ||
        this.connectionState === 'connecting')
    ) {
      this.onNotification?.(
        `Network switched to ${networkService.getNetworkTypeName(
          data.newType,
        )}. Reconnecting...`,
        'info',
      );

      // Clear any existing timeout
      if (this.networkChangeTimeout) {
        clearTimeout(this.networkChangeTimeout);
      }

      // Wait for network to stabilize before attempting reconnection
      this.networkChangeTimeout = setTimeout(async () => {
        try {
          await this.restartIceConnection();
        } catch (error) {
          console.error('🎥 Network change reconnection failed:', error);
          this.onNotification?.(
            'Call connection unstable. Please check your network.',
            'warning',
          );
        }
      }, 3000);
    }
  }

  // Restart ICE connection for network changes
  async restartIceConnection() {
    if (!this.peerConnection) {
      console.log('🎥 No peer connection to restart');
      return;
    }

    try {
      console.log('🎥 Restarting ICE connection...');

      // Use ICE restart
      await this.peerConnection.restartIce();

      // If we're the initiator, create a new offer
      if (this.isInitiator) {
        const offer = await this.peerConnection.createOffer({
          iceRestart: true,
        });
        await this.peerConnection.setLocalDescription(offer);

        // Send the new offer
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('webrtc:offer', {
            consultationId: this.consultationId,
            offer: offer,
          });
        }
      }

      console.log('🎥 ICE restart initiated successfully');
    } catch (error) {
      console.error('🎥 ICE restart failed:', error);
      throw error;
    }
  }

  // Request camera and microphone permissions
  async requestPermissions(mode = 'audio') {
    try {
      console.log('🔐 Requesting permissions for mode:', mode);

      if (Platform.OS === 'ios') {
        const { check, request, PERMISSIONS, RESULTS } = require('react-native-permissions');
        const permsToCheck = [PERMISSIONS.IOS.MICROPHONE];
        if (mode === 'video') permsToCheck.push(PERMISSIONS.IOS.CAMERA);

        for (const perm of permsToCheck) {
          const status = await check(perm);
          console.log('🔐 iOS permission status:', perm, status);
          if (status === RESULTS.DENIED) {
            const result = await request(perm);
            console.log('🔐 iOS permission request result:', perm, result);
            if (result === RESULTS.BLOCKED || result === RESULTS.UNAVAILABLE) {
              this.onNotification?.('Camera/microphone permissions denied. Please enable in Settings.', 'error');
              return false;
            }
          } else if (status === RESULTS.BLOCKED) {
            this.onNotification?.('Camera/microphone permissions blocked. Please enable in Settings.', 'error');
            return false;
          }
        }
        console.log('✅ iOS permissions granted');
        return true;
      }

      if (!PermissionsAndroid) {
        console.log(
          '⚠️ PermissionsAndroid not available, assuming permissions granted',
        );
        return true;
      }

      const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

      if (mode === 'video') {
        permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
      }

      console.log('🔐 Requesting permissions:', permissions);

      // First check if permissions are already granted
      const checkResults = await Promise.all(
        permissions.map(permission => PermissionsAndroid.check(permission)),
      );

      const allAlreadyGranted = checkResults.every(result => result === true);

      if (allAlreadyGranted) {
        console.log('✅ All permissions already granted');
        return true;
      }

      // Request permissions that are not granted
      const results = await PermissionsAndroid.requestMultiple(permissions);

      console.log('🔐 Permission results:', results);

      // Check if all permissions are granted
      const allGranted = permissions.every(
        permission =>
          results[permission] === PermissionsAndroid.RESULTS.GRANTED,
      );

      if (allGranted) {
        console.log('✅ All permissions granted');
        return true;
      } else {
        console.log('❌ Some permissions denied:', results);

        // Show user-friendly error based on denied permissions
        const deniedPermissions = permissions.filter(
          permission =>
            results[permission] !== PermissionsAndroid.RESULTS.GRANTED,
        );

        let errorMessage = 'Permissions required for ';
        if (deniedPermissions.includes(PermissionsAndroid.PERMISSIONS.CAMERA)) {
          errorMessage += 'camera ';
        }
        if (
          deniedPermissions.includes(
            PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
          )
        ) {
          errorMessage += 'microphone ';
        }
        errorMessage += 'access. Please enable in app settings.';

        this.onNotification?.(errorMessage, 'error');
        return false;
      }
    } catch (error) {
      console.error('❌ Error requesting permissions:', error);
      this.onNotification?.(
        'Failed to request permissions. Please enable camera and microphone access in app settings.',
        'error',
      );
      return false;
    }
  }

  // Check if permissions are already granted
  async checkPermissions(mode = 'audio') {
    try {
      if (Platform.OS === 'ios') {
        const { check, PERMISSIONS, RESULTS } = require('react-native-permissions');
        const perms = [PERMISSIONS.IOS.MICROPHONE];
        if (mode === 'video') perms.push(PERMISSIONS.IOS.CAMERA);
        for (const perm of perms) {
          const status = await check(perm);
          console.log('🔐 iOS checkPermissions:', perm, status);
          if (status !== RESULTS.GRANTED && status !== RESULTS.LIMITED) {
            return false;
          }
        }
        return true;
      }

      if (!PermissionsAndroid) {
        return true; // Assume granted on non-Android platforms
      }

      const permissions = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];

      if (mode === 'video') {
        permissions.push(PermissionsAndroid.PERMISSIONS.CAMERA);
      }

      const results = await PermissionsAndroid.requestMultiple(permissions);

      return permissions.every(
        permission =>
          results[permission] === PermissionsAndroid.RESULTS.GRANTED,
      );
    } catch (error) {
      console.error('❌ Error checking permissions:', error);
      return false;
    }
  }
  async initialize(consultationId, mode = 'audio', isInitiator = false) {
    try {
      // CRITICAL FIX: Check if already initialized for this consultation
      if (this.peerConnection && this.consultationId === consultationId) {
        console.log('🎥 Already initialized for this consultation');
        
        // CRITICAL FIX: If mode changed (e.g., audio to video), update tracks
        if (this.mode !== mode) {
          console.log(`🎥 Mode changed from ${this.mode} to ${mode}, updating tracks...`);
          this.mode = mode;
          
          // If switching to video, ensure video tracks are enabled
          if (mode === 'video') {
            await this.ensureVideoTracksEnabled();
          }
        }
        
        // CRITICAL FIX: Update isInitiator if it changed
        if (this.isInitiator !== isInitiator) {
          console.log(`🎥 Role changed - isInitiator: ${this.isInitiator} -> ${isInitiator}`);
          this.isInitiator = isInitiator;
        }
        
        return true;
      }

      // CRITICAL FIX: If initialized for different consultation, reset first
      if (this.peerConnection && this.consultationId !== consultationId) {
        console.log('🎥 Different consultation detected, resetting...');
        this.reset();
      }

      // Enhanced WebRTC availability check
      if (!webrtcAvailable) {
        const errorMessage = webrtcError || 'WebRTC not available';

        if (webrtcError?.includes('not found')) {
          throw new Error('WebRTC library not installed');
        } else if (webrtcError?.includes('Missing components')) {
          throw new Error('WebRTC library incomplete');
        } else if (webrtcError?.includes('test failed')) {
          throw new Error('WebRTC not supported on this device');
        } else {
          throw new Error(`WebRTC initialization failed: ${errorMessage}`);
        }
      }

      if (!RTCPeerConnection) {
        throw new Error('RTCPeerConnection not available');
      }

      // Validate consultation ID
      if (!consultationId) {
        throw new Error('No consultation ID provided');
      }

      this.consultationId = consultationId;
      
      // FIXED: Properly handle mode parameter - can be boolean or string
      if (typeof mode === 'boolean') {
        this.mode = mode ? 'video' : 'audio';
      } else {
        this.mode = mode || 'audio';
      }
      
      this.isInitiator = isInitiator;
      this.isConnecting = true;
      this.reconnectAttempts = 0;

      console.log('🎥 WebRTC initializing with:', {
        consultationId: this.consultationId,
        mode: this.mode,
        isInitiator: this.isInitiator,
        role: this.isInitiator ? 'INITIATOR (will create offer)' : 'ANSWERER (will wait for offer)',
      });

      // CRITICAL FIX: Initialize audio routing for the call
      await audioRoutingService.initializeAudioRouting(this.mode);
      audioRoutingService.setCallType(this.mode);

      // CRITICAL FIX: Ensure socket connection with proper wait
      console.log('🔌 Ensuring socket connection...');
      await chatSocketService.connect();
      
      // CRITICAL FIX: Wait for socket to be fully connected before proceeding
      await new Promise((resolve) => {
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          console.log('✅ Socket already connected');
          resolve();
        } else {
          console.log('⏳ Waiting for socket connection...');
          const checkConnection = () => {
            const currentSocket = chatSocketService.getSocket();
            if (currentSocket && currentSocket.connected) {
              console.log('✅ Socket connected successfully');
              resolve();
            } else {
              setTimeout(checkConnection, 100);
            }
          };
          checkConnection();
          
          // Timeout after 10 seconds
          setTimeout(() => {
            console.log('⚠️ Socket connection timeout - proceeding anyway');
            resolve();
          }, 10000);
        }
      });

      // Join consultation room with proper parameters
      // Get user ID from current user context
      const currentUser = require('../store/store').store.getState().auth.user || 
                         require('../store/store').store.getState().auth.guest;
      const userId = currentUser?._id || currentUser?.id;
      
      // Store userId for socket events
      this.userId = userId;
      
      console.log('🎯 Joining consultation room with params:', {
        consultationId,
        userId,
        isInitiator: this.isInitiator,
      });
      
      // CRITICAL FIX: Wait for room join confirmation before proceeding
      await new Promise((resolve) => {
        const socket = chatSocketService.getSocket();
        
        // Set up one-time listener for join confirmation
        const joinHandler = (data) => {
          if (data.consultationId === consultationId) {
            console.log('✅ Consultation room join confirmed:', data);
            socket.off('consultation:joined', joinHandler);
            resolve();
          }
        };
        
        socket.on('consultation:joined', joinHandler);
        
        // Join the room
        chatSocketService.joinConsultation(consultationId, null, userId);
        
        // Timeout after 8 seconds (increased for first-time app opens)
        setTimeout(() => {
          socket.off('consultation:joined', joinHandler);
          console.log('⚠️ Room join confirmation timeout - proceeding anyway');
          resolve();
        }, 8000);
      });

      // Set up socket event listeners for WebRTC signaling
      this.setupSocketListeners();

      // Create peer connection first
      this.createPeerConnection();

      // CRITICAL FIX: Permissions should already be granted at this point
      // Check permissions without requesting (to avoid redundant prompts)
      const permissionsGranted = await this.checkPermissions(this.mode);

      if (!permissionsGranted) {
        console.log('⚠️ Permissions not granted - requesting now as fallback');
        const granted = await this.requestPermissions(this.mode);
        if (!granted) {
          throw new Error('Camera/microphone permissions denied');
        }
      } else {
        console.log('✅ Permissions already granted - proceeding smoothly');
      }

      // CRITICAL FIX: Get user media after permissions are confirmed
      await this.startLocalMedia(this.mode);

      if (!this.toastShown) {
        this.toastShown = true;
              }

      // CRITICAL FIX: Notify that we're ready to receive offers (for answerers)
      // Wait a bit longer to ensure everything is truly ready (especially on first app open)
      if (!this.isInitiator) {
        await new Promise(resolve => setTimeout(resolve, 1000)); // Increased to 1000ms for first-time setup
        
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          console.log('📢 ANSWERER: Notifying that we are ready to receive offers...');
          console.log('📢 ANSWERER: Current state:', {
            hasPeerConnection: !!this.peerConnection,
            hasLocalStream: !!this.localStream,
            signalingState: this.peerConnection?.signalingState,
            consultationId: this.consultationId,
            socketConnected: socket.connected,
          });
          
          socket.emit('webrtc:ready-to-receive', {
            consultationId: this.consultationId,
            userId,
            role: 'answerer',
            timestamp: new Date().toISOString(),
          });
          
          console.log('✅ ANSWERER: Ready signal sent successfully');
        } else {
          console.error('❌ ANSWERER: Socket not connected, cannot send ready signal');
        }
      }

      // CRITICAL FIX: Initiator waits for answerer's ready signal before creating offer
      if (this.isInitiator) {
        console.log('🎯 We are the initiator, waiting for answerer to be ready...');
                // Offer will be created when we receive 'webrtc:ready-to-receive' signal
      } else {
        console.log('🎯 We are the answerer, waiting for offer...');
              }

      return true;
    } catch (error) {
      console.error('❌ Error initializing WebRTC:', error);
      this.isConnecting = false;
      this.onError?.(error);

      // Enhanced error handling with specific user-friendly messages
      if (error.message.includes('WebRTC library not installed')) {
        this.onNotification?.(
          'Video calls not available. Please update the app or contact support.',
          'error',
        );
      } else if (error.message.includes('WebRTC library incomplete')) {
        this.onNotification?.(
          'Video call feature needs to be updated. Please restart the app.',
          'error',
        );
      } else if (error.message.includes('not supported on this device')) {
        this.onNotification?.(
          'Video calls not supported on this device. Chat is still available.',
          'warning',
        );
      } else if (error.message.includes('Try rebuilding')) {
        this.onNotification?.(
          'Video call feature unavailable. Please restart the app or contact support.',
          'error',
        );
      } else if (error.message.includes('No consultation ID')) {
        this.onNotification?.(
          'Consultation not ready. Please wait...',
          'warning',
        );
      } else if (
        error.name === 'NotAllowedError' ||
        error.name === 'SecurityError' ||
        error.message.includes('Permission denied')
      ) {
        this.onNotification?.(
          'Camera/microphone access denied. Please allow permissions in app settings.',
          'error',
        );
      } else {
        this.onNotification?.(
          'Failed to initialize call. Please try again or use chat only.',
          'error',
        );
      }

      throw error;
    }
  }

  // Set up socket event listeners for WebRTC signaling (matching web app)
  setupSocketListeners() {
    const socket = chatSocketService.getSocket();
    if (!socket) return;

    console.log('🔌 Setting up WebRTC socket listeners...');

    // WebRTC signaling events
    socket.on('webrtc:offer', async data => {
      console.log('📥 WebRTC offer received:', data);
      console.log('📥 ANSWERER: Offer details:', {
        currentConsultationId: this.consultationId,
        offerConsultationId: data.consultationId,
        hasPeerConnection: !!this.peerConnection,
        isInitiator: this.isInitiator,
        signalingState: this.peerConnection?.signalingState,
        hasLocalStream: !!this.localStream,
        offerType: data.offer?.type,
        offerHasSdp: !!data.offer?.sdp,
        timestamp: new Date().toISOString(),
      });
      console.log('📥 Current user role - isInitiator:', this.isInitiator);
      console.log('📥 Offer data keys:', Object.keys(data));
      console.log('📥 Offer SDP type:', data.offer?.type);

      // CRITICAL FIX: Auto-process offer if consultation IDs match
      if (this.consultationId === data.consultationId) {
        console.log('✅ Consultation ID matches - auto-processing offer');
        console.log('📞 Current WebRTC state:', {
          hasPeerConnection: !!this.peerConnection,
          isInitiator: this.isInitiator,
          signalingState: this.peerConnection?.signalingState,
          connectionState: this.connectionState,
        });
        
        // If we have peer connection, process immediately
        if (this.peerConnection) {
          console.log('📞 Peer connection exists - processing offer immediately');
          await this.handleOffer(data.offer);
          return;
        } else {
          console.error('❌ No peer connection when offer received!');
          console.error('   This means provider WebRTC initialization is not complete');
          console.error('   Provider state:', {
            consultationId: this.consultationId,
            isInitiator: this.isInitiator,
            hasLocalStream: !!this.localStream,
            mode: this.mode,
          });
        }
        
        // If no peer connection, this is an error - we should have initialized already
        console.error('❌ No peer connection when offer received - this should not happen!');
        console.error('   Provider should have initialized WebRTC before accepting call');
        
        // Try to initialize now as a fallback
        console.log('📞 Attempting emergency WebRTC initialization...');
        try {
          // Initialize WebRTC as answerer (not initiator)
          await this.initialize(
            data.consultationId,
            data.type || this.mode || 'video',
            false, // Not initiator
          );

          // Small delay to ensure initialization completes
          await new Promise(resolve => setTimeout(resolve, 500));

          // Now process the offer
          if (this.peerConnection) {
            console.log('📞 Emergency initialization successful - processing offer...');
            await this.handleOffer(data.offer);
                        return;
          } else {
            console.error('❌ Peer connection not created after emergency initialization');
            showToast('Failed to connect call', 'error');
          }
        } catch (error) {
          console.error('❌ Emergency initialization failed:', error);
          showToast('Failed to connect call', 'error');
        }
      } else {
        console.log('⚠️ Consultation ID mismatch - storing as pending offer');
        console.log(`   Current: ${this.consultationId}, Received: ${data.consultationId}`);
        
        // Store pending offer for manual acceptance
        global.pendingOffer = {
          offer: data.offer,
          from: data.from,
          consultationId: data.consultationId,
        };

        // Notify UI about incoming call
        this.onIncomingCall?.(data);
        this.onNotification?.(
          `Incoming ${data.type || 'video'} call! Tap "Accept Call" to join.`,
          'info',
        );
      }
    });

    socket.on('webrtc:answer', async data => {
      console.log('📥 WebRTC answer received:', data);
      await this.handleAnswer(data.answer);
    });

    socket.on('webrtc:ice-candidate', async data => {
      console.log('🧊 ICE candidate received:', data);
      await this.handleIceCandidate(data.candidate);
    });

    // WEB FORMAT LISTENERS (no prefix) - for cross-platform compatibility
    socket.on('offer', async data => {
      console.log('📥 WebRTC offer received (web format):', data);
      console.log('📥 Current consultation ID:', this.consultationId);
      console.log('📥 Offer consultation ID:', data.consultationId);
      console.log('📥 Has peer connection:', !!this.peerConnection);

      // CRITICAL FIX: Auto-process offer if consultation IDs match
      if (this.consultationId === data.consultationId) {
        console.log('✅ Consultation ID matches - auto-processing web format offer');
        
        // If we have peer connection, process immediately
        if (this.peerConnection) {
          console.log('📞 Peer connection exists - processing offer immediately');
          await this.handleOffer(data.offer);
          return;
        }
        
        // If no peer connection, initialize WebRTC first
        console.log('📞 No peer connection - initializing WebRTC as answerer...');
        try {
          // Initialize WebRTC as answerer (not initiator)
          await this.initialize(
            data.consultationId,
            data.type || this.mode || 'video',
            false, // Not initiator
          );

          // Small delay to ensure initialization completes
          await new Promise(resolve => setTimeout(resolve, 500));

          // Now process the offer
          if (this.peerConnection) {
            console.log('📞 WebRTC initialized successfully - processing offer...');
            await this.handleOffer(data.offer);
                        return;
          } else {
            console.error('❌ Peer connection not created after initialization');
          }
        } catch (error) {
          console.error('❌ Failed to initialize WebRTC for incoming offer:', error);
          showToast('Failed to connect call', 'error');
        }
      } else {
        console.log('⚠️ Consultation ID mismatch - storing as pending offer');
        console.log(`   Current: ${this.consultationId}, Received: ${data.consultationId}`);
        
        // Store pending offer for manual acceptance
        global.pendingOffer = {
          offer: data.offer,
          from: data.from,
          consultationId: data.consultationId,
        };

        // Notify UI about incoming call
        this.onIncomingCall?.(data);
        this.onNotification?.(
          `Incoming ${data.type || 'video'} call! Tap "Accept Call" to join.`,
          'info',
        );
      }
    });

    socket.on('answer', async data => {
      console.log('📥 WebRTC answer received (web format):', data);
      await this.handleAnswer(data.answer);
    });

    socket.on('ice-candidate', async data => {
      console.log('🧊 ICE candidate received (web format):', data);
      await this.handleIceCandidate(data.candidate);
    });

    // Enhanced offer creation request handler
    socket.on('webrtc:create-offer-request', async data => {
      console.log('Received offer creation request:', data);

      if (this.consultationId === data.consultationId && this.peerConnection && !this.offerCreated) {
        await this.createOffer();
      }
    });

    // CRITICAL FIX: Handle case where we're stuck in 'have-local-offer' state
    socket.on('webrtc:request-offer-resend', async data => {
      console.log('🔄 Received request to resend offer:', data);
      
      if (this.consultationId === data.consultationId && this.peerConnection) {
        console.log('🔄 Current signaling state:', this.peerConnection.signalingState);
        
        if (this.peerConnection.signalingState === 'have-local-offer') {
          console.log('🔄 Resending offer due to stuck state...');
          
          // Resend the existing offer
          const currentOffer = this.peerConnection.localDescription;
          if (currentOffer) {
            const offerData = {
              consultationId: this.consultationId,
              offer: currentOffer,
              from: 'mobile-client',
              type: this.mode,
              timestamp: new Date().toISOString(),
              resend: true,
            };

            socket.emit('webrtc:offer', offerData);
            socket.emit('offer', offerData);
            console.log('📤 Offer resent:', offerData);
          }
        }
      }
    });

        // CRITICAL FIX: Auto-detect stuck state and request provider to create answer
        setTimeout(() => {
          if (this.peerConnection && 
              this.peerConnection.signalingState === 'have-local-offer' && 
              this.connectionState === 'connecting') {
            console.log('🚨 STUCK STATE DETECTED: Still in have-local-offer after 15 seconds');
            console.log('🔄 Requesting provider to process offer...');
            
            // Send a signal to provider to process the offer
            socket.emit('webrtc:process-offer-request', {
              consultationId: this.consultationId,
              from: 'mobile-client',
              message: 'Please process the pending offer'
            });
          }
        }, 15000); // Check after 15 seconds

    // Handle call acceptance from mobile provider
    socket.on('consultation:call-accepted', async data => {
      console.log('Call accepted notification received:', data);
      console.log('🎯 Current WebRTC state for call acceptance:', {
        isInitiator: this.isInitiator,
        consultationId: this.consultationId,
        dataConsultationId: data.consultationId,
        hasPeerConnection: !!this.peerConnection,
        hasLocalStream: !!this.localStream,
        offerCreated: this.offerCreated,
        connectionState: this.connectionState,
        signalingState: this.peerConnection?.signalingState,
      });

      // CRITICAL FIX: Only create offer if we are original initiator (client who made the call)
      // If we're the provider who just accepted, we should wait for client's offer
      if (
        this.consultationId === data.consultationId &&
        this.isInitiator && // Only create offer if we're the original initiator
        this.peerConnection &&
        this.localStream &&
        !this.offerCreated
      ) {
        console.log('🎯 We are the original initiator (client) - provider accepted our call, creating WebRTC offer...');
        
        // Mark call as accepted so other handlers can now create offers
        this.callAccepted = true;
        
        // CRITICAL FIX: Increased delay to ensure provider is fully ready
        // Provider needs time to: initialize WebRTC, join room, set up listeners
        console.log('⏳ Waiting 3 seconds for provider to fully initialize and join room...');
        setTimeout(async () => {
          try {
            // Double-check we still need to create offer
            if (!this.offerCreated && this.peerConnection && this.localStream) {
              console.log('🎯 Creating offer after provider acceptance (3s delay)...');
              await this.createOffer();
              console.log('✅ WebRTC offer created after provider acceptance');
            } else {
              console.log('⚠️ Offer already created or missing requirements, skipping');
            }
          } catch (error) {
            console.error(
              '❌ Failed to create offer after provider acceptance:',
              error,
            );
            showToast('Failed to connect call', 'error');
          }
        }, 3000); // Increased from 1000ms to 3000ms for provider initialization
      } else if (!this.isInitiator) {
        console.log('🎯 We are the provider who accepted the call - waiting for client to send offer...');
        // As the provider, we should wait for the client's offer, not create one
      } else {
        console.log('⚠️ Not creating offer after call acceptance:', {
          consultationIdMatch: this.consultationId === data.consultationId,
          isInitiator: this.isInitiator,
          hasPeerConnection: !!this.peerConnection,
          hasLocalStream: !!this.localStream,
          offerAlreadyCreated: this.offerCreated,
        });
      }
    });

    // Consultation lifecycle events
    socket.on('consultation:ended', () => {
      console.log('📞 Consultation ended by other party');
      this.cleanup();
    });

    socket.on('consultation:timeout', () => {
      console.log('⏰ Call timeout received');
      this.onNotification?.(
        'Call timed out - not answered within 1 minute',
        'error',
      );
      this.cleanup();
    });

    socket.on('consultation:no-answer', data => {
      console.log('📞 No answer notification:', data);
      this.onNotification?.(
        `${data.providerName || 'Provider'} did not answer the call`,
        'error',
      );
      this.cleanup();
    });

    // Web app compatibility - listen for user-joined events
    socket.on('user-joined', data => {
      console.log('👤 User joined consultation (web format):', data);
      // Only create offer if call has been accepted by the other party
      if (this.isInitiator && this.localStream && !this.offerCreated && this.callAccepted) {
        setTimeout(() => {
          this.createOffer();
        }, 1000);
      }
    });

    // Mobile app compatibility - listen for participant-joined events
    socket.on('participant:joined', data => {
      console.log('👤 Participant joined consultation (mobile format):', data);
      // Only create offer if call has been accepted by the other party
      if (this.isInitiator && this.localStream && this.peerConnection && !this.offerCreated && this.callAccepted) {
        setTimeout(() => {
          console.log('🎯 Creating offer after participant joined...');
          this.createOffer();
        }, 1000);
      } else {
        console.log('⚠️ Not creating offer after participant joined:', {
          hasLocalStream: !!this.localStream,
          hasPeerConnection: !!this.peerConnection,
          offerAlreadyCreated: this.offerCreated,
          callAccepted: this.callAccepted,
        });
      }
    });

    // Listen for consultation join confirmations
    socket.on('consultation:joined', data => {
      console.log('✅ Successfully joined consultation room:', data);
      // Only create offer if call has been accepted by the other party
      if (this.isInitiator && this.localStream && !this.offerCreated && this.callAccepted) {
        setTimeout(() => {
          console.log('🎯 Creating offer after joining confirmation...');
          this.createOffer();
        }, 1500);
      }
    });

    // CRITICAL FIX: Listen for provider ready signal before sending offer
    socket.on('webrtc:ready-to-receive', data => {
      console.log('📢 Received ready-to-receive signal from answerer:', data);
      console.log('📢 INITIATOR: Current state when ready signal received:', {
        isInitiator: this.isInitiator,
        consultationId: this.consultationId,
        dataConsultationId: data.consultationId,
        offerCreated: this.offerCreated,
        hasPeerConnection: !!this.peerConnection,
        hasLocalStream: !!this.localStream,
        signalingState: this.peerConnection?.signalingState,
      });
      
      // If we're the initiator and haven't created offer yet, create it now
      if (this.isInitiator && 
          this.consultationId === data.consultationId && 
          !this.offerCreated && 
          this.peerConnection && 
          this.localStream &&
          this.callAccepted) { // CRITICAL: Only create offer after call is accepted
        console.log('🎯 INITIATOR: Answerer is ready, creating offer now...');
        setTimeout(() => {
          this.createOffer().catch(err => {
            console.error('❌ Failed to create offer after ready signal:', err);
            showToast('Failed to connect call', 'error');
          });
        }, 800);
      } else {
        console.log('⚠️ INITIATOR: Not creating offer because:', {
          isInitiator: this.isInitiator,
          consultationIdMatch: this.consultationId === data.consultationId,
          offerAlreadyCreated: this.offerCreated,
          hasPeerConnection: !!this.peerConnection,
          hasLocalStream: !!this.localStream,
          callAccepted: this.callAccepted,
        });
      }
    });

    console.log('✅ WebRTC socket listeners set up successfully');
    
    // Video upgrade request/accept/reject listeners
    socket.on('consultation:video-upgrade-request', data => {
      console.log('📹 Received video upgrade request:', data);
      console.log('📹 Current consultationId:', this.consultationId);
      console.log('📹 Callback exists:', !!this.onVideoUpgradeRequest);
      if (this.consultationId === data.consultationId) {
        console.log('📹 Consultation ID matches, triggering callback...');
        // Trigger callback to show upgrade modal
        if (this.onVideoUpgradeRequest) {
          this.onVideoUpgradeRequest(data);
          console.log('📹 Callback triggered successfully');
        } else {
          console.warn('⚠️ onVideoUpgradeRequest callback not set!');
        }
      } else {
        console.log('📹 Consultation ID mismatch, ignoring request');
      }
    });

    socket.on('consultation:video-upgrade-accepted', async data => {
      console.log('📹 Video upgrade accepted by other party:', data);
      if (this.consultationId === data.consultationId) {
        console.log('📹 Initiator: Waiting for video upgrade offer from accepter...');
        // Don't switch to video yet - wait for the offer with video tracks
        // The accepter will send webrtc:video-upgrade-offer after switching
        this.onNotification?.('Other party accepted video upgrade', 'success');
      }
    });

    socket.on('consultation:video-upgrade-rejected', data => {
      console.log('📹 Video upgrade rejected by other party:', data);
      if (this.consultationId === data.consultationId) {
        this.onNotification?.('Video upgrade was declined', 'info');
      }
    });

    // Video upgrade offer listener (when receiver accepts and sends new offer with video)
    socket.on('webrtc:video-upgrade-offer', async data => {
      console.log('🚨🚨🚨 INITIATOR: VIDEO UPGRADE OFFER LISTENER TRIGGERED 🚨🚨🚨');
      console.log('📹 INITIATOR: Received video upgrade offer from accepter:', data);
      console.log('📹 INITIATOR: Current consultation ID:', this.consultationId);
      console.log('📹 INITIATOR: Offer consultation ID:', data.consultationId);
      console.log('📹 INITIATOR: IDs match:', this.consultationId === data.consultationId);
      
      if (this.consultationId === data.consultationId) {
        console.log('📹 INITIATOR: Processing video upgrade offer...');
        console.log('📹 INITIATOR: Current mode before switch:', this.mode);
        console.log('📹 INITIATOR: Has peer connection:', !!this.peerConnection);
        console.log('📹 INITIATOR: Has local stream:', !!this.localStream);
        console.log('📹 INITIATOR: Current signaling state:', this.peerConnection?.signalingState);
        
        try {
          // Set flag to indicate we're processing a video upgrade
          this.isProcessingVideoUpgrade = true;
          
          // Switch to video mode first
          console.log('📹 INITIATOR: Calling switchToVideo()...');
          const switchSuccess = await this.switchToVideo();
          console.log('📹 INITIATOR: switchToVideo() result:', switchSuccess);
          console.log('📹 INITIATOR: Mode after switch:', this.mode);
          
          // CRITICAL: Wait for tracks to be ready and ensure stable state
          console.log('📹 INITIATOR: Waiting for tracks to be ready...');
          await new Promise(resolve => setTimeout(resolve, 300));
          console.log('📹 INITIATOR: Tracks should be ready now');
          
          // CRITICAL: Ensure we're in stable state before processing offer
          console.log('📹 INITIATOR: Checking signaling state before processing offer...');
          const currentState = this.peerConnection.signalingState;
          console.log('📹 INITIATOR: Current signaling state:', currentState);
          
          if (currentState !== 'stable') {
            console.log('📹 INITIATOR: Not in stable state, waiting briefly...');
            await new Promise(resolve => setTimeout(resolve, 200));
          }
          
          // Handle the offer (this will set remote description and send answer)
          console.log('📹 INITIATOR: Calling handleOffer()...');
          await this.handleOffer(data.offer);
          console.log('📹 INITIATOR: handleOffer() completed');
          
          // Clear the flag
          this.isProcessingVideoUpgrade = false;
          
          console.log('✅ INITIATOR: Video upgrade offer processed successfully');
        } catch (error) {
          console.error('❌ INITIATOR: Error processing video upgrade offer:', error);
          console.error('❌ INITIATOR: Error stack:', error.stack);
          this.isProcessingVideoUpgrade = false;
          this.onNotification?.('Failed to start video', 'error');
        }
      } else {
        console.log('⚠️ INITIATOR: Consultation ID mismatch, ignoring offer');
      }
    });

    // Video upgrade answer listener (when initiator responds to upgrade offer)
    socket.on('webrtc:video-upgrade-answer', async data => {
      console.log('📹 RECEIVER: Received video upgrade answer:', data);
      console.log('📹 RECEIVER: Current consultation ID:', this.consultationId);
      console.log('📹 RECEIVER: Answer consultation ID:', data.consultationId);
      console.log('📹 RECEIVER: IDs match:', this.consultationId === data.consultationId);
      
      if (this.consultationId === data.consultationId) {
        console.log('📹 RECEIVER: Processing video upgrade answer...');
        console.log('📹 RECEIVER: Current signaling state:', this.peerConnection?.signalingState);
        console.log('📹 RECEIVER: Has remote description:', !!this.peerConnection?.remoteDescription);
        console.log('📹 RECEIVER: Connection state:', this.peerConnection?.connectionState);
        console.log('📹 RECEIVER: ICE connection state:', this.peerConnection?.iceConnectionState);
        
        try {
          await this.handleAnswer(data.answer);
          console.log('✅ RECEIVER: Video upgrade answer processed successfully');
          console.log('📹 RECEIVER: New signaling state:', this.peerConnection?.signalingState);
          console.log('📹 RECEIVER: New connection state:', this.peerConnection?.connectionState);
          console.log('📹 RECEIVER: New ICE connection state:', this.peerConnection?.iceConnectionState);
          
          // Force update connection state
          if (this.peerConnection?.connectionState === 'connected') {
            console.log('📹 RECEIVER: Connection is connected, updating state...');
            this.connectionState = 'connected';
            this.onConnectionStateChange?.('connected');
          }
        } catch (error) {
          console.error('❌ RECEIVER: Error processing video upgrade answer:', error);
          console.error('❌ RECEIVER: Error stack:', error.stack);
        }
      } else {
        console.log('⚠️ RECEIVER: Consultation ID mismatch, ignoring answer');
      }
    });
    
    // DEBUG: Test if socket is receiving events
    console.log('🧪 Testing socket event reception...');
    socket.emit('test-event', { message: 'Testing from webrtcService' });
    
    // DEBUGGING: Test socket connectivity
    console.log('🔍 Testing socket connectivity...');
    socket.emit('ping', 'webrtc-test', (response) => {
      console.log('🏓 Socket ping response:', response);
    });
    
    // Test consultation room events
    socket.emit('test-consultation-event', {
      consultationId: this.consultationId,
      message: 'WebRTC service testing connectivity'
    });
  }

  // Create WebRTC peer connection (matching web app)
  createPeerConnection() {
    console.log('🔗 Creating peer connection...');

    if (!webrtcAvailable || !RTCPeerConnection) {
      const errorDetails =
        webrtcError ||
        'WebRTC not available - react-native-webrtc not installed or not working';
      const error = new Error(
        `Failed to initialize peer connection: ${errorDetails}`,
      );
      console.error('❌ WebRTC Error:', error.message);

      // Provide actionable error messages
      if (errorDetails.includes('not found')) {
        console.error(
          '💡 Fix: Install WebRTC library - npm install react-native-webrtc',
        );
      } else if (errorDetails.includes('Missing components')) {
        console.error(
          '💡 Fix: Reinstall WebRTC library - npm install react-native-webrtc && npx react-native clean',
        );
      } else if (errorDetails.includes('test failed')) {
        console.error(
          '💡 Fix: Test on real device (not emulator) or check device compatibility',
        );
      }

      throw error;
    }

    try {
      console.log(
        '🔗 Using configuration:',
        JSON.stringify(this.configuration, null, 2),
      );
      this.peerConnection = new RTCPeerConnection(this.configuration);
      console.log('✅ Peer connection created successfully');

      // Verify the peer connection was created properly
      if (!this.peerConnection) {
        throw new Error('Peer connection creation returned null');
      }

      console.log('🔍 Peer connection initial state:', {
        connectionState: this.peerConnection.connectionState,
        signalingState: this.peerConnection.signalingState,
        iceConnectionState: this.peerConnection.iceConnectionState,
        iceGatheringState: this.peerConnection.iceGatheringState,
      });
    } catch (error) {
      console.error('❌ Failed to create peer connection:', error);

      // Provide specific error guidance
      if (error.message.includes('Constructor')) {
        throw new Error(
          `Failed to initialize peer connection: RTCPeerConnection constructor failed. Check WebRTC library installation.`,
        );
      } else if (error.message.includes('iceServers')) {
        throw new Error(
          `Failed to initialize peer connection: Invalid ICE server configuration. Check network connectivity.`,
        );
      } else if (error.message.includes('not supported')) {
        throw new Error(
          `Failed to initialize peer connection: WebRTC not supported on this device. Try on a real device.`,
        );
      } else {
        throw new Error(
          `Failed to initialize peer connection: ${error.message}`,
        );
      }
    }

    // Handle ICE candidates
    this.peerConnection.onicecandidate = event => {
      if (event.candidate) {
        console.log('🧊 ICE candidate generated');

        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          // CRITICAL FIX: Send ICE candidates in web-compatible format for mobile-to-web calls
          const candidateData = {
            consultationId: this.consultationId,
            candidate: event.candidate,
            from: 'mobile-client',
            timestamp: new Date().toISOString(),
          };

          // Send in both formats for cross-platform compatibility
          socket.emit('webrtc:ice-candidate', candidateData);
          socket.emit('ice-candidate', candidateData);
        } else {
          // Queue ICE candidates if socket not ready
          this.queuedIceCandidates.push(event.candidate);
        }
      } else {
        console.log('🧊 ICE gathering complete');

        // Send any queued candidates
        if (this.queuedIceCandidates.length > 0) {
          const socket = chatSocketService.getSocket();
          if (socket && socket.connected) {
            this.queuedIceCandidates.forEach(candidate => {
              // CRITICAL FIX: Send queued ICE candidates in web-compatible format
              const candidateData = {
                consultationId: this.consultationId,
                candidate: candidate,
                from: 'mobile-client',
                timestamp: new Date().toISOString(),
              };

              // Send in both formats for cross-platform compatibility
              socket.emit('webrtc:ice-candidate', candidateData);
              socket.emit('ice-candidate', candidateData);
            });
            this.queuedIceCandidates = [];
          }
        }
      }
    };

    // Handle remote stream using modern API
    this.peerConnection.ontrack = event => {
      console.log('🎥 Remote track received!', {
        kind: event.track.kind,
        hasStreams: !!(event.streams && event.streams[0]),
        streamCount: event.streams ? event.streams.length : 0,
        trackId: event.track.id,
        trackLabel: event.track.label,
        trackEnabled: event.track.enabled,
        trackReadyState: event.track.readyState,
        trackMuted: event.track.muted,
      });

      // CRITICAL FIX: Always create/update remote stream when track is received
      if (event.streams && event.streams[0]) {
        // Use the stream provided with the track
        const incomingStream = event.streams[0];
        console.log('🎥 Using provided remote stream:', {
          id: incomingStream.id,
          videoTracks: incomingStream.getVideoTracks().length,
          audioTracks: incomingStream.getAudioTracks().length,
          active: incomingStream.active,
        });
        
        // CRITICAL FIX: Check if this is a video track
        if (event.track.kind === 'video') {
          console.log('🎥 VIDEO TRACK RECEIVED - This should display video!');
          console.log('🎥 Video track details:', {
            id: event.track.id,
            label: event.track.label,
            enabled: event.track.enabled,
            muted: event.track.muted,
            readyState: event.track.readyState,
          });
          
          // CRITICAL: Try to get video track settings
          try {
            const settings = event.track.getSettings();
            console.log('🎥 Video track settings:', settings);
          } catch (e) {
            console.log('⚠️ Could not get video track settings:', e.message);
          }
        }
        
        // CRITICAL: Always update remote stream reference and ensure it's not null
        this.remoteStream = incomingStream;
        
        // CRITICAL FIX: Force enable all tracks immediately
        const allTracks = this.remoteStream.getTracks();
        allTracks.forEach((track, index) => {
          console.log(`🎥 Remote ${track.kind} track ${index}:`, {
            id: track.id,
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
          });
          
          // Force enable the track
          if (!track.enabled) {
            track.enabled = true;
            console.log(`✅ Forced enable remote ${track.kind} track ${index}`);
          }
          
          // Force unmute if muted
          if (track.muted) {
            console.log(`⚠️ Remote ${track.kind} track ${index} is muted (hardware level)`);
          }
        });
        
        // Verify stream is valid before callback
        if (this.remoteStream && this.remoteStream.getTracks().length > 0) {
          console.log('🎥 Calling onRemoteStream callback with valid stream');
          this.onRemoteStream?.(this.remoteStream);
          
          // CRITICAL FIX: Force trigger callback again after a delay to ensure UI updates
          setTimeout(() => {
            if (this.remoteStream && this.onRemoteStream) {
              console.log('🎥 Re-triggering onRemoteStream callback to ensure UI update');
              this.onRemoteStream(this.remoteStream);
            }
          }, 500);
          
          // CRITICAL FIX: Double-check video tracks after a short delay
          setTimeout(() => {
            this.ensureVideoTracksEnabled();
            console.log('🎥 Video tracks re-checked and enabled after 1 second');
            
            // CRITICAL FIX: Force trigger callback again after ensuring tracks are enabled
            if (this.remoteStream && this.onRemoteStream) {
              console.log('🎥 Re-triggering onRemoteStream callback after track verification');
              this.onRemoteStream(this.remoteStream);
            }
          }, 1000);
        } else {
          console.log('⚠️ Remote stream is invalid, not calling callback');
        }
        
      } else {
        // CRITICAL FIX: Create remote stream from individual tracks
        console.log('🎥 Creating remote stream from individual track');
        
        if (!this.remoteStream) {
          this.remoteStream = new MediaStream();
          console.log('🎥 Created new MediaStream for remote');
        }
        
        // Ensure track is valid before adding
        if (event.track && event.track.readyState === 'live') {
          // Check if track already exists in stream
          const existingTrack = this.remoteStream.getTracks().find(
            t => t.id === event.track.id
          );
          
          if (!existingTrack) {
            // Add track to remote stream
            this.remoteStream.addTrack(event.track);
            console.log('🎥 Added track to remote stream:', {
              streamId: this.remoteStream.id,
              totalTracks: this.remoteStream.getTracks().length,
              videoTracks: this.remoteStream.getVideoTracks().length,
              audioTracks: this.remoteStream.getAudioTracks().length,
              active: this.remoteStream.active,
            });
            
            // Force enable the track
            if (!event.track.enabled) {
              event.track.enabled = true;
              console.log(`✅ Forced enable ${event.track.kind} track`);
            }
            
            // CRITICAL: Only notify callback if stream has tracks and is active
            if (this.remoteStream.getTracks().length > 0 && this.remoteStream.active) {
              console.log('🎥 Calling onRemoteStream callback with updated stream');
              this.onRemoteStream?.(this.remoteStream);
              
              // CRITICAL FIX: Force trigger callback again after a delay to ensure UI updates
              setTimeout(() => {
                if (this.remoteStream && this.onRemoteStream) {
                  console.log('🎥 Re-triggering onRemoteStream callback to ensure UI update');
                  this.onRemoteStream(this.remoteStream);
                }
              }, 500);
              
              // CRITICAL FIX: Double-check video tracks after a short delay
              setTimeout(() => {
                this.ensureVideoTracksEnabled();
                console.log('🎥 Video tracks re-checked and enabled after 1 second');
                
                // CRITICAL FIX: Force trigger callback again after ensuring tracks are enabled
                if (this.remoteStream && this.onRemoteStream) {
                  console.log('🎥 Re-triggering onRemoteStream callback after track verification');
                  this.onRemoteStream(this.remoteStream);
                }
              }, 1000);
            }
          } else {
            console.log('⚠️ Track already exists in remote stream, skipping');
          }
        } else {
          console.log('⚠️ Track is not live, not adding to remote stream:', {
            hasTrack: !!event.track,
            readyState: event.track?.readyState,
          });
        }
      }
      
      // CRITICAL FIX: Add track event listeners for debugging and recovery
      event.track.onended = () => {
        console.log('🎥 Remote track ended:', event.track.kind);
        // If track ends unexpectedly, try to refresh remote stream
        setTimeout(() => {
          console.log('🔄 Attempting to refresh remote stream after track ended');
          this.forceRefreshRemoteStream().catch(err => {
            console.error('❌ Failed to refresh remote stream:', err);
          });
        }, 1000);
      };
      
      event.track.onmute = () => {
        console.log('🎥 Remote track muted:', event.track.kind);
        
        // CRITICAL FIX: Try to handle muted video track
        if (event.track.kind === 'video') {
          console.log('⚠️ Remote VIDEO track muted - attempting recovery...');
          
          // Try to refresh the remote stream
          setTimeout(() => {
            if (event.track.muted) {
              console.log('🔄 Video track still muted after 1s, forcing stream refresh...');
              this.forceRefreshRemoteStream().catch(err => {
                console.error('❌ Failed to refresh remote stream:', err);
              });
              
              // Also try to re-enable the track
              if (!event.track.enabled) {
                event.track.enabled = true;
                console.log('✅ Re-enabled muted video track');
              }
            }
          }, 1000);
          
          // Check again after 2 seconds
          setTimeout(() => {
            if (event.track.muted) {
              console.log('⚠️ Video track still muted after 2s - this may be sender-side issue');
              console.log('🔍 Track details:', {
                id: event.track.id,
                kind: event.track.kind,
                enabled: event.track.enabled,
                muted: event.track.muted,
                readyState: event.track.readyState,
              });
              
              // Notify user about the issue
              this.onNotification?.(
                'Remote video temporarily unavailable',
                'warning'
              );
            }
          }, 2000);
        }
      };
      
      event.track.onunmute = () => {
        console.log('🎥 Remote track unmuted:', event.track.kind);
        
        // CRITICAL FIX: Force trigger callback when track is unmuted
        if (this.remoteStream && this.onRemoteStream) {
          console.log('🎥 Triggering onRemoteStream callback after track unmuted');
          this.onRemoteStream(this.remoteStream);
        }
      };
    };

    // Handle connection state changes
    this.peerConnection.onconnectionstatechange = () => {
      // Add null check to prevent errors after cleanup
      if (!this.peerConnection) return;

      const state = this.peerConnection.connectionState;
      console.log('🔗 MOBILE: Peer connection state changed:', state);

      this.connectionState = state;
      this.onConnectionStateChange?.(state);

      if (state === 'connected') {
        console.log('✅ MOBILE: Peer connection CONNECTED - call established!');
        this.isConnecting = false;
        this.reconnectAttempts = 0;

        // Start call timer
        if (!this.callStartTime) {
          this.callStartTime = new Date();
          this.startCallTimer();
        }

        // CRITICAL FIX: Ensure video tracks are enabled when connection establishes
        if (this.localStream && this.mode === 'video') {
          console.log('🎥 CONNECTION: Ensuring video tracks are enabled...');
          const videoTracks = this.localStream.getVideoTracks();
          videoTracks.forEach((track, index) => {
            track.enabled = true;
            console.log(`✅ CONNECTION: Video track ${index} enabled:`, track.enabled);
          });
          
          // CRITICAL: Ensure video senders are properly configured
          setTimeout(async () => {
            console.log('🎥 CONNECTION: Ensuring video senders are active...');
            await this.ensureVideoSendersActive();
          }, 200);
          
          // Force trigger local stream callback
          setTimeout(() => {
            console.log('🎥 CONNECTION: Re-triggering local stream callback...');
            this.onLocalStream?.(this.localStream);
          }, 500);
        }

        // CRITICAL FIX: Force refresh remote stream to ensure video is flowing
        setTimeout(() => {
          console.log('🎥 Forcing remote stream refresh after connection established...');
          this.forceRefreshRemoteStream().catch(err => {
            console.error('❌ Failed to refresh remote stream:', err);
          });
        }, 1000);

        this.onNotification?.('Call connected successfully!', 'success');
      } else if (state === 'connecting') {
        console.log('🔄 MOBILE: Peer connection CONNECTING...');
        this.isConnecting = true;
              } else if (state === 'disconnected') {
        console.log('⚠️ MOBILE: Peer connection DISCONNECTED');
        this.onNotification?.(
          'Connection lost, attempting to reconnect...',
          'warning',
        );
        this.attemptReconnection();
      } else if (state === 'failed') {
        console.log('❌ MOBILE: Peer connection FAILED');
        this.isConnecting = false;
        this.onNotification?.(
          'Call connection failed. Please try again.',
          'error',
        );
        this.handleConnectionFailure();
      } else if (state === 'closed') {
        console.log('🔚 MOBILE: Peer connection CLOSED');
        this.isConnecting = false;
        this.onNotification?.('Call ended', 'info');
        this.cleanup();
      }
    };

    // Handle ICE connection state changes
    this.peerConnection.oniceconnectionstatechange = () => {
      // Add null check to prevent errors after cleanup
      if (!this.peerConnection) return;

      const state = this.peerConnection.iceConnectionState;
      console.log('🧊 MOBILE: ICE connection state changed:', state);

      this.iceConnectionState = state;
      this.onIceConnectionStateChange?.(state);

      if (state === 'connected' || state === 'completed') {
        console.log('✅ MOBILE: ICE connection established - media can flow!');
        this.isConnecting = false;

        // CRITICAL FIX: Set peer connection state to connected when ICE connects
        // This ensures the UI updates properly
        if (this.connectionState !== 'connected') {
          console.log(
            '🔧 MOBILE: Updating connection state to connected via ICE',
          );
          this.connectionState = 'connected';
          this.onConnectionStateChange?.('connected');
        }

        // CRITICAL FIX: Ensure LOCAL video tracks are enabled and transmitting
        if (this.localStream && this.mode === 'video') {
          console.log('🎥 ICE CONNECTED: Ensuring LOCAL video tracks are enabled and transmitting...');
          const videoTracks = this.localStream.getVideoTracks();
          videoTracks.forEach((track, index) => {
            track.enabled = true;
            console.log(`✅ ICE CONNECTED: Local video track ${index} enabled:`, track.enabled);
            console.log(`📊 ICE CONNECTED: Track state - readyState: ${track.readyState}, muted: ${track.muted}`);
          });
          
          // CRITICAL: Ensure video senders are properly configured
          setTimeout(async () => {
            console.log('🎥 ICE CONNECTED: Ensuring video senders are active...');
            await this.ensureVideoSendersActive();
          }, 300);
          
          // Force trigger local stream callback to ensure UI is updated
          setTimeout(() => {
            console.log('🎥 ICE CONNECTED: Re-triggering local stream callback...');
            this.onLocalStream?.(this.localStream);
          }, 500);
        }

        // CRITICAL FIX: Force refresh remote stream to ensure video is flowing
        setTimeout(() => {
          console.log('🎥 Forcing remote stream refresh after ICE connection...');
          this.forceRefreshRemoteStream().catch(err => {
            console.error('❌ Failed to refresh remote stream:', err);
          });
        }, 1500);

        this.onNotification?.('Connection established!', 'success');
      } else if (state === 'checking') {
        console.log('🔍 MOBILE: ICE checking connection paths...');
        this.isConnecting = true;
                
        // CRITICAL FIX: Add timeout for checking state
        setTimeout(() => {
          if (this.peerConnection && this.peerConnection.iceConnectionState === 'checking') {
            console.log('⚠️ MOBILE: ICE still checking after 15s, may need ICE restart');
            // Log ICE candidates for debugging
            this.logIceCandidateStatus();
            
            // Try to force ICE restart if stuck
            console.log('🔄 MOBILE: Attempting ICE restart due to stuck checking state...');
            this.forceIceRestart().catch(err => {
              console.error('❌ MOBILE: ICE restart failed:', err);
            });
          }
        }, 15000);
      } else if (state === 'failed') {
        console.log('❌ MOBILE: ICE connection failed');
        this.isConnecting = false;
        this.onNotification?.('Connection failed. Retrying...', 'warning');
        this.attemptReconnection();
      } else if (state === 'disconnected') {
        console.log('⚠️ MOBILE: ICE connection disconnected');
        this.onNotification?.(
          'Connection interrupted, reconnecting...',
          'warning',
        );

        // Attempt ICE restart after a short delay
        setTimeout(() => {
          if (
            this.peerConnection &&
            this.peerConnection.iceConnectionState === 'disconnected'
          ) {
            console.log('🔄 MOBILE: Attempting ICE restart...');
            try {
              this.peerConnection.restartIce();
            } catch (error) {
              console.error('❌ MOBILE: ICE restart failed:', error);
              this.attemptReconnection();
            }
          }
        }, 5000); // Increased delay to 5 seconds to allow for network recovery
      } else if (state === 'closed') {
        console.log('🔚 MOBILE: ICE connection closed');
        // Don't automatically cleanup on closed state, let the app handle it
      }
    };

    console.log('✅ Peer connection created');
  }

  // Start local media (camera/microphone) like web app
  async startLocalMedia(mode = 'audio') {
    try {
      console.log('🎤 Starting local media...', { mode });

      // OPTIMIZED: Permissions should already be granted at this point
      // Only do a quick check without requesting
      const hasPermissions = await this.checkPermissions(mode);
      if (!hasPermissions) {
        console.log('⚠️ Permissions check failed during media start');
        throw new Error(
          'Camera/microphone permissions required for video calls',
        );
      }

      // OPTIMIZED: Better video constraints for smooth video
      const constraints = {
        video:
          mode === 'video'
            ? {
                width: { ideal: 640, min: 320, max: 1280 },
                height: { ideal: 480, min: 240, max: 720 },
                frameRate: { ideal: 24, min: 15, max: 30 },
                facingMode: 'user',
                aspectRatio: { ideal: 1.333 }, // 4:3 ratio
              }
            : false,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          sampleRate: 48000, // Better audio quality
          channelCount: 1, // Mono for better bandwidth
        },
      };

      console.log('🎤 Requesting media with constraints:', constraints);
      this.localStream = await mediaDevices.getUserMedia(constraints);
      console.log('✅ Local media started successfully');

      // CRITICAL FIX: Verify and log video track status
      const videoTracks = this.localStream.getVideoTracks();
      const audioTracks = this.localStream.getAudioTracks();
      
      console.log('🎥 Local stream tracks:', {
        videoCount: videoTracks.length,
        audioCount: audioTracks.length,
        streamId: this.localStream.id,
        active: this.localStream.active,
      });
      
      // OPTIMIZED: Enable tracks once, no delays
      videoTracks.forEach((track, index) => {
        track.enabled = true;
        console.log(`✅ Video track ${index} enabled`);
      });
      
      audioTracks.forEach((track, index) => {
        track.enabled = true;
      });
      
      // CRITICAL FIX: Don't start video track monitoring - it can interfere with normal operation
      // The track state is managed by user toggles only
      // if (mode === 'video') {
      //   this.isVideoManuallyDisabled = false;
      //   this.startVideoTrackMonitoring();
      // }

      // Add tracks to peer connection using modern API
      if (this.peerConnection) {
        // CRITICAL FIX: Verify peer connection state before adding tracks
        console.log('📡 Peer connection state before adding tracks:', {
          signalingState: this.peerConnection.signalingState,
          connectionState: this.peerConnection.connectionState,
          iceConnectionState: this.peerConnection.iceConnectionState,
        });
        
        this.localStream.getTracks().forEach(track => {
          console.log(`📡 Adding ${track.kind} track to peer connection:`, {
            id: track.id,
            enabled: track.enabled,
            readyState: track.readyState,
            muted: track.muted,
          });
          
          // Check if track already exists before adding
          const existingSenders = this.peerConnection.getSenders();
          const trackAlreadyAdded = existingSenders.some(
            sender => sender.track && sender.track.id === track.id
          );
          
          if (trackAlreadyAdded) {
            console.log(`⚠️ Track ${track.kind} already added, skipping`);
          } else {
            this.peerConnection.addTrack(track, this.localStream);
            console.log(`✅ Added ${track.kind} track to peer connection (enabled: ${track.enabled})`);
          }
        });
        
        // Verify tracks were added
        const senders = this.peerConnection.getSenders();
        console.log('📡 Peer connection senders after adding tracks:', {
          totalSenders: senders.length,
          videoSenders: senders.filter(s => s.track?.kind === 'video').length,
          audioSenders: senders.filter(s => s.track?.kind === 'audio').length,
        });
        
        console.log('✅ All tracks added to peer connection');
      }

      // CRITICAL FIX: Ensure stream is fully ready before triggering callback
      // Wait for video tracks to be in 'live' state
      if (mode === 'video') {
        const videoTracks = this.localStream.getVideoTracks();
        if (videoTracks.length > 0) {
          const videoTrack = videoTracks[0];
          
          // Wait for track to be live
          if (videoTrack.readyState !== 'live') {
            console.log('📹 Waiting for video track to be live...');
            await new Promise((resolve) => {
              const checkInterval = setInterval(() => {
                if (videoTrack.readyState === 'live') {
                  console.log('✅ Video track is now live');
                  clearInterval(checkInterval);
                  resolve();
                }
              }, 100);
              
              // Timeout after 3 seconds
              setTimeout(() => {
                clearInterval(checkInterval);
                console.log('⚠️ Video track live check timeout, proceeding anyway');
                resolve();
              }, 3000);
            });
          } else {
            console.log('✅ Video track already live');
          }
        }
      }
      
      // CRITICAL FIX: Trigger callback immediately for faster UI update
      console.log('📹 Triggering onLocalStream callback with ready stream');
      this.onLocalStream?.(this.localStream);
      
      // CRITICAL FIX: Trigger again after a short delay to ensure UI picks it up
      setTimeout(() => {
        console.log('📹 Re-triggering onLocalStream callback to ensure UI update');
        this.onLocalStream?.(this.localStream);
      }, 200);
      
      return this.localStream;
    } catch (error) {
      console.error('❌ Error starting local media:', error);

      // Handle specific error types
      if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
        this.onNotification?.(
          'Camera/microphone access denied. Please allow permissions in app settings.',
          'error',
        );
      } else if (error.name === 'NotFoundError') {
        this.onNotification?.(
          'Camera/microphone not found on this device.',
          'error',
        );
      } else if (error.name === 'NotReadableError') {
        this.onNotification?.(
          'Camera/microphone is being used by another app.',
          'error',
        );
      } else {
        this.onNotification?.(
          'Failed to access camera/microphone. Please try again.',
          'error',
        );
      }

      this.onError?.(error);
      throw error;
    }
  }

  // Create and send offer (for initiator) like web app
  async createOffer() {
    // CRITICAL FIX: Prevent concurrent offer creation
    if (this.isCreatingOffer) {
      console.log('⚠️ Already creating an offer - ignoring duplicate request');
      return;
    }
    
    this.isCreatingOffer = true;
    
    try {
      console.log('📞 Creating WebRTC offer...');
      console.log('🎯 Offer creation context:', {
        hasLocalStream: !!this.localStream,
        hasPeerConnection: !!this.peerConnection,
        consultationId: this.consultationId,
        isInitiator: this.isInitiator,
        mode: this.mode,
        connectionState: this.connectionState,
        signalingState: this.peerConnection?.signalingState,
        offerCreated: this.offerCreated,
        hasRemoteDescription: !!this.peerConnection?.remoteDescription,
      });

      if (!this.peerConnection) {
        throw new Error('Peer connection not initialized');
      }

      if (!this.consultationId) {
        console.error('❌ No consultation ID available for offer');
        throw new Error('No consultation ID available for offer');
      }

      // CRITICAL FIX: More robust duplicate prevention
      if (this.offerCreated) {
        console.log('⚠️ Offer already created, skipping duplicate');
        return;
      }

      // Check if we already have a remote description (avoid duplicate offers)
      if (this.peerConnection.remoteDescription) {
        console.log('⚠️ Remote description already exists, skipping offer creation');
        return;
      }

      // CRITICAL FIX: Check signaling state before creating offer
      const currentState = this.peerConnection.signalingState;
      if (currentState === 'have-local-offer') {
        console.log('⚠️ Already have local offer, skipping duplicate');
        return;
      } else if (currentState !== 'stable') {
        console.log(`⚠️ Cannot create offer in signaling state: ${currentState}`);
        return;
      }

      // Mark offer as being created BEFORE actual creation to prevent race conditions
      this.offerCreated = true;

      // Ensure video tracks are enabled before creating offer
      if (this.localStream && this.mode === 'video') {
        const videoTracks = this.localStream.getVideoTracks();
        console.log('🎥 Pre-offer video track check:', {
          videoTrackCount: videoTracks.length,
          allEnabled: videoTracks.every(track => track.enabled),
        });
        
        // Enable video tracks for offer
        videoTracks.forEach((track, index) => {
          track.enabled = true;
          console.log(`✅ Enabled video track ${index} before offer`);
        });
        
        // CRITICAL FIX: Verify senders have enabled video tracks
        const senders = this.peerConnection.getSenders();
        const videoSenders = senders.filter(s => s.track?.kind === 'video');
        console.log(`🎥 Video senders before offer: ${videoSenders.length}`);
        
        videoSenders.forEach((sender, index) => {
          if (sender.track && !sender.track.enabled) {
            sender.track.enabled = true;
            console.log(`✅ Force enabled video sender ${index} before offer`);
          }
        });
      }

      console.log('📞 Creating offer for consultation:', this.consultationId);

      // OPTIMIZED: Create offer with better video quality options
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: this.mode === 'video',
        voiceActivityDetection: true, // Better audio quality
        iceRestart: false, // Don't restart ICE unless needed
      });
      
      // CRITICAL FIX: Log SDP to verify video is included
      console.log('📞 Offer SDP preview:', {
        type: offer.type,
        hasVideo: offer.sdp.includes('m=video'),
        hasAudio: offer.sdp.includes('m=audio'),
        sdpLines: offer.sdp.split('\n').length,
      });

      await this.peerConnection.setLocalDescription(offer);
      console.log('✅ Local description set (offer)');

      // Send offer via socket
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        console.log('📤 Sending offer to consultation:', this.consultationId);

        // CRITICAL FIX: Send offer in web-compatible format for mobile-to-web calls
        const offerData = {
          consultationId: this.consultationId,
          offer: offer,
          from: 'mobile-client',
          type: this.mode,
          timestamp: new Date().toISOString(),
        };

        // Primary format for web app compatibility (MOST IMPORTANT)
        socket.emit('webrtc:offer', offerData);

        // Alternative format for mobile-to-mobile compatibility
        socket.emit('offer', offerData);

        console.log(
          '📤 Offer sent in both formats for cross-platform compatibility:',
          offerData,
        );
        
        // Update connection state to indicate we're waiting for answer
        this.connectionState = 'connecting';
        this.onConnectionStateChange?.('connecting');

        // CRITICAL FIX: Add timeout for answer - if no answer received in 30 seconds, show error
        this.answerTimeout = setTimeout(() => {
          if (this.connectionState === 'connecting' && !this.peerConnection?.remoteDescription) {
            console.log('⏰ No answer received within 30 seconds');
            showToast('No response from other party', 'error');
            this.onNotification?.('Call not answered - please try again', 'error');
          }
        }, 30000);
      } else {
        // Reset flag if sending failed
        this.offerCreated = false;
        throw new Error('Socket not connected');
      }
    } catch (error) {
      console.error('❌ Error creating offer:', error);
      // Reset flag on error
      this.offerCreated = false;
      this.onError?.(error);
      throw error;
    } finally {
      // CRITICAL FIX: Always release the lock
      this.isCreatingOffer = false;
    }
  }

  // Handle received offer like web app
  async handleOffer(offer) {
    // CRITICAL FIX: Prevent concurrent offer processing
    if (this.isProcessingOffer) {
      console.log('⚠️ Already processing an offer - ignoring duplicate');
      return;
    }
    
    this.isProcessingOffer = true;
    
    try {
      console.log('📞 Handling WebRTC offer...', {
        signalingState: this.peerConnection?.signalingState,
        hasRemoteDescription: !!this.peerConnection?.remoteDescription,
        offerType: offer?.type,
        offerSdp: offer?.sdp ? 'present' : 'missing',
      });

      if (!this.peerConnection) {
        console.error('❌ Peer connection not initialized for offer');
        showToast('Call setup error - please try again', 'error');
        return;
      }

      // Validate offer object
      if (!offer || !offer.type || !offer.sdp) {
        console.error('❌ Invalid offer received:', offer);
        showToast('Invalid call offer received', 'error');
        return;
      }

      // CRITICAL FIX: Check current signaling state FIRST
      const currentState = this.peerConnection.signalingState;
      console.log('📞 Current signaling state before offer:', currentState);

      // CRITICAL FIX: Allow renegotiation during video upgrade
      // If we're processing a video upgrade, we MUST accept the new offer even if we have a remote description
      if (currentState === 'stable' && this.peerConnection.remoteDescription && !this.isProcessingVideoUpgrade) {
        console.log('⚠️ Already in stable state with remote description - ignoring duplicate offer');
        return;
      }
      
      // If processing video upgrade, allow the renegotiation
      if (this.isProcessingVideoUpgrade) {
        console.log('📹 CRITICAL: Processing video upgrade - allowing renegotiation');
      }

      // CRITICAL FIX: If in have-remote-offer state, we're already processing an offer
      if (currentState === 'have-remote-offer') {
        console.log('⚠️ Already processing an offer - ignoring duplicate');
        return;
      }

      // CRITICAL FIX: Handle glare condition (both sides sent offers)
      if (currentState === 'have-local-offer') {
        console.log('🔄 Glare condition detected - both sides sent offers');
        
        // Mobile always acts as answerer in glare condition
        try {
          console.log('🔄 Rolling back local offer to accept remote offer...');
          await this.peerConnection.setLocalDescription({ type: 'rollback' });
          console.log('✅ Rolled back to stable state');
          
          // Reset offer flag
          this.offerCreated = false;
          this.isCreatingOffer = false;
          
          // Wait for state to stabilize
          await new Promise(resolve => setTimeout(resolve, 100));
          
          // Verify we're back in stable state
          if (this.peerConnection.signalingState !== 'stable') {
            console.error('❌ Failed to return to stable state after rollback');
            throw new Error('Rollback did not return to stable state');
          }
        } catch (rollbackError) {
          console.error('❌ Rollback failed:', rollbackError);
          
          // Last resort: reset peer connection
          console.log('🔄 Attempting full peer connection reset...');
          try {
            await this.resetPeerConnection();
            console.log('✅ Peer connection reset successfully');
            
            // Wait for new peer connection to be ready
            await new Promise(resolve => setTimeout(resolve, 200));
          } catch (resetError) {
            console.error('❌ Peer connection reset failed:', resetError);
            showToast('Call connection error - please try again', 'error');
            return;
          }
        }
      }

      // CRITICAL FIX: Only proceed if in stable state
      if (this.peerConnection.signalingState !== 'stable') {
        console.error(`❌ Cannot process offer in state: ${this.peerConnection.signalingState}`);
        showToast('Call connection not ready - please try again', 'error');
        return;
      }

      console.log('📞 Setting remote description (offer)...');
      try {
        await this.peerConnection.setRemoteDescription(
          new RTCSessionDescription(offer),
        );
        console.log('✅ Remote description set (offer)');
        console.log('📞 New signaling state:', this.peerConnection.signalingState);
      } catch (setRemoteError) {
        console.error('❌ Failed to set remote description:', setRemoteError);
        
        // Check if error is due to wrong state
        if (setRemoteError.message.includes('stable') || 
            setRemoteError.message.includes('InvalidStateError')) {
          console.log('ℹ️ Offer already processed or connection established');
          return;
        }
        
        showToast('Failed to process call offer', 'error');
        return;
      }

      // CRITICAL FIX: Verify we're in correct state before creating answer
      if (this.peerConnection.signalingState !== 'have-remote-offer') {
        console.error(`❌ Wrong state for creating answer: ${this.peerConnection.signalingState}`);
        return;
      }

      console.log('📞 Creating answer...');
      let answer;
      try {
        // OPTIMIZED: Create answer with better video quality options
        answer = await this.peerConnection.createAnswer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: this.mode === 'video',
          voiceActivityDetection: true, // Better audio quality
        });
        console.log('✅ Answer created successfully');
      } catch (createAnswerError) {
        console.error('❌ Failed to create answer:', createAnswerError);
        showToast('Failed to create call answer', 'error');
        return;
      }
      
      // CRITICAL FIX: Verify state again before setting local description
      if (this.peerConnection.signalingState !== 'have-remote-offer') {
        console.error(`❌ State changed before setting answer: ${this.peerConnection.signalingState}`);
        console.log('ℹ️ Connection may already be established');
        return;
      }
      
      console.log('📞 Setting local description (answer)...');
      try {
        await this.peerConnection.setLocalDescription(answer);
        console.log('✅ Local description set (answer)');
        console.log('📞 Final signaling state:', this.peerConnection.signalingState);
      } catch (setLocalError) {
        console.error('❌ Failed to set local description:', setLocalError);
        
        // Check if error is due to already being in stable state
        if (setLocalError.message.includes('stable') || 
            setLocalError.message.includes('InvalidStateError')) {
          console.log('ℹ️ Connection already established - ignoring error');
          return;
        }
        
        showToast('Failed to set call answer', 'error');
        return;
      }

      // Send answer via socket - CROSS-PLATFORM COMPATIBILITY
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        // CRITICAL FIX: Send answer in web-compatible format for mobile-to-web calls
        const answerData = {
          consultationId: this.consultationId,
          answer: answer,
          from: 'mobile-client',
          timestamp: new Date().toISOString(),
        };

        // CRITICAL: Check if this is a video upgrade answer
        if (this.isProcessingVideoUpgrade) {
          console.log('📹 Sending video upgrade answer...');
          socket.emit('webrtc:video-upgrade-answer', answerData);
          console.log('📤 Video upgrade answer sent:', {
            consultationId: answerData.consultationId,
            answerType: answerData.answer.type,
          });
        } else {
          // Send in both formats for cross-platform compatibility
          socket.emit('webrtc:answer', answerData);
          socket.emit('answer', answerData);
          console.log(
            '📤 Answer sent in both mobile and web formats for cross-platform compatibility:',
            {
              consultationId: answerData.consultationId,
              answerType: answerData.answer.type,
              from: answerData.from,
            },
          );
        }
        
              } else {
        console.error('❌ Socket not connected, cannot send answer');
        showToast('Connection error - please check your network', 'error');
        return;
      }

      // Process any queued ICE candidates
      await this.processQueuedIceCandidates();
      
      // CRITICAL FIX: Update connection state to indicate we're now connecting
      this.connectionState = 'connecting';
      this.onConnectionStateChange?.('connecting');
      
      // CRITICAL FIX: Ensure video tracks are enabled and being transmitted
      if (this.localStream && this.mode === 'video') {
        console.log('🎥 ANSWERER: Ensuring video tracks are enabled after answer...');
        const videoTracks = this.localStream.getVideoTracks();
        videoTracks.forEach((track, index) => {
          track.enabled = true;
          console.log(`✅ ANSWERER: Video track ${index} enabled:`, track.enabled);
        });
        
        // CRITICAL: Ensure video senders are properly configured
        setTimeout(async () => {
          console.log('🎥 ANSWERER: Ensuring video senders are active...');
          await this.ensureVideoSendersActive();
        }, 300);
        
        // CRITICAL: Force trigger local stream callback to ensure UI updates
        setTimeout(() => {
          console.log('🎥 ANSWERER: Re-triggering local stream callback...');
          this.onLocalStream?.(this.localStream);
        }, 700);
      }
      
      // CRITICAL FIX: Start periodic check for remote stream
      this.startRemoteStreamCheck();
      
      console.log('✅ Offer handled successfully, waiting for connection...');
      
    } catch (error) {
      console.error('❌ Error handling offer:', error);

      // CRITICAL FIX: Better error handling - don't throw for recoverable errors
      if (
        error.message.includes('wrong state') ||
        error.message.includes('InvalidStateError') ||
        error.message.includes('InvalidModificationError')
      ) {
        console.log(
          'ℹ️ Offer handling failed due to state issue - this is usually recoverable',
        );
        showToast('Call connection issue - retrying...', 'warning');
        return;
      }

      // For other errors, notify user but don't crash
      showToast('Error processing call offer', 'error');
      this.onError?.(error);
    } finally {
      // CRITICAL FIX: Always release the lock
      this.isProcessingOffer = false;
    }
  }

  // Handle received answer like web app
  async handleAnswer(answer) {
    try {
      console.log('📞 Handling WebRTC answer...', {
        signalingState: this.peerConnection?.signalingState,
        hasRemoteDescription: !!this.peerConnection?.remoteDescription,
        answerType: answer?.type,
        answerSdp: answer?.sdp ? 'present' : 'missing',
      });

      if (!this.peerConnection) {
        console.log('⚠️ No peer connection available, ignoring answer');
        return;
      }

      // Validate answer object
      if (!answer || !answer.type || !answer.sdp) {
        console.log('⚠️ Invalid answer received, ignoring');
        return;
      }

      // Check signaling state to prevent setting answer in wrong state
      const currentState = this.peerConnection.signalingState;
      console.log('📞 Current signaling state before answer:', currentState);
      
      if (currentState !== 'have-local-offer') {
        console.log(
          `⚠️ Cannot set answer in signaling state: ${currentState}, ignoring`,
        );
        
        // If we're in stable state, connection is already established
        if (currentState === 'stable') {
          console.log('ℹ️ Already in stable state - connection established, ignoring duplicate answer');
        }
        return;
      }

      console.log('✅ Setting remote description (answer)...');
      try {
        await this.peerConnection.setRemoteDescription(
          new RTCSessionDescription(answer),
        );
        console.log('✅ Remote description set (answer)');
      } catch (setRemoteError) {
        console.log('⚠️ Failed to set remote description (answer):', setRemoteError.message);
        
        // Check if error is due to already being in stable state
        if (setRemoteError.message.includes('stable') || 
            setRemoteError.message.includes('InvalidStateError')) {
          console.log('ℹ️ Connection already established, ignoring duplicate answer');
          return;
        }
        
        console.error('❌ Unexpected error setting answer:', setRemoteError);
        return;
      }

      // Clear answer timeout since we received an answer
      if (this.answerTimeout) {
        clearTimeout(this.answerTimeout);
        this.answerTimeout = null;
        console.log('⏰ Cleared answer timeout');
      }

      // Process any queued ICE candidates
      console.log('📞 Processing queued ICE candidates after answer...');
      await this.processQueuedIceCandidates();
      console.log('✅ Queued ICE candidates processed');

      // Update connection state
      console.log('📞 Checking connection state after answer...');
      const connectionState = this.peerConnection.connectionState;
      const iceConnectionState = this.peerConnection.iceConnectionState;
      console.log('📞 Connection state:', connectionState);
      console.log('📞 ICE connection state:', iceConnectionState);
      
      // Check transceivers after answer
      const transceivers = this.peerConnection.getTransceivers();
      transceivers.forEach((transceiver, i) => {
        console.log(`📹 Transceiver ${i}:`, {
          mid: transceiver.mid,
          direction: transceiver.direction,
          currentDirection: transceiver.currentDirection,
          sender: {
            hasTrack: !!transceiver.sender.track,
            kind: transceiver.sender.track?.kind,
          },
          receiver: {
            hasTrack: !!transceiver.receiver.track,
            kind: transceiver.receiver.track?.kind,
          },
        });
        
        // CRITICAL FIX: Manually add receiver tracks to remote stream if not already added
        if (transceiver.receiver.track && transceiver.receiver.track.kind === 'video') {
          console.log('📹 CRITICAL: Found video track in transceiver receiver!');
          
          if (!this.remoteStream) {
            console.log('📹 Creating new remote stream for video track');
            this.remoteStream = new MediaStream();
          }
          
          // Check if track is already in stream
          const existingTrack = this.remoteStream.getVideoTracks().find(
            t => t.id === transceiver.receiver.track.id
          );
          
          if (!existingTrack) {
            console.log('📹 CRITICAL FIX: Adding video track to remote stream manually');
            this.remoteStream.addTrack(transceiver.receiver.track);
            console.log('✅ Video track added to remote stream');
            
            // Trigger callback to update UI
            if (this.onRemoteStream) {
              console.log('📹 Triggering onRemoteStream callback with video track');
              this.onRemoteStream(this.remoteStream);
            }
          } else {
            console.log('📹 Video track already in remote stream');
          }
        }
      });
      
      if (connectionState === 'connected' || iceConnectionState === 'connected') {
        console.log('✅ Connection established after answer');
        this.connectionState = 'connected';
        this.onConnectionStateChange?.('connected');
      } else if (connectionState === 'connecting' || iceConnectionState === 'checking') {
        console.log('🔄 Connection still establishing...');
        this.connectionState = 'connecting';
        this.onConnectionStateChange?.('connecting');
      }
      
    } catch (error) {
      console.log('⚠️ Error handling answer:', error.message);
      
      // CRITICAL FIX: Better error handling - don't throw for recoverable errors
      if (error.message.includes('wrong state: stable') ||
          error.message.includes('InvalidStateError') ||
          error.message.includes('InvalidModificationError')) {
        console.log('ℹ️ Answer already processed or connection is stable');
        return;
      }
      
      // For other errors, log but don't crash
      console.error('❌ Unexpected error in handleAnswer:', error);
      this.onError?.(error);
    }
  }

  // Handle received ICE candidate like web app
  async handleIceCandidate(candidate) {
    try {
      if (!this.peerConnection) {
        console.log('🧊 Queuing ICE candidate - peer connection not ready');
        this.queuedIceCandidates.push(candidate);
        return;
      }

      if (!this.peerConnection.remoteDescription) {
        console.log('🧊 Queuing ICE candidate - remote description not set');
        this.queuedIceCandidates.push(candidate);
        return;
      }

      await this.peerConnection.addIceCandidate(new RTCIceCandidate(candidate));
      console.log('✅ ICE candidate added');
    } catch (error) {
      console.error('❌ Error adding ICE candidate:', error);
      // Don't throw error, just log it
    }
  }

  // Process queued ICE candidates
  async processQueuedIceCandidates() {
    if (
      this.queuedIceCandidates.length > 0 &&
      this.peerConnection?.remoteDescription
    ) {
      console.log(
        `🧊 Processing ${this.queuedIceCandidates.length} queued ICE candidates`,
      );

      for (const candidate of this.queuedIceCandidates) {
        try {
          await this.peerConnection.addIceCandidate(
            new RTCIceCandidate(candidate),
          );
        } catch (error) {
          console.error('❌ Error processing queued ICE candidate:', error);
        }
      }

      this.queuedIceCandidates = [];
    }
  }

  // Switch from audio to video like web app
  async switchToVideo() {
    try {
      console.log('📹 Switching to video...');
      console.log('📹 Current state before switch:', {
        hasPeerConnection: !!this.peerConnection,
        hasLocalStream: !!this.localStream,
        currentMode: this.mode,
      });

      // CRITICAL: Check if already in video mode
      if (this.mode === 'video') {
        console.log('⚠️ Already in video mode, skipping switch');
        return true;
      }

      if (!this.peerConnection) {
        throw new Error('Peer connection not active');
      }
      
      if (!this.localStream) {
        throw new Error('Local stream not available');
      }

      // Get video stream
      console.log('📹 Requesting video stream from camera...');
      const videoStream = await mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 15, max: 30 },
          facingMode: 'user',
        },
        audio: true,
      });
      console.log('✅ Video stream obtained:', {
        streamId: videoStream.id,
        videoTracks: videoStream.getVideoTracks().length,
        audioTracks: videoStream.getAudioTracks().length,
      });

      // Replace tracks in peer connection
      const videoTrack = videoStream.getVideoTracks()[0];
      const audioTrack = videoStream.getAudioTracks()[0];

      if (!videoTrack) {
        throw new Error('No video track in stream');
      }

      // CRITICAL: Ensure video track is enabled
      videoTrack.enabled = true;
      console.log('✅ Video track enabled:', {
        id: videoTrack.id,
        enabled: videoTrack.enabled,
        readyState: videoTrack.readyState,
      });

      const senders = this.peerConnection.getSenders();
      console.log('📹 Current senders:', senders.length);

      // CRITICAL FIX: Check if video sender exists
      const videoSender = senders.find(
        sender => sender.track && sender.track.kind === 'video',
      );

      if (videoSender) {
        console.log('📹 Replacing existing video track...');
        await videoSender.replaceTrack(videoTrack);
        console.log('✅ Video track replaced');
      } else {
        // NO video sender exists - we MUST ADD the track
        console.log('📹 ⚠️ NO video sender found - ADDING video track to peer connection...');
        this.peerConnection.addTrack(videoTrack, videoStream);
        console.log('✅ Video track ADDED to peer connection');
      }

      // Replace audio track if available
      if (audioTrack) {
        const audioSender = senders.find(
          sender => sender.track && sender.track.kind === 'audio',
        );

        if (audioSender) {
          console.log('📹 Replacing audio track...');
          await audioSender.replaceTrack(audioTrack);
          console.log('✅ Audio track replaced');
        }
      }

      // Stop old stream safely
      console.log('📹 Stopping old stream tracks...');
      try {
        this.localStream.getTracks().forEach(track => {
          console.log(`  Stopping ${track.kind} track:`, track.id);
          track.stop();
        });
      } catch (stopError) {
        console.warn('⚠️ Error stopping old tracks:', stopError);
      }
      
      // CRITICAL: Update local stream reference
      this.localStream = videoStream;
      this.mode = 'video';

      // Check peer connection senders after track replacement
      const currentSenders = this.peerConnection.getSenders();
      currentSenders.forEach((sender, i) => {
        console.log(`📹 Sender ${i}:`, {
          hasTrack: !!sender.track,
          kind: sender.track?.kind,
          enabled: sender.track?.enabled,
          readyState: sender.track?.readyState,
          trackId: sender.track?.id,
        });
      });

      // Check if video sender exists
      const videoSenders = currentSenders.filter(s => s.track?.kind === 'video');
      
      if (videoSenders.length === 0) {
        console.error('❌ CRITICAL: No video senders found after switchToVideo!');
        console.log('📹 This means video track was not added to peer connection');
        console.log('📹 Video will not be transmitted');
      } else {
        console.log('✅ Video sender exists, video should be transmitted');
      }

      console.log('📹 Triggering onLocalStream callback...');
      try {
        if (this.onLocalStream) {
          this.onLocalStream(this.localStream);
          console.log('✅ onLocalStream callback triggered');
        } else {
          console.warn('⚠️ onLocalStream callback not set');
        }
      } catch (callbackError) {
        console.error('❌ Error in onLocalStream callback:', callbackError);
      }

      // Trigger mode change callback
      console.log('📹 Triggering onModeChange callback...');
      try {
        if (this.onModeChange) {
          this.onModeChange('video');
          console.log('✅ onModeChange callback triggered');
        } else {
          console.warn('⚠️ onModeChange callback not set');
        }
      } catch (callbackError) {
        console.error('❌ Error in onModeChange callback:', callbackError);
      }
      
      // CRITICAL: Force refresh remote stream to trigger re-render
      // When we switch to video, the remote side also switches and sends new tracks
      // We need to ensure the UI updates to show the new video tracks
      console.log('📹 Scheduling remote stream refresh check...');
      setTimeout(() => {
        console.log('📹 Checking if remote stream needs refresh...');
        if (this.remoteStream) {
          const videoTracks = this.remoteStream.getVideoTracks();
          console.log('📹 Remote stream video tracks:', videoTracks.length);
          
          if (videoTracks.length > 0) {
            console.log('📹 Remote stream has video tracks, triggering callback to refresh UI');
            // Trigger callback to force UI update
            if (this.onRemoteStream) {
              this.onRemoteStream(this.remoteStream);
            }
          }
        }
      }, 1500);
      
      this.onNotification?.('Switched to video call!', 'success');

      console.log('✅ Switch to video complete!', {
        newStreamId: this.localStream.id,
        videoTracks: this.localStream.getVideoTracks().length,
        audioTracks: this.localStream.getAudioTracks().length,
        mode: this.mode,
      });

      return true;
    } catch (error) {
      console.error('❌ Error switching to video:', error);
      console.error('❌ Error stack:', error.stack);
      this.onError?.(error);
      this.onNotification?.('Failed to switch to video', 'error');
      return false;
    }
  }

  // Handle video upgrade offer like web app
  async handleVideoUpgradeOffer(offer) {
    try {
      console.log('📹 Handling video upgrade offer...');

      // Switch to video first
      await this.switchToVideo();

      // Handle the offer normally
      await this.handleOffer(offer);

      this.onNotification?.('Video upgrade accepted!', 'success');
    } catch (error) {
      console.error('❌ Error handling video upgrade offer:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to upgrade to video', 'error');
    }
  }

  // Handle video upgrade answer like web app
  async handleVideoUpgradeAnswer(answer) {
    try {
      console.log('📹 Handling video upgrade answer...');

      await this.handleAnswer(answer);

      this.onNotification?.('Video upgrade completed!', 'success');
    } catch (error) {
      console.error('❌ Error handling video upgrade answer:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to complete video upgrade', 'error');
    }
  }

  // Manual call acceptance like web app
  async acceptCall() {
    try {
      console.log('📞 Accepting incoming call...');

      if (!this.peerConnection) {
        throw new Error('No peer connection available');
      }

      // Check if we have a pending offer stored globally
      if (global.pendingOffer) {
        console.log('📞 Processing stored pending offer...');
        await this.handleOffer(global.pendingOffer.offer);
        global.pendingOffer = null;
        this.onNotification?.('Call accepted! Connecting...', 'success');
      } else {
        throw new Error('No pending offer to accept');
      }
    } catch (error) {
      console.error('❌ Error accepting call:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to accept call', 'error');
      throw error;
    }
  }

  // Manual call start like web app
  async startCall() {
    try {
      console.log('📞 Starting call manually...');

      if (!this.peerConnection || !this.localStream) {
        throw new Error('WebRTC not properly initialized');
      }

      // Only create offer if we're the initiator (client calling provider) and not already created
      if (this.isInitiator && !this.offerCreated) {
        console.log('📞 Creating offer as initiator...');
        await this.createOffer();
              } else if (this.offerCreated) {
        console.log('📞 Offer already created, skipping...');
              } else {
        console.log(
          '📞 Provider ready - waiting for client to create offer...',
        );
              }
    } catch (error) {
      console.error('❌ Error starting call:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to start call', 'error');
      throw error;
    }
  }

  // Request video upgrade (sends request to other party)
  async requestVideoUpgrade() {
    try {
      console.log('📹 Requesting video upgrade...');
      console.log('📹 Current state:', {
        consultationId: this.consultationId,
        userId: this.userId,
        hasPeerConnection: !!this.peerConnection,
        mode: this.mode,
      });

      if (!this.peerConnection) {
        throw new Error('No active call to upgrade');
      }

      // Send video upgrade request (not offer yet)
      const socket = chatSocketService.getSocket();
      console.log('📹 Socket state:', {
        hasSocket: !!socket,
        connected: socket?.connected,
        socketId: socket?.id,
      });
      
      if (socket && socket.connected) {
        const requestData = {
          consultationId: this.consultationId,
          from: this.userId,
        };
        console.log('📤 Emitting video upgrade request with data:', requestData);
        socket.emit('consultation:video-upgrade-request', requestData);
        console.log('✅ Video upgrade request emitted successfully');
        this.onNotification?.('Video upgrade request sent...', 'info');
      } else {
        throw new Error('Socket not connected');
      }

      return true;
    } catch (error) {
      console.error('❌ Error requesting video upgrade:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to request video upgrade', 'error');
      return false;
    }
  }

  // Accept video upgrade and switch to video
  async acceptVideoUpgrade() {
    try {
      console.log('📹 RECEIVER: Accepting video upgrade...');
      console.log('📹 RECEIVER: Current mode:', this.mode);
      console.log('📹 RECEIVER: Has peer connection:', !!this.peerConnection);
      console.log('📹 RECEIVER: Consultation ID:', this.consultationId);
      
      // CRITICAL: Show alert to verify this code is running
      console.log('🚨🚨🚨 VIDEO UPGRADE ACCEPT FUNCTION IS RUNNING 🚨🚨🚨');
      
      if (!this.peerConnection) {
        throw new Error('No active call');
      }

      // Switch to video mode
      console.log('📹 RECEIVER: Calling switchToVideo()...');
      await this.switchToVideo();
      console.log('📹 RECEIVER: switchToVideo() completed, mode:', this.mode);

      // Update mode
      this.mode = 'video';

      // CRITICAL: Wait for tracks to be fully added to peer connection
      console.log('📹 RECEIVER: Waiting for tracks to be ready...');
      await new Promise(resolve => setTimeout(resolve, 300));
      console.log('📹 RECEIVER: Tracks should be ready now');

      // Send acceptance notification
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        console.log('📹 RECEIVER: Sending video-upgrade-accepted event...');
        socket.emit('consultation:video-upgrade-accepted', {
          consultationId: this.consultationId,
          from: this.userId,
        });
        console.log('✅ RECEIVER: Video upgrade acceptance sent');
      } else {
        console.error('❌ RECEIVER: Socket not connected!');
        throw new Error('Socket not connected');
      }

      // CRITICAL: Ensure we're in stable state before creating new offer
      console.log('📹 RECEIVER: Checking signaling state before creating offer...');
      const currentState = this.peerConnection.signalingState;
      console.log('📹 RECEIVER: Current signaling state:', currentState);
      
      if (currentState !== 'stable') {
        console.log('📹 RECEIVER: Not in stable state, waiting briefly...');
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      // Create new offer with video
      console.log('📹 RECEIVER: Creating offer with video...');
      console.log('📹 RECEIVER: Peer connection state before offer:', this.peerConnection.signalingState);
      
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
        iceRestart: false, // Don't restart ICE, just renegotiate
      });
      console.log('✅ RECEIVER: Offer created:', {
        type: offer.type,
        sdpLength: offer.sdp?.length,
      });
      
      // Check if SDP includes video
      const hasVideoInSDP = offer.sdp.includes('m=video');
      if (!hasVideoInSDP) {
        console.error('❌ RECEIVER: CRITICAL - Offer SDP does not include video!');
        console.log('📹 RECEIVER: This means video will not be negotiated');
      } else {
        console.log('✅ RECEIVER: Offer SDP includes video, good to go');
      }

      console.log('📹 RECEIVER: Setting local description...');
      await this.peerConnection.setLocalDescription(offer);
      console.log('✅ RECEIVER: Local description set');
      console.log('📹 RECEIVER: New signaling state:', this.peerConnection.signalingState);

      // Send video upgrade offer
      if (socket && socket.connected) {
        const offerData = {
          consultationId: this.consultationId,
          offer: offer,
        };
        console.log('📹 RECEIVER: Sending webrtc:video-upgrade-offer event...');
        console.log('📹 RECEIVER: Socket connected:', socket.connected);
        console.log('📹 RECEIVER: Socket ID:', socket.id);
        console.log('📹 RECEIVER: Consultation ID:', this.consultationId);
        
        socket.emit('webrtc:video-upgrade-offer', offerData);
        console.log('✅ RECEIVER: Video upgrade offer sent after acceptance');
      } else {
        console.error('❌ RECEIVER: Socket not connected for sending offer!');
        throw new Error('Socket not connected');
      }

      this.onNotification?.('Video call started!', 'success');
      return true;
    } catch (error) {
      console.error('❌ RECEIVER: Error accepting video upgrade:', error);
      console.error('❌ RECEIVER: Error stack:', error.stack);
      this.onError?.(error);
      this.onNotification?.('Failed to accept video upgrade', 'error');
      return false;
    }
  }

  // Reject video upgrade
  async rejectVideoUpgrade() {
    try {
      console.log('📹 Rejecting video upgrade...');

      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('consultation:video-upgrade-rejected', {
          consultationId: this.consultationId,
          from: this.userId,
        });
        console.log('📤 Video upgrade rejection sent');
      }

      this.onNotification?.('Video upgrade declined', 'info');
      return true;
    } catch (error) {
      console.error('❌ Error rejecting video upgrade:', error);
      return false;
    }
  }

  // Upgrade to video like web app (kept for backward compatibility)
  async upgradeToVideo() {
    // Now just calls requestVideoUpgrade
    return await this.requestVideoUpgrade();
  }

  // Toggle video track
  toggleVideo() {
    if (!this.localStream) {
      console.log('⚠️ No local stream to toggle video');
      return false;
    }
    
    const videoTrack = this.localStream.getVideoTracks()[0];
    if (!videoTrack) {
      console.log('⚠️ No video track found');
      return false;
    }
    
    // CRITICAL FIX: Prevent rapid toggling
    if (this._isTogglingVideo) {
      console.log('⚠️ Video toggle already in progress, ignoring');
      return videoTrack.enabled;
    }
    
    this._isTogglingVideo = true;
    
    try {
      const previousState = videoTrack.enabled;
      videoTrack.enabled = !videoTrack.enabled;
      
      // Track manual state
      this.isVideoManuallyDisabled = !videoTrack.enabled;
      
      console.log('📹 Video toggled:', previousState, '→', videoTrack.enabled);
      console.log('📹 Manual disable state:', this.isVideoManuallyDisabled);
      
      return videoTrack.enabled;
    } finally {
      // Release lock after a short delay to prevent rapid toggling
      setTimeout(() => {
        this._isTogglingVideo = false;
      }, 300);
    }
  }

  // Toggle audio track
  toggleAudio() {
    if (this.localStream) {
      const audioTrack = this.localStream.getAudioTracks()[0];
      if (audioTrack) {
        audioTrack.enabled = !audioTrack.enabled;
        console.log('🎤 Audio toggled:', audioTrack.enabled);
        return audioTrack.enabled;
      }
    }
    return false;
  }

  // Toggle mute (alias for toggleAudio)
  toggleMute() {
    return this.toggleAudio();
  }

  // Toggle speaker on/off
  async toggleSpeaker() {
    try {
      const result = await audioRoutingService.toggleSpeaker();
      const audioRoute = audioRoutingService.getCurrentAudioRoute();
      
      console.log('🔊 Speaker toggled:', audioRoute);
      this.onNotification?.(
        `Audio: ${audioRoute.isSpeakerOn ? 'Speaker' : 'Earpiece'}`,
        'info'
      );
      
      return audioRoute.isSpeakerOn;
    } catch (error) {
      console.error('❌ Error toggling speaker:', error);
      this.onNotification?.('Failed to toggle speaker', 'error');
      return false;
    }
  }

  // Set speaker on/off
  async setSpeakerOn(enabled) {
    try {
      const result = await audioRoutingService.setSpeakerOn(enabled);
      const audioRoute = audioRoutingService.getCurrentAudioRoute();
      
      console.log('🔊 Speaker set to:', enabled, audioRoute);
      return result;
    } catch (error) {
      console.error('❌ Error setting speaker:', error);
      return false;
    }
  }

  // Get current audio route
  getCurrentAudioRoute() {
    return audioRoutingService.getCurrentAudioRoute();
  }

  // Start call timer like web app
  startCallTimer() {
    if (this.callTimerInterval) {
      clearInterval(this.callTimerInterval);
    }

    this.callTimerInterval = setInterval(() => {
      if (this.callStartTime) {
        const elapsed = Math.floor(
          (Date.now() - this.callStartTime.getTime()) / 1000,
        );
        this.onCallTimer?.(elapsed);
      }
    }, 1000);
  }

  // Stop call timer
  stopCallTimer() {
    if (this.callTimerInterval) {
      clearInterval(this.callTimerInterval);
      this.callTimerInterval = null;
    }
  }

  // Attempt reconnection like web app
  async attemptReconnection() {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.log('❌ Max reconnection attempts reached');
      this.onNotification?.(
        'Connection failed after multiple attempts. Please try again.',
        'error',
      );
      return;
    }

    this.reconnectAttempts++;
    console.log(
      `🔄 Attempting reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts}...`,
    );

    this.onNotification?.(
      `Reconnecting... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`,
      'info',
    );

    try {
      // Try ICE restart first
      if (this.peerConnection) {
        await this.peerConnection.restartIce();
        console.log('✅ ICE restart initiated');
      }
    } catch (error) {
      console.error('❌ ICE restart failed:', error);

      // If ICE restart fails, try full reconnection
      setTimeout(() => {
        if (this.isInitiator && !this.offerCreated) {
          this.createOffer();
        }
      }, 2000 * this.reconnectAttempts); // Exponential backoff
    }
  }

  // Handle connection failure
  handleConnectionFailure() {
    this.isConnecting = false;
    this.stopCallTimer();

    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.attemptReconnection();
    } else {
      this.onNotification?.(
        'Connection failed. Please refresh and try again.',
        'error',
      );
    }
  }

  // End consultation like web app
  async endConsultation() {
    console.log('📞 Ending consultation...');

    // CRITICAL FIX: Call the billing API endpoint to calculate and process billing
    if (this.consultationId) {
      try {
        console.log('💰 Calling billing API to process final billing...');
        console.log('💰 Consultation ID:', this.consultationId);
        
        // Use the imported api module
        const response = await api.post('/billing/end', {
          consultationId: this.consultationId,
        });
        
        console.log('✅ Billing API response:', response.data);
        
        // Check if billing was successful
        if (response.data?.success) {
          console.log('💰 BILLING PROCESSED SUCCESSFULLY:', {
            consultationId: this.consultationId,
            duration: response.data.data?.duration,
            totalAmount: response.data.data?.totalAmount,
            remainingBalance: response.data.data?.remainingBalance,
          });
        } else {
          console.warn('⚠️ Billing API returned non-success response:', response.data);
        }
      } catch (error) {
        console.error('❌ Error calling billing API:', error);
        console.error('❌ Error details:', {
          message: error.message,
          response: error.response?.data,
          status: error.response?.status,
        });
        console.error('   This means billing was NOT processed!');
        // Continue with cleanup even if billing API fails
      }
    } else {
      console.warn('⚠️ No consultation ID - skipping billing API call');
    }

    // Send end consultation event to backend via socket
    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      console.log('📤 Sending consultation:end event to backend');
      
      // Determine who is ending the call (provider or client)
      const endedBy = this.isProvider ? 'provider' : 'client';
      
      socket.emit('consultation:end', {
        consultationId: this.consultationId,
        endedBy: endedBy,
        timestamp: new Date().toISOString(),
      });

      // Also send WebRTC-specific end event
      socket.emit('webrtc:call-ended', {
        consultationId: this.consultationId,
        from: this.isProvider ? 'mobile-provider' : 'mobile-client',
        endedBy: endedBy,
        timestamp: new Date().toISOString(),
      });
    }

    // Perform cleanup
    this.cleanup();
  }

  // Cleanup resources like web app
  cleanup() {
    console.log('🧹 Starting WebRTC cleanup...');

    // Stop call timer
    this.stopCallTimer();

    // Stop remote stream check
    this.stopRemoteStreamCheck();

    // Clear network change timeout
    if (this.networkChangeTimeout) {
      clearTimeout(this.networkChangeTimeout);
      this.networkChangeTimeout = null;
    }

    // Clear answer timeout
    if (this.answerTimeout) {
      clearTimeout(this.answerTimeout);
      this.answerTimeout = null;
    }

    // Stop local stream
    if (this.localStream) {
      console.log('🛑 Stopping local stream tracks');
      this.localStream.getTracks().forEach(track => {
        console.log(`🛑 Stopping ${track.kind} track:`, track.id);
        track.stop();
      });
      this.localStream = null;
    }

    // Stop remote stream
    if (this.remoteStream) {
      console.log('🛑 Stopping remote stream tracks');
      this.remoteStream.getTracks().forEach(track => {
        console.log(`🛑 Stopping remote ${track.kind} track:`, track.id);
        track.stop();
      });
      this.remoteStream = null;
    }

    // Close peer connection
    if (this.peerConnection) {
      console.log('🔌 Closing peer connection');
      try {
        this.peerConnection.close();
      } catch (error) {
        console.error('❌ Error closing peer connection:', error);
      }
      this.peerConnection = null;
    }

    // CRITICAL: Cleanup audio routing
    console.log('🔊 Cleaning up audio routing');
    audioRoutingService.cleanup();

    // CRITICAL: Stop ringtone and call audio
    console.log('🔔 Cleaning up ringtone service');
    const ringtoneService = require('./ringtoneService').default;
    ringtoneService.stopCallAudio();

    // Remove socket listeners
    const socket = chatSocketService.getSocket();
    if (socket) {
      console.log('🔌 Removing WebRTC socket listeners');
      socket.removeAllListeners('webrtc:offer');
      socket.removeAllListeners('webrtc:answer');
      socket.removeAllListeners('webrtc:ice-candidate');
      socket.removeAllListeners('webrtc:video-upgrade-offer');
      socket.removeAllListeners('webrtc:video-upgrade-answer');
      socket.removeAllListeners('consultation:ended');
      socket.removeAllListeners('consultation:call-timeout');
      socket.removeAllListeners('consultation:call-rejected');
      socket.removeAllListeners('consultation:call-accepted');
      socket.removeAllListeners('consultation:timeout');
      socket.removeAllListeners('consultation:no-answer');
      socket.removeAllListeners('user-joined');
      socket.removeAllListeners('participant:joined');
      socket.removeAllListeners('consultation:joined');
      
      // Remove web format listeners
      socket.removeAllListeners('offer');
      socket.removeAllListeners('answer');
      socket.removeAllListeners('ice-candidate');
    }

    // CRITICAL: Reset ALL state variables for subsequent calls
    this.remoteStream = null;
    this.consultationId = null;
    this.callStartTime = null;
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    this.queuedIceCandidates = [];
    this.isInitiator = false;
    this.mode = 'audio';
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.offerCreated = false;
    this.answerTimeout = null;
    this.isVideoManuallyDisabled = false; // Reset manual state
    
    // CRITICAL FIX: Stop video track monitoring
    this.stopVideoTrackMonitoring();
    
    // CRITICAL FIX: Reset locks
    this.isProcessingOffer = false;
    this.isProcessingAnswer = false;
    this.isCreatingOffer = false;

    // Reset callbacks to prevent stale references
    this.onLocalStream = null;
    this.onRemoteStream = null;
    this.onConnectionStateChange = null;
    this.onIceConnectionStateChange = null;
    this.onCallTimer = null;
    this.onNotification = null;
    this.onError = null;
    this.onIncomingCall = null;

    console.log('✅ WebRTC cleanup completed');
  }

  // Reset service for subsequent calls
  reset() {
    // Cleanup existing resources
    this.cleanup();

    // Reinitialize core properties
    this.peerConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.consultationId = null;
    this.callMode = null;
    this.isInitiator = false;
    this.isConnecting = false;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.callStartTime = null;
    this.reconnectAttempts = 0;
    this.queuedIceCandidates = [];
    this.isWebRTCInitialized = false;
    this.offerCreated = false; // Reset offer creation flag
    this.callAccepted = false; // Reset call accepted flag
    this.answerTimeout = null; // Reset answer timeout
    this.toastShown = false; // Reset toast flag
  }

  // DEBUGGING: Add manual offer/answer triggers for testing
  async debugCreateOffer() {
    console.log('🐛 DEBUG: Manually creating offer...');
    console.log('🐛 DEBUG: Current state:', {
      hasPeerConnection: !!this.peerConnection,
      hasLocalStream: !!this.localStream,
      offerCreated: this.offerCreated,
      signalingState: this.peerConnection?.signalingState,
      isInitiator: this.isInitiator,
    });
    
    if (this.peerConnection && this.localStream) {
      // Reset the flag and try again
      this.offerCreated = false;
      await this.createOffer();
    } else {
      console.log('🐛 DEBUG: Cannot create offer - missing peer connection or local stream');
    }
  }

  // Force offer creation (bypass all checks)
  async forceCreateOffer() {
    console.log('🔧 FORCE: Creating offer bypassing all checks...');
    try {
      if (!this.peerConnection) {
        throw new Error('No peer connection');
      }

      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: this.mode === 'video',
      });

      await this.peerConnection.setLocalDescription(offer);
      this.offerCreated = true;
      console.log('✅ FORCE: Local description set (offer)');

      // Send offer via socket
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        const offerData = {
          consultationId: this.consultationId,
          offer: offer,
          from: 'mobile-client',
          type: this.mode,
          timestamp: new Date().toISOString(),
        };

        socket.emit('webrtc:offer', offerData);
        socket.emit('offer', offerData);
        console.log('📤 FORCE: Offer sent:', offerData);
        
        this.connectionState = 'connecting';
        this.onConnectionStateChange?.('connecting');
      }
    } catch (error) {
      console.error('❌ FORCE: Error creating offer:', error);
    }
  }

  // Reset peer connection to avoid SDP order issues
  async resetPeerConnection() {
    console.log('🔄 Resetting peer connection...');
    
    try {
      // Store current streams
      const currentLocalStream = this.localStream;
      
      // Close current peer connection
      if (this.peerConnection) {
        this.peerConnection.close();
      }
      
      // Create new peer connection
      this.createPeerConnection();
      
      // Re-add tracks if we have local stream
      if (currentLocalStream) {
        const audioTrack = currentLocalStream.getAudioTracks()[0];
        const videoTrack = currentLocalStream.getVideoTracks()[0];
        
        if (audioTrack) {
          console.log('📡 Re-adding audio track to new peer connection');
          this.peerConnection.addTrack(audioTrack, currentLocalStream);
        }
        
        if (videoTrack) {
          console.log('📡 Re-adding video track to new peer connection');
          this.peerConnection.addTrack(videoTrack, currentLocalStream);
        }
      }
      
      // Reset flags
      this.offerCreated = false;
      
      console.log('✅ Peer connection reset successfully');
    } catch (error) {
      console.error('❌ Error resetting peer connection:', error);
      throw error;
    }
  }

  // Test method to restart camera
  async testRestartCamera() {
    console.log('📹 TEST: Restarting camera...');
    try {
      // Stop current tracks
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => {
          console.log('🛑 Stopping track:', track.kind, track.enabled);
          track.stop();
        });
      }

      // Request new media
      const constraints = {
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 15, max: 30 },
          facingMode: 'user', // Front camera
        },
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };

      console.log('📹 TEST: Requesting new media with constraints:', constraints);
      const stream = await mediaDevices.getUserMedia(constraints);
      
      console.log('📹 TEST: New stream received:', {
        id: stream.id,
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length,
      });

      // Update local stream
      this.localStream = stream;
      this.onLocalStream?.(stream);

      // Replace tracks in peer connection if exists
      if (this.peerConnection) {
        const videoTrack = stream.getVideoTracks()[0];
        const audioTrack = stream.getAudioTracks()[0];
        
        if (videoTrack) {
          const videoSender = this.peerConnection.getSenders().find(s => 
            s.track && s.track.kind === 'video'
          );
          if (videoSender) {
            await videoSender.replaceTrack(videoTrack);
            console.log('📹 TEST: Video track replaced');
          }
        }
        
        if (audioTrack) {
          const audioSender = this.peerConnection.getSenders().find(s => 
            s.track && s.track.kind === 'audio'
          );
          if (audioSender) {
            await audioSender.replaceTrack(audioTrack);
            console.log('📹 TEST: Audio track replaced');
          }
        }
      }

      console.log('✅ TEST: Camera restarted successfully');
    } catch (error) {
      console.error('❌ TEST: Error restarting camera:', error);
    }
  }

  // Test if video is actually displaying
  testVideoDisplay() {
    console.log('📹 VIDEO DISPLAY TEST:');
    console.log('📹 Local stream exists:', !!this.localStream);
    
    if (this.localStream) {
      const videoTracks = this.localStream.getVideoTracks();
      const audioTracks = this.localStream.getAudioTracks();
      
      console.log('📹 Video tracks:', videoTracks.length);
      console.log('📹 Audio tracks:', audioTracks.length);
      
      if (videoTracks.length > 0) {
        const videoTrack = videoTracks[0];
        console.log('📹 Video track details:', {
          id: videoTrack.id,
          kind: videoTrack.kind,
          label: videoTrack.label,
          enabled: videoTrack.enabled,
          muted: videoTrack.muted,
          readyState: videoTrack.readyState,
        });
        
        // Try to get settings
        try {
          const settings = videoTrack.getSettings();
          console.log('📹 Video track settings:', settings);
        } catch (e) {
          console.log('📹 Could not get video track settings:', e.message);
        }

        // Test track events
        videoTrack.onended = () => {
          console.log('📹 Video track ended');
        };
        
        videoTrack.onmute = () => {
          console.log('📹 Video track muted');
        };
        
        videoTrack.onunmute = () => {
          console.log('📹 Video track unmuted');
        };
      }
      
      console.log('📹 Stream URL:', this.localStream.toURL());
      console.log('📹 Stream active:', this.localStream.active);
      console.log('📹 Stream ID:', this.localStream.id);
    }
    
    console.log('📹 RTCView available:', !!RTCView);
    console.log('📹 Peer connection state:', this.peerConnection?.connectionState);
    console.log('📹 ICE connection state:', this.peerConnection?.iceConnectionState);
    
    // Test camera permissions
    this.testCameraPermissions();
  }

  // Test method to restart camera with basic constraints
  async testBasicCamera() {
    console.log('📹 BASIC CAMERA TEST: Using minimal constraints...');
    try {
      // Stop current tracks
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => {
          console.log('🛑 Stopping track:', track.kind, track.enabled);
          track.stop();
        });
      }

      // Use very basic constraints
      const basicConstraints = {
        video: true, // Just basic video, no specific requirements
        audio: true, // Just basic audio
      };

      console.log('📹 BASIC TEST: Requesting media with basic constraints:', basicConstraints);
      const stream = await mediaDevices.getUserMedia(basicConstraints);
      
      console.log('📹 BASIC TEST: New stream received:', {
        id: stream.id,
        videoTracks: stream.getVideoTracks().length,
        audioTracks: stream.getAudioTracks().length,
        active: stream.active,
      });

      // Check video track details
      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        console.log('📹 BASIC TEST: Video track details:', {
          enabled: videoTrack.enabled,
          muted: videoTrack.muted,
          readyState: videoTrack.readyState,
          label: videoTrack.label,
        });
      }

      // Update local stream
      this.localStream = stream;
      this.onLocalStream?.(stream);

      console.log('✅ BASIC TEST: Camera started with basic constraints');
      return stream;
    } catch (error) {
      console.error('❌ BASIC TEST: Error with basic camera:', error);
      throw error;
    }
  }

  // Test camera permissions specifically
  async testCameraPermissions() {
    console.log('📹 CAMERA PERMISSIONS TEST:');
    
    if (PermissionsAndroid) {
      try {
        const cameraPermission = await PermissionsAndroid.check('android.permission.CAMERA');
        const audioPermission = await PermissionsAndroid.check('android.permission.RECORD_AUDIO');
        
        console.log('📹 Camera permission:', cameraPermission);
        console.log('📹 Audio permission:', audioPermission);
        
        if (!cameraPermission) {
          console.log('❌ Camera permission not granted - requesting...');
          const result = await PermissionsAndroid.request('android.permission.CAMERA');
          console.log('📹 Camera permission request result:', result);
        }
      } catch (error) {
        console.log('❌ Error checking permissions:', error);
      }
    }
    
    // Test direct camera access
    try {
      console.log('📹 Testing direct camera access...');
      const testStream = await mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false
      });
      
      console.log('✅ Direct camera access successful:', {
        id: testStream.id,
        videoTracks: testStream.getVideoTracks().length,
        active: testStream.active
      });
      
      // CRITICAL FIX: Don't stop test stream tracks - it interferes with main stream!
      // testStream.getTracks().forEach(track => track.stop());
      console.log('⚠️ Test stream NOT stopped to avoid interfering with main camera');
    } catch (error) {
      console.log('❌ Direct camera access failed:', error);
    }
  }

  // Manual method to force create offer (for debugging/fixing connection issues)
  async forceCreateOfferNow() {
    console.log('🔧 FORCE: Creating offer immediately...');
    console.log('🔧 Current state:', {
      hasPeerConnection: !!this.peerConnection,
      hasLocalStream: !!this.localStream,
      offerCreated: this.offerCreated,
      signalingState: this.peerConnection?.signalingState,
      connectionState: this.connectionState,
      consultationId: this.consultationId,
    });
    
    if (!this.peerConnection) {
      console.log('❌ Cannot create offer - no peer connection');
      return false;
    }
    
    if (!this.localStream) {
      console.log('❌ Cannot create offer - no local stream');
      return false;
    }
    
    if (!this.consultationId) {
      console.log('❌ Cannot create offer - no consultation ID');
      return false;
    }
    
    try {
      // Reset offer flag to allow creation
      this.offerCreated = false;
      
      // Create offer
      await this.createOffer();
      console.log('✅ FORCE: Offer created successfully');
      return true;
    } catch (error) {
      console.error('❌ FORCE: Failed to create offer:', error);
      return false;
    }
  }

  // CRITICAL FIX: Method to handle stuck 'have-local-offer' state
  async handleStuckOfferState() {
    console.log('🚨 HANDLING STUCK OFFER STATE');
    
    if (!this.peerConnection) {
      console.log('❌ No peer connection available');
      return false;
    }
    
    const currentState = this.peerConnection.signalingState;
    console.log('🔍 Current signaling state:', currentState);
    
    if (currentState === 'have-local-offer') {
      console.log('🔄 Attempting to resolve stuck offer state...');
      
      const socket = chatSocketService.getSocket();
      if (!socket || !socket.connected) {
        console.log('❌ Socket not connected');
        return false;
      }
      
      // Strategy 1: Resend the offer
      const currentOffer = this.peerConnection.localDescription;
      if (currentOffer) {
        console.log('📤 Resending current offer...');
        
        const offerData = {
          consultationId: this.consultationId,
          offer: currentOffer,
          from: 'mobile-client',
          type: this.mode,
          timestamp: new Date().toISOString(),
          resend: true,
        };

        socket.emit('webrtc:offer', offerData);
        socket.emit('offer', offerData);
        
        // Also send a wake-up signal to the provider
        socket.emit('webrtc:wake-up-provider', {
          consultationId: this.consultationId,
          message: 'Provider please respond to offer',
          clientState: currentState,
        });
        
        console.log('✅ Offer resent and provider wake-up signal sent');
        return true;
      }
    }
    
    return false;
  }

  // Method to request provider to create answer (if they're stuck)
  async requestProviderAnswer() {
    console.log('📞 Requesting provider to create answer...');
    
    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      socket.emit('webrtc:request-answer', {
        consultationId: this.consultationId,
        from: 'mobile-client',
        message: 'Please create answer for pending offer',
        currentState: this.peerConnection?.signalingState,
      });
      
      console.log('📤 Answer request sent to provider');
      return true;
    }
    
    console.log('❌ Cannot send answer request - socket not connected');
    return false;
  }

  // Start periodic check for remote stream
  startRemoteStreamCheck() {
    // Clear any existing check
    if (this.remoteStreamCheckInterval) {
      clearInterval(this.remoteStreamCheckInterval);
    }
    
    console.log('🔄 Starting periodic remote stream check...');
    
    this.remoteStreamCheckInterval = setInterval(() => {
      // Only check if we don't have remote stream yet but connection is active
      if (!this.remoteStream && this.peerConnection && 
          (this.connectionState === 'connecting' || this.connectionState === 'connected')) {
        
        console.log('🔄 Periodic check: No remote stream, checking for tracks...');
        this.forceCheckRemoteTracks();
        this.forceRefreshRemoteStream().catch(err => {
          console.error('❌ Failed to refresh remote stream:', err);
        });
      } else if (this.remoteStream) {
        // Stop checking once we have remote stream
        console.log('✅ Remote stream found, stopping periodic check');
        console.log('📹 Remote stream details:', {
          id: this.remoteStream.id,
          videoTracks: this.remoteStream.getVideoTracks().length,
          audioTracks: this.remoteStream.getAudioTracks().length,
          active: this.remoteStream.active,
        });
        
        // Log each track
        this.remoteStream.getTracks().forEach((track, i) => {
          console.log(`📹 Remote track ${i}:`, {
            kind: track.kind,
            id: track.id,
            enabled: track.enabled,
            muted: track.muted,
            readyState: track.readyState,
          });
        });
        
        this.stopRemoteStreamCheck();
      }
    }, 3000); // Check every 3 seconds
    
    // Stop checking after 30 seconds to avoid infinite checking
    setTimeout(() => {
      this.stopRemoteStreamCheck();
    }, 30000);
  }
  
  // Stop periodic remote stream check
  stopRemoteStreamCheck() {
    if (this.remoteStreamCheckInterval) {
      clearInterval(this.remoteStreamCheckInterval);
      this.remoteStreamCheckInterval = null;
      console.log('🛑 Stopped periodic remote stream check');
    }
  }

  // Force check for remote tracks and trigger ontrack manually
  forceCheckRemoteTracks() {
    console.log('🔧 FORCE: Checking for remote tracks...');
    
    if (!this.peerConnection) {
      console.log('❌ No peer connection available');
      return;
    }
    
    const receivers = this.peerConnection.getReceivers();
    console.log('🔧 Found receivers:', receivers.length);
    
    receivers.forEach((receiver, index) => {
      if (receiver.track && receiver.track.readyState === 'live') {
        console.log(`🔧 Found live track ${index}:`, {
          kind: receiver.track.kind,
          id: receiver.track.id,
          enabled: receiver.track.enabled,
        });
        
        // Manually trigger ontrack event
        const mockEvent = {
          track: receiver.track,
          streams: [new MediaStream([receiver.track])],
        };
        
        console.log('🔧 Manually triggering ontrack event for track:', receiver.track.kind);
        this.peerConnection.ontrack(mockEvent);
      }
    });
  }

  // Debug method to check remote stream status
  debugRemoteStreamStatus() {
    console.log('🔍 REMOTE STREAM DEBUG STATUS:');
    console.log('🔍 Has remote stream:', !!this.remoteStream);
    
    if (this.remoteStream) {
      console.log('� RemUote stream details:', {
        id: this.remoteStream.id,
        active: this.remoteStream.active,
        videoTracks: this.remoteStream.getVideoTracks().length,
        audioTracks: this.remoteStream.getAudioTracks().length,
        url: this.remoteStream.toURL ? this.remoteStream.toURL() : 'toURL not available',
      });
      
      // Check individual tracks
      const videoTracks = this.remoteStream.getVideoTracks();
      const audioTracks = this.remoteStream.getAudioTracks();
      
      videoTracks.forEach((track, index) => {
        console.log(`🔍 Remote video track ${index}:`, {
          id: track.id,
          kind: track.kind,
          label: track.label,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        });
      });
      
      audioTracks.forEach((track, index) => {
        console.log(`🔍 Remote audio track ${index}:`, {
          id: track.id,
          kind: track.kind,
          label: track.label,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        });
      });
    }
    
    // Check peer connection receivers
    if (this.peerConnection) {
      const receivers = this.peerConnection.getReceivers();
      console.log('🔍 Peer connection receivers:', receivers.length);
      
      receivers.forEach((receiver, index) => {
        console.log(`🔍 Receiver ${index}:`, {
          hasTrack: !!receiver.track,
          trackKind: receiver.track?.kind,
          trackId: receiver.track?.id,
          trackEnabled: receiver.track?.enabled,
          trackReadyState: receiver.track?.readyState,
        });
      });
    }
    
    // Force trigger onRemoteStream if we have a stream but callback wasn't called
    if (this.remoteStream && this.onRemoteStream) {
      console.log('🔧 Force triggering onRemoteStream callback');
      this.onRemoteStream(this.remoteStream);
    }
  }

  // Force refresh remote stream
  async forceRefreshRemoteStream() {
    console.log('🔧 FORCE: Refreshing remote stream...');
    
    if (!this.peerConnection) {
      console.log('❌ No peer connection available');
      return null;
    }
    
    // Check if MediaStream is available
    if (!MediaStream) {
      console.log('❌ MediaStream not available from react-native-webrtc');
      return null;
    }
    
    try {
      // Get all receivers and check for tracks
      const receivers = this.peerConnection.getReceivers();
      console.log('🔧 Found receivers:', receivers.length);
      
      if (receivers.length > 0) {
        // Create new MediaStream from receiver tracks
        const tracks = receivers
          .map(receiver => receiver.track)
          .filter(track => track && track.readyState === 'live');
        
        console.log('🔧 Found live tracks:', tracks.length);
        
        if (tracks.length > 0) {
          // CRITICAL FIX: Use proper MediaStream constructor
          let newRemoteStream;
          
          try {
            // Try to create MediaStream with tracks array
            newRemoteStream = new MediaStream(tracks);
            console.log('✅ MediaStream created with tracks array');
          } catch (constructorError) {
            console.log('⚠️ MediaStream constructor with array failed, creating empty stream');
            console.log('Constructor error:', constructorError.message);
            // Fallback: create empty stream and add tracks manually
            try {
              newRemoteStream = new MediaStream();
              tracks.forEach(track => {
                newRemoteStream.addTrack(track);
              });
              console.log('✅ MediaStream created with addTrack method');
            } catch (fallbackError) {
              console.error('❌ Both MediaStream creation methods failed:', fallbackError);
              return null;
            }
          }
          
          console.log('🔧 Created new remote stream:', {
            id: newRemoteStream.id,
            videoTracks: newRemoteStream.getVideoTracks().length,
            audioTracks: newRemoteStream.getAudioTracks().length,
            active: newRemoteStream.active,
          });
          
          // Force enable all tracks
          newRemoteStream.getTracks().forEach(track => {
            if (!track.enabled) {
              track.enabled = true;
              console.log(`✅ Enabled ${track.kind} track in refreshed stream`);
            }
          });
          
          this.remoteStream = newRemoteStream;
          this.onRemoteStream?.(this.remoteStream);
          
          console.log('✅ Remote stream refreshed and callback triggered');
          return this.remoteStream;
        }
      }
      
      console.log('❌ No live tracks found to create remote stream');
      return null;
    } catch (error) {
      console.error('❌ Error refreshing remote stream:', error);
      console.error('Error details:', error.message, error.stack);
      return null;
    }
  }

  // CRITICAL: Ensure video senders are properly configured and transmitting
  async ensureVideoSendersActive() {
    console.log('🎥 ENSURING VIDEO SENDERS ARE ACTIVE...');
    
    if (!this.peerConnection || !this.localStream) {
      console.log('⚠️ No peer connection or local stream');
      return false;
    }
    
    if (this.mode !== 'video') {
      console.log('ℹ️ Not in video mode, skipping');
      return true;
    }
    
    try {
      const senders = this.peerConnection.getSenders();
      const videoSenders = senders.filter(s => s.track?.kind === 'video');
      
      console.log(`🎥 Found ${videoSenders.length} video senders`);
      
      if (videoSenders.length === 0) {
        console.log('⚠️ No video senders found, adding video track...');
        const videoTracks = this.localStream.getVideoTracks();
        if (videoTracks.length > 0) {
          this.peerConnection.addTrack(videoTracks[0], this.localStream);
          console.log('✅ Video track added to peer connection');
          return true;
        } else {
          console.log('❌ No video tracks in local stream');
          return false;
        }
      }
      
      // Ensure all video senders are active
      let allActive = true;
      for (let i = 0; i < videoSenders.length; i++) {
        const sender = videoSenders[i];
        if (!sender.track) {
          console.log(`⚠️ Video sender ${i} has no track`);
          allActive = false;
          continue;
        }
        
        // Enable track
        sender.track.enabled = true;
        console.log(`✅ Video sender ${i} track enabled:`, sender.track.enabled);
        
        // Check and update parameters
        const params = sender.getParameters();
        console.log(`📊 Video sender ${i} parameters:`, {
          encodings: params.encodings?.length || 0,
          active: params.encodings?.[0]?.active,
        });
        
        // Ensure encoding is active
        if (params.encodings && params.encodings.length > 0) {
          let needsUpdate = false;
          params.encodings.forEach((encoding, idx) => {
            if (encoding.active === false) {
              encoding.active = true;
              needsUpdate = true;
              console.log(`✅ Activated encoding ${idx} for sender ${i}`);
            }
          });
          
          if (needsUpdate) {
            await sender.setParameters(params);
            console.log(`✅ Updated parameters for sender ${i}`);
          }
        }
      }
      
      console.log('✅ All video senders checked and activated');
      return allActive;
    } catch (error) {
      console.error('❌ Error ensuring video senders active:', error);
      return false;
    }
  }

  // Get connection stats
  getConnectionStats() {
    const stats = {
      connectionState: this.connectionState,
      iceConnectionState: this.iceConnectionState,
      isConnecting: this.isConnecting,
      reconnectAttempts: this.reconnectAttempts,
      hasLocalStream: !!this.localStream,
      hasRemoteStream: !!this.remoteStream,
      callStartTime: this.callStartTime,
      consultationId: this.consultationId,
      isInitiator: this.isInitiator,
      offerCreated: this.offerCreated,
      signalingState: this.peerConnection?.signalingState,
      hasRemoteDescription: !!this.peerConnection?.remoteDescription,
      hasLocalDescription: !!this.peerConnection?.localDescription,
      socketConnected: chatSocketService.getSocket()?.connected,
    };
    
    // Add stream details
    if (this.localStream) {
      const videoTracks = this.localStream.getVideoTracks();
      const audioTracks = this.localStream.getAudioTracks();
      stats.localStreamDetails = {
        url: this.localStream.toURL(),
        videoTracks: videoTracks.length,
        audioTracks: audioTracks.length,
        videoEnabled: videoTracks[0]?.enabled,
        audioEnabled: audioTracks[0]?.enabled,
      };
    }
    
    if (this.remoteStream) {
      const videoTracks = this.remoteStream.getVideoTracks();
      const audioTracks = this.remoteStream.getAudioTracks();
      stats.remoteStreamDetails = {
        url: this.remoteStream.toURL(),
        videoTracks: videoTracks.length,
        audioTracks: audioTracks.length,
        videoEnabled: videoTracks[0]?.enabled,
        audioEnabled: audioTracks[0]?.enabled,
      };
    }
    
    console.log('📊 WebRTC Connection Stats:', stats);
    return stats;
  }

  // Ensure WebRTC is initialized for incoming offers
  async ensureInitialized(consultationId, mode = 'video') {
    if (!this.peerConnection || this.consultationId !== consultationId) {
      console.log(
        '🔄 Ensuring WebRTC is initialized for consultation:',
        consultationId,
      );

      // Update consultation ID
      this.updateConsultationId(consultationId);

      // Initialize if not already done
      if (!this.peerConnection) {
        await this.initialize(consultationId, mode, false); // Always answerer for incoming offers
      }
    }
  }
  updateConsultationId(consultationId) {
    if (consultationId && consultationId !== this.consultationId) {
      console.log('🔄 Updating WebRTC consultation ID:', consultationId);
      this.consultationId = consultationId;

      // Re-join consultation room with new ID
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('join-consultation', {
          consultationId: this.consultationId,
        });

        socket.emit('consultation:join', {
          consultationId: this.consultationId,
          userId: 'mobile-user', // Will be set by auth middleware
        });

        console.log(
          '🏠 Re-joined consultation room with new ID:',
          this.consultationId,
        );
      }
    }
  }

  // Check if WebRTC is available
  isWebRTCAvailable() {
    return webrtcAvailable;
  }

  // Switch camera (front/back) for mobile
  async switchCamera() {
    try {
      if (!this.localStream) {
        throw new Error('No local stream available');
      }

      const videoTrack = this.localStream.getVideoTracks()[0];
      if (!videoTrack) {
        throw new Error('No video track available');
      }

      // Check if device supports camera switching
      if (!videoTrack._switchCamera) {
        console.log('📱 Using React Native WebRTC camera switching...');

        // For React Native WebRTC, we need to stop current stream and create new one
        const currentFacingMode = this.currentFacingMode || 'user';
        const newFacingMode =
          currentFacingMode === 'user' ? 'environment' : 'user';

        console.log(
          `📱 Switching from ${currentFacingMode} to ${newFacingMode} camera`,
        );

        // Stop current video track
        videoTrack.stop();

        // Get new stream with switched camera
        const newStream = await mediaDevices.getUserMedia({
          video: {
            facingMode: newFacingMode,
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: true,
        });

        // Replace video track in peer connection
        if (this.peerConnection) {
          const sender = this.peerConnection
            .getSenders()
            .find(s => s.track && s.track.kind === 'video');

          if (sender) {
            const newVideoTrack = newStream.getVideoTracks()[0];
            await sender.replaceTrack(newVideoTrack);
            console.log('✅ Video track replaced in peer connection');
          }
        }

        // Update local stream
        const audioTrack = this.localStream.getAudioTracks()[0];
        const newVideoTrack = newStream.getVideoTracks()[0];

        this.localStream = new MediaStream([audioTrack, newVideoTrack]);
        this.currentFacingMode = newFacingMode;

        // Notify UI about stream change
        this.onLocalStream?.(this.localStream);

        console.log('✅ Camera switched successfully');
        return true;
      } else {
        // Use native camera switching if available
        await videoTrack._switchCamera();
        console.log('✅ Camera switched using native method');
        return true;
      }
    } catch (error) {
      console.error('❌ Failed to switch camera:', error);
      throw error;
    }
  }

  // Get WebRTC availability status
  getWebRTCStatus() {
    return {
      available: webrtcAvailable,
      error: webrtcError,
      mediaDevices: !!mediaDevices,
      RTCPeerConnection: !!RTCPeerConnection,
      RTCIceCandidate: !!RTCIceCandidate,
      RTCSessionDescription: !!RTCSessionDescription,
      detailedStatus: {
        libraryLoaded: !!require('react-native-webrtc'),
        componentsAvailable: {
          mediaDevices: !!mediaDevices,
          RTCPeerConnection: !!RTCPeerConnection,
          RTCIceCandidate: !!RTCIceCandidate,
          RTCSessionDescription: !!RTCSessionDescription,
        },
        lastError: webrtcError,
        recommendations: this.getWebRTCRecommendations(),
      },
    };
  }

  // Get recommendations based on WebRTC status
  getWebRTCRecommendations() {
    const recommendations = [];

    if (!webrtcAvailable) {
      if (webrtcError?.includes('not found')) {
        recommendations.push(
          'Install WebRTC library: npm install react-native-webrtc',
        );
        recommendations.push('Rebuild the app: npx react-native run-android');
      } else if (webrtcError?.includes('Missing components')) {
        recommendations.push(
          'Reinstall WebRTC: npm install react-native-webrtc',
        );
        recommendations.push(
          'Clean and rebuild: npx react-native clean && npx react-native run-android',
        );
      } else if (webrtcError?.includes('test failed')) {
        recommendations.push('Test on a real device (not emulator)');
        recommendations.push('Check device compatibility with WebRTC');
        recommendations.push(
          'Ensure camera/microphone permissions are granted',
        );
      } else {
        recommendations.push(
          'Check WebRTC installation and device compatibility',
        );
        recommendations.push('Try restarting the app');
        recommendations.push('Test on a different device');
      }
    } else {
      recommendations.push('WebRTC is working properly');
    }

    return recommendations;
  }

  // Ensure video tracks are enabled
  ensureVideoTracksEnabled() {
    console.log('🎥 Ensuring video tracks are enabled...');
    
    let localVideoEnabled = 0;
    let remoteVideoEnabled = 0;
    let remoteVideoMuted = 0;
    
    // Enable local video tracks
    if (this.localStream) {
      const videoTracks = this.localStream.getVideoTracks();
      console.log(`🎥 Local stream has ${videoTracks.length} video track(s)`);
      
      videoTracks.forEach((track, index) => {
        console.log(`🎥 Local video track ${index}:`, {
          id: track.id,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        });
        
        if (!track.enabled) {
          track.enabled = true;
          console.log(`✅ Enabled local video track ${index}`);
        }
        
        if (track.enabled) {
          localVideoEnabled++;
        }
      });
    }
    
    // Enable remote video tracks
    if (this.remoteStream) {
      const videoTracks = this.remoteStream.getVideoTracks();
      console.log(`🎥 Remote stream has ${videoTracks.length} video track(s)`);
      
      videoTracks.forEach((track, index) => {
        console.log(`🎥 Remote video track ${index}:`, {
          id: track.id,
          enabled: track.enabled,
          muted: track.muted,
          readyState: track.readyState,
        });
        
        if (!track.enabled) {
          track.enabled = true;
          console.log(`✅ Enabled remote video track ${index}`);
        }
        
        if (track.enabled) {
          remoteVideoEnabled++;
        }
        
        // CRITICAL FIX: Track muted status
        if (track.muted) {
          remoteVideoMuted++;
          console.log(`⚠️ Remote video track ${index} is MUTED (sender-side issue)`);
        }
      });
      
      // CRITICAL FIX: If remote stream exists but has no video tracks, try to refresh
      if (videoTracks.length === 0 && this.mode === 'video') {
        console.log('⚠️ Remote stream has no video tracks, attempting refresh...');
        setTimeout(() => {
          this.forceRefreshRemoteStream().catch(err => {
            console.error('❌ Failed to refresh remote stream:', err);
          });
        }, 500);
      }
    }
    
    console.log('🎥 Video tracks status:', {
      localEnabled: localVideoEnabled,
      remoteEnabled: remoteVideoEnabled,
      remoteMuted: remoteVideoMuted,
      mode: this.mode,
    });
    
    // If we're in video mode but no remote video tracks are enabled, log warning
    if (this.mode === 'video' && remoteVideoEnabled === 0 && this.remoteStream) {
      console.log('⚠️ WARNING: Video mode but no remote video tracks enabled!');
      console.log('🔍 Remote stream details:', {
        id: this.remoteStream.id,
        active: this.remoteStream.active,
        totalTracks: this.remoteStream.getTracks().length,
        videoTracks: this.remoteStream.getVideoTracks().length,
        audioTracks: this.remoteStream.getAudioTracks().length,
      });
    }
    
    // CRITICAL FIX: If remote video is muted, try to refresh stream
    if (remoteVideoMuted > 0) {
      console.log('🔄 Remote video is muted, attempting stream refresh...');
      setTimeout(() => {
        this.forceRefreshRemoteStream().catch(err => {
          console.error('❌ Failed to refresh remote stream:', err);
        });
      }, 1000);
    }
  }

  // Log ICE candidate status for debugging
  logIceCandidateStatus() {
    if (!this.peerConnection) return;
    
    console.log('🧊 ICE Candidate Status:');
    console.log('  - ICE Connection State:', this.peerConnection.iceConnectionState);
    console.log('  - ICE Gathering State:', this.peerConnection.iceGatheringState);
    console.log('  - Signaling State:', this.peerConnection.signalingState);
    console.log('  - Connection State:', this.peerConnection.connectionState);
    
    // Get stats if available
    if (this.peerConnection.getStats) {
      this.peerConnection.getStats(null).then(stats => {
        let candidatePairs = 0;
        let activeCandidatePair = null;
        
        stats.forEach(report => {
          if (report.type === 'candidate-pair') {
            candidatePairs++;
            if (report.state === 'succeeded') {
              activeCandidatePair = report;
            }
          }
        });
        
        console.log('🧊 ICE Stats:');
        console.log('  - Total candidate pairs:', candidatePairs);
        console.log('  - Active candidate pair:', activeCandidatePair ? 'Yes' : 'No');
        
        if (activeCandidatePair) {
          console.log('  - Active pair details:', {
            state: activeCandidatePair.state,
            nominated: activeCandidatePair.nominated,
            bytesSent: activeCandidatePair.bytesSent,
            bytesReceived: activeCandidatePair.bytesReceived,
          });
        }
      }).catch(err => {
        console.log('⚠️ Could not get ICE stats:', err.message);
      });
    }
  }

  // Force ICE restart to recover from stuck checking state
  async forceIceRestart() {
    if (!this.peerConnection) {
      console.log('⚠️ No peer connection to restart ICE');
      return;
    }

    try {
      console.log('🔄 Forcing ICE restart...');
      
      // Restart ICE
      this.peerConnection.restartIce();
      
      // If we're the initiator, create a new offer with iceRestart
      if (this.isInitiator) {
        console.log('🔄 Creating new offer with ICE restart...');
        const offer = await this.peerConnection.createOffer({ iceRestart: true });
        await this.peerConnection.setLocalDescription(offer);
        
        // Send the new offer
        const socket = chatSocketService.getSocket();
        if (socket && socket.connected) {
          socket.emit('webrtc:offer', {
            consultationId: this.consultationId,
            offer: offer,
            from: 'mobile-client',
            timestamp: new Date().toISOString(),
          });
          console.log('✅ ICE restart offer sent');
        }
      }
      
      console.log('✅ ICE restart initiated');
      this.onNotification?.('Reconnecting...', 'info');
    } catch (error) {
      console.error('❌ ICE restart failed:', error);
      this.onNotification?.('Reconnection failed', 'error');
    }
  }
  
  // CRITICAL: Start monitoring video track state to prevent auto-disable - OPTIMIZED
  startVideoTrackMonitoring() {
    if (this.videoTrackMonitorInterval) {
      clearInterval(this.videoTrackMonitorInterval);
    }
    
    // CRITICAL: Wait 5 seconds before starting monitoring
    // This allows WebRTC to initialize smoothly without interference
    console.log('📹 Scheduling video track monitoring to start in 5 seconds...');
    
    setTimeout(() => {
      console.log('📹 Starting video track monitoring now...');
      
      this.videoTrackMonitorInterval = setInterval(() => {
        if (!this.localStream || this.mode !== 'video') {
          return;
        }
        
        const videoTracks = this.localStream.getVideoTracks();
        if (videoTracks.length === 0) {
          return;
        }
        
        videoTracks.forEach((track, index) => {
          // Only re-enable if track is disabled but should be enabled
          if (!track.enabled && !this.isVideoManuallyDisabled) {
            console.log(`⚠️ AUTO-DISABLE DETECTED! Video track ${index} re-enabling...`);
            track.enabled = true;
            
            // Notify callback to update UI
            if (this.onLocalStream) {
              this.onLocalStream(this.localStream);
            }
          }
        });
      }, 3000); // Check every 3 seconds (less aggressive)
      
      console.log('✅ Video track monitoring started');
    }, 5000); // Wait 5 seconds before starting
  }
  
  // CRITICAL: Stop monitoring video track state
  stopVideoTrackMonitoring() {
    if (this.videoTrackMonitorInterval) {
      clearInterval(this.videoTrackMonitorInterval);
      this.videoTrackMonitorInterval = null;
      console.log('✅ Video track monitoring stopped');
    }
  }
}

// Create singleton instance
const webrtcService = new WebRTCService();

export default webrtcService;
