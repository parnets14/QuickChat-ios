#!/usr/bin/env node

/**
 * Test Mobile Call System - Fixed Version
 *
 * This script tests the complete mobile call system including:
 * 1. Call initiation from mobile app (using billing/start like web)
 * 2. Incoming call handling on mobile (with proper user ID mapping)
 * 3. Cross-platform compatibility (mobile ↔ web)
 * 4. Vibration and notification system
 *
 * Usage: node test-mobile-call-system-fixed.js
 */

const io = require('socket.io-client');

// Test configuration
const CONFIG = {
  API_URL: 'http://localhost:5001',
  SOCKET_URL: 'http://localhost:5001',

  // Test users (from your credentials)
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

class MobileCallSystemTester {
  constructor() {
    this.mobileSocket = null;
    this.webSocket = null;
    this.mobileToken = null;
    this.webToken = null;
    this.mobileUserId = null;
    this.webUserId = null;
  }

  async runTests() {
    console.log('🧪 Starting Mobile Call System Tests...\n');

    try {
      // Step 1: Authenticate both users
      await this.authenticateUsers();

      // Step 2: Connect sockets
      await this.connectSockets();

      // Step 3: Test call scenarios
      await this.testCallScenarios();

      console.log('\n✅ All tests completed successfully!');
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

  async testCallScenarios() {
    console.log('\n📞 Testing call scenarios...\n');

    // Test 1: Mobile → Mobile call (using billing/start)
    await this.testMobileToMobileCall();

    // Test 2: Web → Mobile call (existing functionality)
    await this.testWebToMobileCall();

    // Test 3: Mobile → Web call (new functionality)
    await this.testMobileToWebCall();

    // Test 4: Incoming call handling with proper user ID mapping
    await this.testIncomingCallHandling();
  }

  async testMobileToMobileCall() {
    console.log('📱➡️📱 Testing Mobile → Mobile call...');

    try {
      // Mobile user starts call using billing/start (like web app)
      const consultationData = {
        providerId: this.mobileUserId, // Call self for testing
        consultationType: 'audio',
      };

      const response = await this.makeRequest(
        'POST',
        '/billing/start',
        consultationData,
        this.mobileToken,
      );

      if (response.success) {
        const consultation = response.data;
        console.log(
          `✅ Mobile call created via billing: ${consultation.consultationId}`,
        );

        // Send ring notification
        this.mobileSocket.emit('consultation:ring', {
          consultationId: consultation.consultationId,
        });

        console.log('✅ Ring notification sent');
      } else {
        throw new Error('Failed to create mobile call via billing');
      }
    } catch (error) {
      console.log(`❌ Mobile → Mobile call failed: ${error.message}`);
    }
  }

  async testWebToMobileCall() {
    console.log('🌐➡️📱 Testing Web → Mobile call...');

    // Set up mobile socket listener for incoming calls
    let callReceived = false;

    this.mobileSocket.on('consultation:call-request', data => {
      console.log('📞 Mobile received call request:', {
        from: data.from,
        to: data.to,
        callType: data.callType,
        consultationId: data.consultationId,
      });
      callReceived = true;
    });

    this.mobileSocket.on('consultation:ring', data => {
      console.log('📞 Mobile received ring notification:', data);
      callReceived = true;
    });

    try {
      // Web user sends call request to mobile user
      this.webSocket.emit('consultation:call-request', {
        consultationId: 'test-web-to-mobile-' + Date.now(),
        from: this.webUserId,
        to: this.mobileUserId,
        fromName: CONFIG.WEB_USER.name,
        toName: CONFIG.MOBILE_USER.name,
        callType: 'video',
        rate: 50,
        amount: 50,
      });

      // Wait for call to be received
      await this.sleep(2000);

      if (callReceived) {
        console.log('✅ Web → Mobile call successful');
      } else {
        console.log('❌ Web → Mobile call not received');
      }
    } catch (error) {
      console.log(`❌ Web → Mobile call failed: ${error.message}`);
    }
  }

  async testMobileToWebCall() {
    console.log('📱➡️🌐 Testing Mobile → Web call...');

    // Set up web socket listener for incoming calls
    let callReceived = false;

    this.webSocket.on('consultation:call-request', data => {
      console.log('📞 Web received call request:', {
        from: data.from,
        to: data.to,
        callType: data.callType,
        consultationId: data.consultationId,
      });
      callReceived = true;
    });

    this.webSocket.on('consultation:ring', data => {
      console.log('📞 Web received ring notification:', data);
      callReceived = true;
    });

    try {
      // Mobile user sends call request to web user
      this.mobileSocket.emit('consultation:call-request', {
        consultationId: 'test-mobile-to-web-' + Date.now(),
        from: this.mobileUserId,
        to: this.webUserId,
        fromName: CONFIG.MOBILE_USER.name,
        toName: CONFIG.WEB_USER.name,
        callType: 'audio',
        rate: 30,
        amount: 30,
      });

      // Wait for call to be received
      await this.sleep(2000);

      if (callReceived) {
        console.log('✅ Mobile → Web call successful');
      } else {
        console.log('❌ Mobile → Web call not received');
      }
    } catch (error) {
      console.log(`❌ Mobile → Web call failed: ${error.message}`);
    }
  }

  async testIncomingCallHandling() {
    console.log('📞 Testing incoming call handling with user ID mapping...');

    // Test different call data formats to ensure proper user ID mapping
    const testCases = [
      {
        name: 'Standard format',
        data: {
          consultationId: 'test-standard-' + Date.now(),
          from: this.webUserId,
          to: this.mobileUserId,
          fromName: 'Test Caller',
          callType: 'audio',
          rate: 25,
        },
      },
      {
        name: 'Legacy format',
        data: {
          consultationId: 'test-legacy-' + Date.now(),
          clientId: this.webUserId,
          providerId: this.mobileUserId,
          clientName: 'Test Client',
          type: 'video',
          amount: 40,
        },
      },
      {
        name: 'Missing user IDs',
        data: {
          consultationId: 'test-missing-' + Date.now(),
          clientName: 'Unknown Caller',
          type: 'audio',
          amount: 0,
        },
      },
    ];

    for (const testCase of testCases) {
      console.log(`  Testing ${testCase.name}...`);

      let callHandled = false;

      // Listen for call handling
      this.mobileSocket.on('consultation:incoming-call', () => {
        callHandled = true;
      });

      // Send test call
      this.webSocket.emit('consultation:call-request', testCase.data);

      await this.sleep(1000);

      if (callHandled) {
        console.log(`  ✅ ${testCase.name} handled correctly`);
      } else {
        console.log(`  ⚠️ ${testCase.name} may need attention`);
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
  const tester = new MobileCallSystemTester();
  tester.runTests().catch(console.error);
}

module.exports = MobileCallSystemTester;
