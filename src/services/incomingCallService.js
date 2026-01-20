import { Alert, Vibration } from 'react-native';
import chatSocketService from './chatSocket';
import notificationService from './notificationService';
import ringtoneService from './ringtoneService';
import { store } from '../store/store';

class IncomingCallService {
  constructor() {
    this.isInitialized = false;
    this.currentCall = null;
    this.listeners = new Map();
  }

  // Initialize the service
  async initialize() {
    if (this.isInitialized) return;

    console.log('📞 Initializing incoming call service...');

    // Request notification permissions (optional - don't block if it fails)
    try {
      const hasPermission = await notificationService.requestPermission();
      if (hasPermission) {
        console.log('✅ Notification permissions granted');
      } else {
        console.log(
          'ℹ️ Notification permissions not available, continuing without them',
        );
      }
    } catch (error) {
      console.log(
        'ℹ️ Could not request notification permissions, continuing without them:',
        error.message,
      );
    }

    // Connect to socket first
    this.connectSocket();

    this.isInitialized = true;
    console.log('✅ Incoming call service initialized');
  }

  // Connect to socket and setup listeners
  async connectSocket() {
    try {
      console.log('📞 Connecting socket for incoming call service...');

      // CRITICAL FIX: Don't try to connect socket during registration/login flow
      // Check if user is authenticated first
      const { store } = require('../store/store');
      const state = store.getState();
      const isAuthenticated = state.auth.isAuthenticated;
      const isGuest = state.auth.isGuest;

      if (!isAuthenticated && !isGuest) {
        console.log(
          '📞 User not authenticated yet - skipping socket connection for incoming calls',
        );
        return;
      }

      // Get socket from chatSocketService
      await chatSocketService.connect();
      const socket = chatSocketService.getSocket();

      if (!socket) {
        console.warn('⚠️ Socket not available for incoming call service');
        // Retry after delay
        setTimeout(() => this.connectSocket(), 2000);
        return;
      }

      if (!socket.connected) {
        console.warn('⚠️ Socket not connected yet, waiting...');

        // Wait for connection
        socket.on('connect', () => {
          console.log(
            '📞 Socket connected, setting up incoming call listeners...',
          );
          this.setupSocketListeners(socket);
        });

        // If already connecting, just setup listeners when ready
        if (socket.connecting) {
          return;
        }

        // Retry after delay
        setTimeout(() => this.connectSocket(), 2000);
        return;
      }

      console.log(
        '📞 Socket already connected, setting up incoming call listeners...',
      );
      this.setupSocketListeners(socket);
    } catch (error) {
      console.error('❌ Error connecting socket for incoming calls:', error);
      // Don't retry if it's an authentication error during registration
      if (error.message && error.message.includes('Authentication required')) {
        console.log('📞 Authentication required - will retry after user login');
        return;
      }
      // Retry after delay for other errors
      setTimeout(() => this.connectSocket(), 5000);
    }
  }

  // Setup socket listeners for incoming calls
  setupSocketListeners(socket) {
    if (!socket) {
      console.warn('⚠️ No socket provided for incoming call service');
      return;
    }

    console.log('📞 Setting up socket listeners for incoming calls...');

    // Listen for incoming call requests (PRIMARY EVENT)
    socket.on('consultation:call-request', data => {
      console.log('📞 consultation:call-request received:', data);
      this.handleIncomingCall(data);
    });

    // Listen for incoming call requests (ALTERNATIVE EVENT NAME)
    socket.on('consultation:incoming-call', data => {
      console.log('📞 consultation:incoming-call received:', data);
      this.handleIncomingCall(data);
    });

    // Listen for ring notifications (WEB APP STYLE)
    socket.on('consultation:ring', data => {
      console.log('📞 consultation:ring received:', data);
      // Convert ring data to call data format
      const callData = {
        consultationId: data.consultationId,
        type: 'audio', // Default to audio, will be updated by consultation details
        clientName: 'Incoming Call',
        amount: 0,
        timestamp: new Date().toISOString(),
        source: 'ring-notification',
      };
      this.handleIncomingCall(callData);
    });

    // Listen for call cancellation (multiple event names for compatibility)
    socket.on('consultation:call-cancelled', data => {
      console.log('📞 Call cancelled (call-cancelled):', data);
      this.handleCallCancelled(data);
    });

    // Listen for auto-cancellation (when caller cancels before answer)
    socket.on('consultation:auto-cancelled', data => {
      console.log('📞 Call auto-cancelled (caller side):', data);
      this.handleCallCancelled(data);
    });

    // Listen for cancellation (when receiver gets notified of cancellation)
    socket.on('consultation:cancelled', data => {
      console.log('📞 Call cancelled (receiver side):', data);
      this.handleCallCancelled(data);
    });

    // Listen for call timeout
    socket.on('consultation:call-timeout', data => {
      console.log('📞 Call timed out:', data);
      this.handleCallTimeout(data);
    });

    // Listen for call acceptance confirmation
    socket.on('consultation:call-accepted', data => {
      console.log('📞 Call accepted confirmation:', data);
      this.emit('call_accepted_confirmation', data);
    });

    // Listen for call rejection confirmation
    socket.on('consultation:call-rejected', data => {
      console.log('📞 Call rejected confirmation:', data);
      this.emit('call_rejected_confirmation', data);
    });

    // Test socket connection with ping
    socket.emit('ping', response => {
      console.log('📞 Socket ping response:', response);
    });
  }

  // Handle incoming call - Auto-accept for professional experience
  handleIncomingCall(callData) {
    try {
      console.log('📞 ===== INCOMING CALL =====');
      console.log('📞 Call data:', JSON.stringify(callData, null, 2));

      const state = store.getState();
      const currentUser = state.auth.user;
      const currentUserId = currentUser?._id || currentUser?.id;

      // Handle different call data formats
      const callerId = callData.from || callData.clientId;
      const targetUserId = callData.to || callData.providerId || currentUserId;
      const callerName = callData.fromName || callData.clientName;
      const targetName =
        callData.toName ||
        currentUser?.fullName ||
        currentUser?.name ||
        'Provider';

      // Convert IDs to strings for comparison
      const currentUserIdStr = currentUserId ? currentUserId.toString() : '';
      const callerIdStr = callerId ? callerId.toString() : '';
      const targetUserIdStr = targetUserId ? targetUserId.toString() : '';

      console.log('📞 Processing incoming call:', {
        callerId: callerIdStr,
        targetUserId: targetUserIdStr,
        currentUserId: currentUserIdStr,
        callerName,
        targetName,
        isForCurrentUser: targetUserIdStr === currentUserIdStr,
      });

      // Normalize call data
      const normalizedCallData = {
        ...callData,
        from: callerId,
        to: targetUserId,
        fromName: callerName,
        toName: targetName,
        callType: callData.callType || callData.type || 'video',
        rate: callData.rate || callData.amount || 0,
        amount: callData.amount || callData.rate || 0,
        clientPhoto: callData.clientPhoto || callData.fromPhoto,
        timestamp: Date.now(),
      };

      // Check if call is for current user
      const shouldShowCall =
        targetUserIdStr === currentUserIdStr ||
        !targetUserId ||
        (!callerId && !targetUserId);

      if (shouldShowCall) {
        console.log('📞 ✅ Showing incoming call modal');

        // Store current call data
        this.currentCall = normalizedCallData;

        // Emit event to show incoming call modal
        this.emit('incoming_call', this.currentCall);

        // Show system notification with ringtone
        this.showSystemNotification(normalizedCallData);
      } else if (callerIdStr === currentUserIdStr) {
        console.log('📞 ❌ Ignoring call - self-call detected');
      } else {
        console.log('📞 ⚠️ Call not for current user, ignoring');
      }
    } catch (error) {
      console.error('❌ Error handling incoming call:', error);
    }
  }

  // Accept current call
  acceptCall() {
    if (!this.currentCall) {
      console.warn('No current call to accept');
      return;
    }

    // Prevent duplicate acceptance
    if (this.currentCall.isAccepting) {
      console.warn('Call is already being accepted, ignoring duplicate');
      return;
    }

    // Mark as accepting to prevent duplicates
    this.currentCall.isAccepting = true;

    console.log('Accepting call:', this.currentCall.consultationId);

    // Stop vibration
    try {
      Vibration.cancel();
    } catch (error) {
      console.log('Could not cancel vibration:', error);
    }

    // CRITICAL: Reset WebRTC service before accepting new call
    const webrtcService = require('./webrtcService').default;
    if (webrtcService) {
      console.log('🔄 Resetting WebRTC service before accepting call...');
      webrtcService.reset();
    }

    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      // Send acceptance in multiple formats for maximum compatibility
      const acceptanceData = {
        consultationId: this.currentCall.consultationId,
        from: this.currentCall.to, // Provider (mobile user)
        to: this.currentCall.from, // Client (web user)
        providerId: this.currentCall.to,
        clientId: this.currentCall.from,
        accepted: true,
        acceptedBy: 'provider',
        acceptedByName: this.currentCall.providerName || 'Provider',
        timestamp: new Date().toISOString(),
        source: 'mobile-app',
        callType: this.currentCall.type || 'video',
      };

      // Send acceptance events
      socket.emit('consultation:call-accept', acceptanceData);
      socket.emit('consultation:call-accepted', acceptanceData);
      socket.emit('webrtc:call-accepted', acceptanceData);

      console.log('Call acceptance events sent to caller');
    } else {
      console.warn('Socket not connected, cannot send acceptance');
    }

    // Store call data for navigation before clearing
    const callDataForNavigation = { ...this.currentCall };

    // Emit event for UI to handle
    this.emit('call_accepted', callDataForNavigation);

    // Clear current call immediately to prevent duplicate processing
    this.currentCall = null;
  }

  // Handle call cancellation
  handleCallCancelled(data) {
    if (
      this.currentCall &&
      this.currentCall.consultationId === data.consultationId
    ) {
      console.log('📞 Current call was cancelled', data);
      
      // CRITICAL FIX: Stop ringtone and vibration when call is cancelled
      try {
        ringtoneService.stopRingtone();
        Vibration.cancel();
        console.log('✅ Ringtone and vibration stopped (call cancelled)');
      } catch (error) {
        console.log('Could not stop ringtone/vibration:', error);
      }
      
      this.currentCall = null;
      // Pass the cancellation data to listeners
      this.emit('call_cancelled', data);
    }
  }

  // Handle call timeout
  handleCallTimeout(data) {
    if (
      this.currentCall &&
      this.currentCall.consultationId === data.consultationId
    ) {
      console.log('📞 Current call timed out', data);
      
      // CRITICAL FIX: Stop ringtone and vibration when call times out
      try {
        ringtoneService.stopRingtone();
        Vibration.cancel();
        console.log('✅ Ringtone and vibration stopped (call timeout)');
      } catch (error) {
        console.log('Could not stop ringtone/vibration:', error);
      }
      
      this.currentCall = null;
      // Pass the timeout data to listeners
      this.emit('call_timeout', data);
    }
  }

  // Show system notification
  showSystemNotification(callData) {
    try {
      console.log('🔔 Starting ringtone and vibration for incoming call...');
      
      // CRITICAL FIX: Start ringtone for incoming call
      ringtoneService.startRingtone();

      // Add vibration for incoming calls
      const vibrationPattern = [0, 1000, 500, 1000, 500, 1000]; // Ring pattern
      Vibration.vibrate(vibrationPattern, true); // Repeat until stopped

      // Use the notification service for better UX
      notificationService.showIncomingCallNotification(callData);
      
      console.log('✅ Ringtone and vibration started successfully');
    } catch (error) {
      console.error('❌ Error showing system notification:', error);

      // Fallback to basic alert
      const callerName =
        callData.fromName || callData.clientName || 'Unknown Caller';
      const callType = callData.callType || callData.type || 'audio';

      Alert.alert(
        `Incoming ${callType} call`,
        `${callerName} is calling you`,
        [
          {
            text: 'Decline',
            style: 'cancel',
            onPress: () => this.rejectCall(),
          },
          {
            text: 'Accept',
            onPress: () => this.acceptCall(),
          },
        ],
        { cancelable: false },
      );
    }
  }

  // Accept current call
  acceptCall() {
    if (!this.currentCall) {
      console.warn('No current call to accept');
      return;
    }

    // Prevent duplicate acceptance
    if (this.currentCall.isAccepting) {
      console.warn('Call is already being accepted, ignoring duplicate');
      return;
    }

    // Mark as accepting to prevent duplicates
    this.currentCall.isAccepting = true;

    console.log('Accepting call:', this.currentCall.consultationId);

    // Stop ringtone and vibration
    try {
      ringtoneService.stopRingtone();
      Vibration.cancel();
    } catch (error) {
      console.log('Could not stop ringtone/vibration:', error);
    }

    // Start call audio
    const isVideo = this.currentCall.callType === 'video' || this.currentCall.type === 'video';
    ringtoneService.startCallAudio(isVideo);

    // CRITICAL: Reset WebRTC service before accepting new call
    const webrtcService = require('./webrtcService').default;
    if (webrtcService) {
      console.log('🔄 Resetting WebRTC service before accepting call...');
      webrtcService.reset();
    }

    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      // Send acceptance in multiple formats for maximum compatibility
      const acceptanceData = {
        consultationId: this.currentCall.consultationId,
        from: this.currentCall.to, // Provider (mobile user)
        to: this.currentCall.from, // Client (web user)
        providerId: this.currentCall.to,
        clientId: this.currentCall.from,
        accepted: true,
        acceptedBy: 'provider',
        acceptedByName: this.currentCall.providerName || 'Provider',
        timestamp: new Date().toISOString(),
        source: 'mobile-app',
        callType: this.currentCall.type || 'video',
      };

      // Send acceptance events
      socket.emit('consultation:call-accept', acceptanceData);
      socket.emit('consultation:call-accepted', acceptanceData);
      socket.emit('webrtc:call-accepted', acceptanceData);

      // Also emit a direct trigger for offer creation
      socket.emit('webrtc:create-offer-request', {
        consultationId: this.currentCall.consultationId,
        from: this.currentCall.to, // Provider requesting offer from client
        to: this.currentCall.from, // Client should create offer
        requestedBy: 'mobile-provider',
        timestamp: new Date().toISOString(),
      });

      console.log('Call acceptance events sent to caller');
    } else {
      console.warn('Socket not connected, cannot send acceptance');
    }

    // Store call data for navigation before clearing
    const callDataForNavigation = { ...this.currentCall };

    // Emit event for UI to handle
    this.emit('call_accepted', callDataForNavigation);

    // Clear current call immediately to prevent duplicate processing
    this.currentCall = null;
  }

  // Reject current call
  rejectCall() {
    if (!this.currentCall) {
      console.warn('⚠️ No current call to reject');
      return;
    }

    console.log('📞 Rejecting call:', this.currentCall.consultationId);

    // Stop ringtone and vibration
    try {
      ringtoneService.stopRingtone();
      Vibration.cancel();
    } catch (error) {
      console.log('Could not stop ringtone/vibration:', error);
    }

    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      socket.emit('consultation:call-reject', {
        consultationId: this.currentCall.consultationId,
        from: this.currentCall.to, // Provider (mobile user)
        to: this.currentCall.from, // Client (web user)
        providerId: this.currentCall.to,
        clientId: this.currentCall.from,
        reason: 'Call declined by provider',
        rejected: true,
        rejectedBy: 'provider',
        timestamp: new Date().toISOString(),
      });

      console.log('📞 Call rejection sent to caller');
    } else {
      console.warn('⚠️ Socket not connected, cannot send rejection');
    }

    // Emit event for UI to handle
    this.emit('call_rejected', this.currentCall);

    // Clear current call
    this.currentCall = null;
  }

  // Ignore current call (same as reject but different reason)
  ignoreCall() {
    if (!this.currentCall) {
      console.warn('⚠️ No current call to ignore');
      return;
    }

    console.log('📞 Ignoring call:', this.currentCall.consultationId);

    // Stop ringtone and vibration
    try {
      ringtoneService.stopRingtone();
      Vibration.cancel();
    } catch (error) {
      console.log('Could not stop ringtone/vibration:', error);
    }

    const socket = chatSocketService.getSocket();
    if (socket && socket.connected) {
      socket.emit('consultation:call-reject', {
        consultationId: this.currentCall.consultationId,
        from: this.currentCall.to, // Provider (mobile user)
        to: this.currentCall.from, // Client (web user)
        providerId: this.currentCall.to,
        clientId: this.currentCall.from,
        reason: 'Call ignored by provider',
        ignored: true,
        ignoredBy: 'provider',
        timestamp: new Date().toISOString(),
      });

      console.log('📞 Call ignore sent to caller');
    } else {
      console.warn('⚠️ Socket not connected, cannot send ignore');
    }

    // Emit event for UI to handle
    this.emit('call_ignored', this.currentCall);

    // Clear current call
    this.currentCall = null;
  }

  // Get current call data
  getCurrentCall() {
    return this.currentCall;
  }

  // Check if there's an active incoming call
  hasIncomingCall() {
    return this.currentCall !== null;
  }

  // Event listener management
  addListener(event, callback) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, []);
    }
    this.listeners.get(event).push(callback);

    // Return unsubscribe function
    return () => {
      this.removeListener(event, callback);
    };
  }

  removeListener(event, callback) {
    if (this.listeners.has(event)) {
      const callbacks = this.listeners.get(event);
      const index = callbacks.indexOf(callback);
      if (index > -1) {
        callbacks.splice(index, 1);
      }
    }
  }

  emit(event, data) {
    if (this.listeners.has(event)) {
      this.listeners.get(event).forEach(callback => {
        try {
          callback(data);
        } catch (error) {
          console.error('❌ Error in incoming call listener:', error);
        }
      });
    }
  }

  // Cleanup
  cleanup() {
    console.log('🧹 Cleaning up incoming call service...');

    this.currentCall = null;
    this.listeners.clear();

    // Remove socket listeners
    const socket = chatSocketService.getSocket();
    if (socket) {
      socket.off('consultation:call-request');
      socket.off('consultation:incoming-call');
      socket.off('consultation:ring');
      socket.off('consultation:call-cancelled');
      socket.off('consultation:auto-cancelled');
      socket.off('consultation:cancelled');
      socket.off('consultation:call-timeout');
      socket.off('consultation:call-accepted');
      socket.off('consultation:call-rejected');
    }

    this.isInitialized = false;
    console.log('✅ Incoming call service cleaned up');
  }

  // Reconnect after network issues
  reconnect() {
    console.log('🔄 Reconnecting incoming call service...');
    this.cleanup();
    this.initialize();
  }

  // Debug method to test incoming call functionality
  debugIncomingCall(testData = null) {
    const defaultTestData = {
      consultationId: 'TEST_CONSULTATION_' + Date.now(),
      from: '6943aa41a517365ff302e849', // Test user ID
      to: 'current_user_id', // Will be replaced with actual current user ID
      fromName: 'Test Caller',
      toName: 'Current User',
      callType: 'audio',
      rate: 0,
      amount: 0,
      clientPhoto: null,
    };

    const callData = testData || defaultTestData;

    // Replace with actual current user ID
    if (callData.to === 'current_user_id') {
      const state = store.getState();
      const currentUser = state.auth.user;
      const currentUserId = currentUser?._id || currentUser?.id;
      callData.to = currentUserId;
    }

    console.log('🧪 Debug: Triggering incoming call with data:', callData);
    this.handleIncomingCall(callData);
  }

  // Get debug info
  getDebugInfo() {
    const socket = chatSocketService.getSocket();
    const state = store.getState();
    const currentUser = state.auth.user;

    return {
      isInitialized: this.isInitialized,
      hasCurrentCall: !!this.currentCall,
      currentCall: this.currentCall,
      socketConnected: socket?.connected || false,
      socketId: socket?.id || null,
      currentUser: {
        id: currentUser?._id || currentUser?.id,
        name: currentUser?.fullName || currentUser?.name,
      },
      listenersCount: this.listeners.size,
    };
  }
}

export default new IncomingCallService();
