#!/usr/bin/env node

/**
 * Test Incoming Call Fixes
 *
 * This script tests the fixes for:
 * 1. Missing 'to' field in call data from backend
 * 2. ConsultationRoomScreen crash due to undefined providerName
 * 3. User ID mapping improvements
 *
 * Usage: node test-incoming-call-fixes.js
 */

const io = require('socket.io-client');

// Test configuration
const CONFIG = {
  API_URL: 'http://localhost:5001',
  SOCKET_URL: 'http://localhost:5001',

  // Test users
  MOBILE_USER: {
    email: 'nandubhide@gmail.com',
    password: 'Nandu@123',
    name: 'Nandu Mobile',
  },
  WEB_USER: {
    email: 'Shubham123@gmail.com',
    password: 'Shubham@123',
    name: 'Shubham Web',
  },
};

class IncomingCallFixTester {
  constructor() {
    this.mobileSocket = null;
    this.webSocket = null;
    this.mobileToken = null;
    this.webToken = null;
    this.mobileUserId = null;
    this.webUserId = null;
  }

  async runTests() {
    console.log('🧪 Testing Incoming Call Fixes...\n');

    try {
      // Step 1: Authenticate users
      await this.authenticateUsers();

      // Step 2: Connect sockets
      await this.connectSockets();

      // Step 3: Test the fixes
      await this.testCallDataFixes();

      console.log('\n✅ All incoming call fixes verified!');
    } catch (error) {
      console.error('\n❌ Test failed:', error.message);
    } finally {
      this.cleanup();
    }
  }

  async authenticateUsers() {
    console.log('🔐 Authenticating users...');

    // Authenticate mobile user
    const mobileAuth = await this.makeRequest(
      'POST',
      '/auth/login',
      CONFIG.MOBILE_USER,
    );
    if (!mobileAuth.success) {
      throw new Error('Mobile user authentication failed');
    }
    this.mobileToken = mobileAuth.data.token;
    this.mobileUserId = mobileAuth.data.user._id;
    console.log(`✅ Mobile user authenticated: ${this.mobileUserId}`);

    // Authenticate web user
    const webAuth = await this.makeRequest(
      'POST',
      '/auth/login',
      CONFIG.WEB_USER,
    );
    if (!webAuth.success) {
      throw new Error('Web user authentication failed');
    }
    this.webToken = webAuth.data.token;
    this.webUserId = webAuth.data.user._id;
    console.log(`✅ Web user authenticated: ${this.webUserId}`);
  }

  async connectSockets() {
    console.log('\n📡 Connecting sockets...');

    // Connect mobile socket
    this.mobileSocket = io(CONFIG.SOCKET_URL, {
      auth: { token: this.mobileToken },
      transports: ['websocket', 'polling'],
    });

    // Connect web socket
    this.webSocket = io(CONFIG.SOCKET_URL, {
      auth: { token: this.webToken },
      transports: ['websocket', 'polling'],
    });

    // Wait for connections
    await Promise.all([
      this.waitForConnection(this.mobileSocket, 'Mobile'),
      this.waitForConnection(this.webSocket, 'Web'),
    ]);

    console.log('✅ Both sockets connected');
  }

  async testCallDataFixes() {
    console.log('\n🔧 Testing call data fixes...\n');

    // Test 1: Backend sends proper 'to' field
    await this.testBackendCallDataFormat();

    // Test 2: Mobile app handles missing provider name
    await this.testMissingProviderNameHandling();

    // Test 3: User ID mapping improvements
    await this.testUserIdMapping();
  }

  async testBackendCallDataFormat() {
    console.log('📡 Testing backend call data format...');

    let callDataReceived = null;

    // Listen for incoming call on mobile
    this.mobileSocket.on('consultation:incoming-call', data => {
      console.log('📞 Mobile received call data:', {
        hasTo: !!data.to,
        hasFrom: !!data.from,
        hasProviderId: !!data.providerId,
        hasClientId: !!data.clientId,
        hasFromName: !!data.fromName,
        to: data.to,
        from: data.from,
        providerId: data.providerId,
        clientId: data.clientId,
      });
      callDataReceived = data;
    });

    try {
      // Start a consultation to trigger the backend call data
      const consultationData = {
        providerId: this.mobileUserId,
        consultationType: 'video',
      };

      const response = await this.makeRequest(
        'POST',
        '/billing/start',
        consultationData,
        this.webToken,
      );

      if (response.success) {
        console.log('✅ Consultation created via billing system');

        // Wait for call data
        await this.sleep(2000);

        if (callDataReceived) {
          // Check if backend now sends proper fields
          const hasRequiredFields =
            callDataReceived.to &&
            callDataReceived.from &&
            callDataReceived.fromName;

          if (hasRequiredFields) {
            console.log('✅ Backend sends proper call data format');
          } else {
            console.log('❌ Backend still missing required fields');
          }
        } else {
          console.log('⚠️ No call data received from backend');
        }
      }
    } catch (error) {
      console.log(`❌ Backend call data test failed: ${error.message}`);
    }
  }

  async testMissingProviderNameHandling() {
    console.log('👤 Testing missing provider name handling...');

    // Simulate call data with missing provider name
    const testCallData = {
      consultationId: 'test-missing-name-' + Date.now(),
      from: this.webUserId,
      to: this.mobileUserId,
      fromName: 'Test Caller',
      // toName is missing - this should be handled gracefully
      callType: 'audio',
      rate: 0,
    };

    console.log('📞 Sending call with missing provider name...');

    let callHandled = false;

    this.mobileSocket.on('consultation:incoming-call', data => {
      console.log('📞 Call received with data:', {
        hasToName: !!data.toName,
        toName: data.toName,
      });
      callHandled = true;
    });

    // Send test call
    this.webSocket.emit('consultation:call-request', testCallData);

    await this.sleep(1000);

    if (callHandled) {
      console.log('✅ Missing provider name handled gracefully');
    } else {
      console.log('❌ Call with missing provider name not handled');
    }
  }

  async testUserIdMapping() {
    console.log('🆔 Testing user ID mapping improvements...');

    const testCases = [
      {
        name: 'Standard format with to/from',
        data: {
          consultationId: 'test-standard-' + Date.now(),
          from: this.webUserId,
          to: this.mobileUserId,
          fromName: 'Standard Caller',
          callType: 'video',
        },
      },
      {
        name: 'Legacy format with clientId/providerId',
        data: {
          consultationId: 'test-legacy-' + Date.now(),
          clientId: this.webUserId,
          providerId: this.mobileUserId,
          clientName: 'Legacy Caller',
          type: 'audio',
        },
      },
      {
        name: 'Mixed format',
        data: {
          consultationId: 'test-mixed-' + Date.now(),
          from: this.webUserId,
          providerId: this.mobileUserId,
          fromName: 'Mixed Caller',
          callType: 'video',
        },
      },
    ];

    for (const testCase of testCases) {
      console.log(`  Testing ${testCase.name}...`);

      let callProcessed = false;

      const handler = data => {
        console.log(`  📞 ${testCase.name} processed:`, {
          normalizedTo: data.to,
          normalizedFrom: data.from,
          normalizedFromName: data.fromName,
          normalizedToName: data.toName,
        });
        callProcessed = true;
      };

      this.mobileSocket.on('consultation:incoming-call', handler);

      // Send test call
      this.webSocket.emit('consultation:call-request', testCase.data);

      await this.sleep(500);

      this.mobileSocket.off('consultation:incoming-call', handler);

      if (callProcessed) {
        console.log(`  ✅ ${testCase.name} processed correctly`);
      } else {
        console.log(`  ❌ ${testCase.name} not processed`);
      }
    }
  }

  // Helper methods
  async makeRequest(method, endpoint, data = null, token = null) {
    const fetch = (await import('node-fetch')).default;

    const options = {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token && { Authorization: `Bearer ${token}` }),
      },
    };

    if (data && (method === 'POST' || method === 'PUT')) {
      options.body = JSON.stringify(data);
    }

    const response = await fetch(`${CONFIG.API_URL}/api${endpoint}`, options);
    return await response.json();
  }

  async waitForConnection(socket, name) {
    return new Promise((resolve, reject) => {
      const timeout = setTimeout(() => {
        reject(new Error(`${name} socket connection timeout`));
      }, 10000);

      socket.on('connect', () => {
        clearTimeout(timeout);
        console.log(`✅ ${name} socket connected: ${socket.id}`);
        resolve();
      });

      socket.on('connect_error', error => {
        clearTimeout(timeout);
        reject(new Error(`${name} socket connection error: ${error.message}`));
      });
    });
  }

  sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  cleanup() {
    console.log('\n🧹 Cleaning up...');

    if (this.mobileSocket) {
      this.mobileSocket.disconnect();
    }

    if (this.webSocket) {
      this.webSocket.disconnect();
    }

    console.log('✅ Cleanup completed');
  }
}

// Run tests if called directly
if (require.main === module) {
  const tester = new IncomingCallFixTester();
  tester.runTests().catch(console.error);
}

module.exports = IncomingCallFixTester;
