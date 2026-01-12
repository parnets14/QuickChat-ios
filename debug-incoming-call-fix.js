/**
 * Debug Script: Incoming Call Fix
 *
 * This script helps debug why incoming calls are not showing modal or ringtone.
 * Run this in the React Native debugger console to test.
 */

// Import services
import incomingCallService from './src/services/incomingCallService';
import chatSocketService from './src/services/chatSocketService';

const debugIncomingCallFix = {
  // Check incoming call service state
  checkIncomingCallService() {
    console.log('🔍 INCOMING CALL SERVICE CHECK:');
    console.log('- isInitialized:', incomingCallService.isInitialized);
    console.log('- hasIncomingCall:', incomingCallService.hasIncomingCall());
    console.log('- currentCall:', incomingCallService.getCurrentCall());

    const debugInfo = incomingCallService.getDebugInfo();
    console.log('- Debug info:', debugInfo);
  },

  // Check socket connection
  checkSocketConnection() {
    console.log('🔍 SOCKET CONNECTION CHECK:');
    const socket = chatSocketService.getSocket();
    console.log('- Socket exists:', !!socket);
    console.log('- Socket connected:', socket?.connected);
    console.log('- Socket ID:', socket?.id);

    if (socket) {
      const listeners = socket.eventNames();
      console.log('- Event listeners:', listeners);

      // Check for incoming call listeners
      const incomingCallListeners = listeners.filter(
        event => event.includes('call') || event.includes('ring'),
      );
      console.log('- Call-related listeners:', incomingCallListeners);
    }
  },

  // Test incoming call manually
  testIncomingCall() {
    console.log('🧪 TESTING INCOMING CALL:');

    const testCallData = {
      consultationId: 'TEST_CONSULTATION_' + Date.now(),
      from: 'web_user_id',
      to: 'mobile_user_id',
      fromName: 'Test Web User',
      toName: 'Mobile User',
      callType: 'video',
      rate: 0,
      amount: 0,
      timestamp: new Date().toISOString(),
    };

    console.log('📞 Triggering test incoming call:', testCallData);
    incomingCallService.debugIncomingCall(testCallData);
  },

  // Check if IncomingCallProvider is listening
  checkProviderListeners() {
    console.log('🔍 CHECKING PROVIDER LISTENERS:');

    // Check if service has listeners
    const listenerCount = incomingCallService.listeners?.size || 0;
    console.log('- Service listener count:', listenerCount);

    if (incomingCallService.listeners) {
      console.log(
        '- Registered events:',
        Array.from(incomingCallService.listeners.keys()),
      );
    }
  },

  // Initialize service manually
  initializeService() {
    console.log('🔄 MANUALLY INITIALIZING SERVICE:');

    incomingCallService
      .initialize()
      .then(() => {
        console.log('✅ Service initialized successfully');
        this.checkIncomingCallService();
      })
      .catch(error => {
        console.error('❌ Service initialization failed:', error);
      });
  },

  // Full diagnostic
  runFullDiagnostic() {
    console.log('🏥 RUNNING FULL INCOMING CALL DIAGNOSTIC:');

    this.checkIncomingCallService();
    this.checkSocketConnection();
    this.checkProviderListeners();

    console.log('🏥 DIAGNOSTIC COMPLETE');
    console.log('💡 To test: debugIncomingCallFix.testIncomingCall()');
  },

  // Test socket events
  testSocketEvents() {
    console.log('🧪 TESTING SOCKET EVENTS:');

    const socket = chatSocketService.getSocket();
    if (!socket) {
      console.error('❌ No socket connection');
      return;
    }

    // Test different event formats
    const testEvents = [
      'consultation:call-request',
      'consultation:incoming-call',
      'consultation:ring',
    ];

    testEvents.forEach(eventName => {
      console.log(`📡 Testing ${eventName}...`);

      const testData = {
        consultationId: 'TEST_' + Date.now(),
        from: 'test_web_user',
        to: 'test_mobile_user',
        fromName: 'Test Web User',
        callType: 'video',
      };

      socket.emit(eventName, testData);
    });
  },
};

// Export for use in debugger
global.debugIncomingCallFix = debugIncomingCallFix;

console.log('🧪 Incoming Call Debug Script Loaded');
console.log('Usage: debugIncomingCallFix.runFullDiagnostic()');
console.log('Available methods:', Object.keys(debugIncomingCallFix));

export default debugIncomingCallFix;
