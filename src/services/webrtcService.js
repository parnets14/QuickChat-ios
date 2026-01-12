// Conditional WebRTC imports with fallback
let mediaDevices = null;
let RTCPeerConnection = null;
let RTCIceCandidate = null;
let RTCSessionDescription = null;
let webrtcAvailable = false;
let webrtcError = null;

// Permission handling
let PermissionsAndroid = null;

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

    console.log('🔍 WebRTC components check:', {
      mediaDevices: !!mediaDevices,
      RTCPeerConnection: !!RTCPeerConnection,
      RTCIceCandidate: !!RTCIceCandidate,
      RTCSessionDescription: !!RTCSessionDescription,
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

class WebRTCService {
  constructor() {
    this.peerConnection = null;
    this.localStream = null;
    this.remoteStream = null;
    this.consultationId = null;
    this.isInitiator = false;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.callStartTime = null;
    this.reconnectAttempts = 0;
    this.maxReconnectAttempts = 3;
    this.isConnecting = false;
    this.networkChangeTimeout = null;

    // WebRTC configuration optimized for IP-based connections
    this.configuration = {
      iceServers: [
        // Primary Google STUN servers
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' },

        // Additional reliable STUN servers
        { urls: 'stun:stun.services.mozilla.com' },

        // Free TURN servers for better connectivity through NAT/firewalls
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
      ],
      iceCandidatePoolSize: 10,
      iceTransportPolicy: 'all',
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      sdpSemantics: 'unified-plan',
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
      'Network connection lost. Call may be interrupted.',
      'warning',
    );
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
        return true;
      }

      // CRITICAL FIX: If initialized for different consultation, reset first
      if (this.peerConnection && this.consultationId !== consultationId) {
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
      this.mode = mode;
      this.isInitiator = isInitiator;
      this.isConnecting = true;
      this.reconnectAttempts = 0;

      // Ensure socket connection
      await chatSocketService.connect();

      // Join consultation room
      chatSocketService.joinConsultation(consultationId);

      // Set up socket event listeners for WebRTC signaling
      this.setupSocketListeners();

      // Create peer connection first
      this.createPeerConnection();

      // Request permissions and get user media
      const permissionsGranted = await this.requestPermissions(mode);

      if (!permissionsGranted) {
        throw new Error('Camera/microphone permissions denied');
      }

      // Get user media after permissions are granted
      await this.startLocalMedia(mode);

      this.onNotification?.('Call ready', 'success');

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
      console.log('📥 Current consultation ID:', this.consultationId);
      console.log('📥 Offer consultation ID:', data.consultationId);
      console.log('📥 Has peer connection:', !!this.peerConnection);

      // For cross-platform calls, automatically process the offer if we're already in a call
      if (this.consultationId === data.consultationId && this.peerConnection) {
        console.log('📞 Auto-processing offer for active consultation');
        await this.handleOffer(data.offer);
        return;
      }

      // If we don't have a peer connection but the consultation ID matches, initialize WebRTC first
      if (this.consultationId === data.consultationId && !this.peerConnection) {
        console.log(
          '📞 Consultation ID matches but no peer connection - initializing WebRTC...',
        );
        try {
          // Initialize WebRTC as answerer (not initiator)
          await this.initialize(
            data.consultationId,
            this.mode || 'video',
            false,
          );

          // Now process the offer
          if (this.peerConnection) {
            console.log('📞 WebRTC initialized, processing offer...');
            await this.handleOffer(data.offer);
            return;
          }
        } catch (error) {
          console.error(
            '❌ Failed to initialize WebRTC for incoming offer:',
            error,
          );
        }
      }

      // Store pending offer for manual acceptance like web app
      global.pendingOffer = {
        offer: data.offer,
        from: data.from,
        consultationId: data.consultationId,
      };

      // Notify UI about incoming call
      this.onIncomingCall?.(data);
      this.onNotification?.(
        `Incoming ${this.mode || 'audio'} call! Tap "Accept Call" to join.`,
        'info',
      );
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

      // For cross-platform calls, automatically process the offer if we're already in a call
      if (this.consultationId === data.consultationId && this.peerConnection) {
        console.log(
          '📞 Auto-processing web format offer for active consultation',
        );
        await this.handleOffer(data.offer);
        return;
      }

      // If we don't have a peer connection but the consultation ID matches, initialize WebRTC first
      if (this.consultationId === data.consultationId && !this.peerConnection) {
        console.log(
          '📞 Consultation ID matches but no peer connection - initializing WebRTC...',
        );
        try {
          // Initialize WebRTC as answerer (not initiator)
          await this.initialize(
            data.consultationId,
            this.mode || 'video',
            false,
          );

          // Now process the offer
          if (this.peerConnection) {
            console.log('📞 WebRTC initialized, processing offer...');
            await this.handleOffer(data.offer);
            return;
          }
        } catch (error) {
          console.error(
            '❌ Failed to initialize WebRTC for incoming offer:',
            error,
          );
        }
      }

      // Store pending offer for manual acceptance like web app
      global.pendingOffer = {
        offer: data.offer,
        from: data.from,
        consultationId: data.consultationId,
      };

      // Notify UI about incoming call
      this.onIncomingCall?.(data);
      this.onNotification?.(
        `Incoming ${this.mode || 'audio'} call! Tap "Accept Call" to join.`,
        'info',
      );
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

      if (this.consultationId === data.consultationId && this.peerConnection) {
        await this.createOffer();
      }
    });

    // Handle call acceptance from mobile provider
    socket.on('consultation:call-accepted', async data => {
      console.log('Call accepted notification received:', data);

      // If we're the initiator (client calling provider), create offer when provider accepts
      if (
        this.isInitiator &&
        this.consultationId === data.consultationId &&
        this.peerConnection
      ) {
        // Small delay to ensure provider is ready
        setTimeout(async () => {
          try {
            await this.createOffer();
            console.log('✅ WebRTC offer created after provider acceptance');
          } catch (error) {
            console.error(
              '❌ Failed to create offer after provider acceptance:',
              error,
            );
          }
        }, 1000);
      } else if (!this.isInitiator) {
        // If we're not the initiator (answerer), just wait for offer
        console.log('📞 Call accepted - waiting for offer as answerer...');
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
      console.log('� User joined consultation (web format):', data);
      // If we're the initiator and have local stream, create offer
      if (this.isInitiator && this.localStream) {
        setTimeout(() => {
          this.createOffer();
        }, 1000); // Small delay to ensure both sides are ready
      }
    });

    console.log('✅ WebRTC socket listeners set up successfully');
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
      console.log('🎥 Remote track received!', event.track.kind);

      if (event.streams && event.streams[0]) {
        this.remoteStream = event.streams[0];
        console.log('🎥 Remote stream set:', this.remoteStream.id);
        this.onRemoteStream?.(this.remoteStream);
      } else {
        // Handle case where stream is not provided with track
        console.log('🎥 Creating remote stream from track');
        if (!this.remoteStream) {
          this.remoteStream = new MediaStream();
        }
        this.remoteStream.addTrack(event.track);
        this.onRemoteStream?.(this.remoteStream);
      }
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

        this.onNotification?.('Call connected successfully!', 'success');
      } else if (state === 'connecting') {
        console.log('🔄 MOBILE: Peer connection CONNECTING...');
        this.isConnecting = true;
        this.onNotification?.('Establishing connection...', 'info');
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

        this.onNotification?.('Connection established!', 'success');
      } else if (state === 'checking') {
        console.log('🔍 MOBILE: ICE checking connection paths...');
        this.isConnecting = true;
        this.onNotification?.('Connecting...', 'info');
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
        }, 2000);
      }
    };

    console.log('✅ Peer connection created');
  }

  // Start local media (camera/microphone) like web app
  async startLocalMedia(mode = 'audio') {
    try {
      console.log('🎤 Starting local media...', { mode });

      // Double-check permissions before accessing media
      const hasPermissions = await this.checkPermissions(mode);
      if (!hasPermissions) {
        console.log('🔐 Permissions not granted, requesting again...');
        const granted = await this.requestPermissions(mode);
        if (!granted) {
          throw new Error(
            'Camera/microphone permissions required for video calls',
          );
        }
      }

      const constraints = {
        video:
          mode === 'video'
            ? {
                width: { ideal: 640, max: 1280 },
                height: { ideal: 480, max: 720 },
                frameRate: { ideal: 15, max: 30 },
                facingMode: 'user',
              }
            : false,
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      };

      console.log('🎤 Requesting media with constraints:', constraints);
      this.localStream = await mediaDevices.getUserMedia(constraints);
      console.log('✅ Local media started successfully');

      // Add tracks to peer connection using modern API
      if (this.peerConnection) {
        this.localStream.getTracks().forEach(track => {
          console.log(`📡 Adding ${track.kind} track to peer connection`);
          this.peerConnection.addTrack(track, this.localStream);
        });
        console.log('✅ All tracks added to peer connection');
      }

      this.onLocalStream?.(this.localStream);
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
    try {
      console.log('📞 Creating WebRTC offer...');

      if (!this.peerConnection) {
        throw new Error('Peer connection not initialized');
      }

      if (!this.consultationId) {
        console.error('❌ No consultation ID available for offer');
        throw new Error('No consultation ID available for offer');
      }

      console.log('📞 Creating offer for consultation:', this.consultationId);

      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: this.mode === 'video',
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
        this.onNotification?.(
          'Call offer sent. Waiting for response...',
          'info',
        );

        // Update connection state to indicate we're waiting for answer
        this.connectionState = 'connecting';
        this.onConnectionStateChange?.('connecting');
      } else {
        throw new Error('Socket not connected');
      }
    } catch (error) {
      console.error('❌ Error creating offer:', error);
      this.onError?.(error);
      throw error;
    }
  }

  // Handle received offer like web app
  async handleOffer(offer) {
    try {
      console.log('📞 Handling WebRTC offer...', {
        signalingState: this.peerConnection?.signalingState,
        hasRemoteDescription: !!this.peerConnection?.remoteDescription,
      });

      if (!this.peerConnection) {
        throw new Error('Peer connection not initialized');
      }

      // CRITICAL FIX: Check if we already have a remote description to prevent duplicate processing
      if (this.peerConnection.remoteDescription) {
        console.log(
          '⚠️ Remote description already set, ignoring duplicate offer',
        );
        return;
      }

      // CRITICAL FIX: More robust signaling state check
      const currentState = this.peerConnection.signalingState;
      if (currentState !== 'stable' && currentState !== 'have-local-offer') {
        console.log(
          `⚠️ Cannot set offer in signaling state: ${currentState}, ignoring`,
        );
        return;
      }

      // CRITICAL FIX: If we're in have-local-offer state, we need to handle this as a glare condition
      if (currentState === 'have-local-offer') {
        console.log('🔄 Handling glare condition - both sides sent offers');
        // In glare condition, the side with the lower session ID should act as answerer
        // For simplicity, mobile will always act as answerer in glare condition
        try {
          await this.peerConnection.setLocalDescription({ type: 'rollback' });
          console.log('✅ Rolled back local offer to handle glare');
        } catch (rollbackError) {
          console.log(
            '⚠️ Rollback failed, continuing anyway:',
            rollbackError.message,
          );
        }
      }

      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription(offer),
      );
      console.log('✅ Remote description set (offer)');

      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);
      console.log('✅ Local description set (answer)');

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

        // Send in both formats for cross-platform compatibility
        socket.emit('webrtc:answer', answerData);
        socket.emit('answer', answerData);

        console.log(
          '📤 Answer sent in both mobile and web formats for cross-platform compatibility',
        );
        this.onNotification?.('Answering call...', 'info');
      } else {
        throw new Error('Socket not connected');
      }

      // Process any queued ICE candidates
      await this.processQueuedIceCandidates();
    } catch (error) {
      console.error('❌ Error handling offer:', error);

      // CRITICAL FIX: Don't throw error for state-related issues, just log them
      if (
        error.message.includes('wrong state') ||
        error.message.includes('InvalidStateError')
      ) {
        console.log(
          'ℹ️ Offer handling failed due to state issue, but connection may still work',
        );
        return;
      }

      this.onError?.(error);
      throw error;
    }
  }

  // Handle received answer like web app
  async handleAnswer(answer) {
    try {
      console.log('📞 Handling WebRTC answer...');

      if (!this.peerConnection) {
        console.log('⚠️ No peer connection available, ignoring answer');
        return;
      }

      // Check if we already have a remote description to prevent duplicate processing
      if (this.peerConnection.remoteDescription) {
        console.log(
          '⚠️ Remote description already set, ignoring duplicate answer',
        );
        return;
      }

      // Check signaling state to prevent setting answer in wrong state
      if (this.peerConnection.signalingState !== 'have-local-offer') {
        console.log(
          `⚠️ Cannot set answer in signaling state: ${this.peerConnection.signalingState}, ignoring`,
        );
        return;
      }

      console.log('✅ Setting remote description (answer)...');
      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription(answer),
      );
      console.log('✅ Remote description set (answer)');

      this.onNotification?.(
        'Call answer received! Establishing connection...',
        'success',
      );

      // Process any queued ICE candidates
      await this.processQueuedIceCandidates();
    } catch (error) {
      console.error('❌ Error handling answer:', error);
      // Don't throw error for duplicate answer attempts
      if (error.message.includes('wrong state: stable')) {
        console.log('ℹ️ Answer already processed, connection is stable');
        return;
      }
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

      if (!this.peerConnection || !this.localStream) {
        throw new Error('Call not active');
      }

      // Get video stream
      const videoStream = await mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640, max: 1280 },
          height: { ideal: 480, max: 720 },
          frameRate: { ideal: 15, max: 30 },
          facingMode: 'user',
        },
        audio: true,
      });

      // Replace tracks in peer connection
      const videoTrack = videoStream.getVideoTracks()[0];
      const audioTrack = videoStream.getAudioTracks()[0];

      const senders = this.peerConnection.getSenders();

      // Replace or add video track
      const videoSender = senders.find(
        sender => sender.track && sender.track.kind === 'video',
      );

      if (videoSender) {
        await videoSender.replaceTrack(videoTrack);
      } else {
        this.peerConnection.addTrack(videoTrack, videoStream);
      }

      // Replace audio track
      const audioSender = senders.find(
        sender => sender.track && sender.track.kind === 'audio',
      );

      if (audioSender) {
        await audioSender.replaceTrack(audioTrack);
      }

      // Stop old stream
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = videoStream;

      this.onLocalStream?.(this.localStream);
      this.onNotification?.('Switched to video call!', 'success');

      return true;
    } catch (error) {
      console.error('❌ Error switching to video:', error);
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

      // Only create offer if we're the initiator (client calling provider)
      if (this.isInitiator) {
        console.log('📞 Creating offer as initiator...');
        await this.createOffer();
        this.onNotification?.('Call started! Waiting for response...', 'info');
      } else {
        console.log(
          '📞 Provider ready - waiting for client to create offer...',
        );
        this.onNotification?.('Ready to receive call...', 'info');
      }
    } catch (error) {
      console.error('❌ Error starting call:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to start call', 'error');
      throw error;
    }
  }

  // Upgrade to video like web app
  async upgradeToVideo() {
    try {
      console.log('📹 Upgrading to video...');

      if (!this.peerConnection) {
        throw new Error('No active call to upgrade');
      }

      // Switch to video mode
      await this.switchToVideo();

      // Create new offer with video
      const offer = await this.peerConnection.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });

      await this.peerConnection.setLocalDescription(offer);

      // Send video upgrade offer
      const socket = chatSocketService.getSocket();
      if (socket && socket.connected) {
        socket.emit('webrtc:video-upgrade-offer', {
          consultationId: this.consultationId,
          offer: offer,
        });
        console.log('📤 Video upgrade offer sent');
        this.onNotification?.('Video upgrade request sent...', 'info');
      }

      return true;
    } catch (error) {
      console.error('❌ Error upgrading to video:', error);
      this.onError?.(error);
      this.onNotification?.('Failed to upgrade to video', 'error');
      return false;
    }
  }

  // Toggle video track
  toggleVideo() {
    if (this.localStream) {
      const videoTrack = this.localStream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.enabled = !videoTrack.enabled;
        console.log('📹 Video toggled:', videoTrack.enabled);
        return videoTrack.enabled;
      }
    }
    return false;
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
        if (this.isInitiator) {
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
  endConsultation() {
    console.log('📞 Ending consultation...');

    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      socket.emit('consultation:end', {
        consultationId: this.consultationId,
      });
    }

    this.cleanup();
  }

  // Cleanup resources like web app
  cleanup() {
    // Stop call timer
    this.stopCallTimer();

    // Clear network change timeout
    if (this.networkChangeTimeout) {
      clearTimeout(this.networkChangeTimeout);
      this.networkChangeTimeout = null;
    }

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    // CRITICAL: Reset ALL state variables for subsequent calls
    this.remoteStream = null;
    this.consultationId = null;
    this.callStartTime = null;
    this.isConnecting = false;
    this.reconnectAttempts = 0;
    this.queuedIceCandidates = [];
    this.isInitiator = false;
    this.callMode = null;
    this.connectionState = 'new';
    this.iceConnectionState = 'new';
    this.isWebRTCInitialized = false;

    // Remove socket listeners
    const socket = chatSocketService.getSocket();
    if (socket) {
      socket.removeAllListeners('webrtc:offer');
      socket.removeAllListeners('webrtc:answer');
      socket.removeAllListeners('webrtc:ice-candidate');
      socket.removeAllListeners('webrtc:video-upgrade-offer');
      socket.removeAllListeners('webrtc:video-upgrade-answer');
      socket.removeAllListeners('consultation:ended');
      socket.removeAllListeners('consultation:call-timeout');
      socket.removeAllListeners('consultation:call-rejected');
    }

    // Reset callbacks to prevent stale references
    this.onLocalStream = null;
    this.onRemoteStream = null;
    this.onConnectionStateChange = null;
    this.onIceConnectionStateChange = null;
    this.onCallTimer = null;
    this.onNotification = null;
    this.onError = null;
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
  }

  // Get connection stats
  getConnectionStats() {
    return {
      connectionState: this.connectionState,
      iceConnectionState: this.iceConnectionState,
      isConnecting: this.isConnecting,
      reconnectAttempts: this.reconnectAttempts,
      hasLocalStream: !!this.localStream,
      hasRemoteStream: !!this.remoteStream,
      callStartTime: this.callStartTime,
    };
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
}

// Create singleton instance
const webrtcService = new WebRTCService();

export default webrtcService;
