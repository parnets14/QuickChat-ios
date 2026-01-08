#!/usr/bin/env node

/**
 * Test Call Initiation Flow
 *
 * This script verifies that the mobile app can successfully initiate calls
 * using the SearchScreen → ProviderCard → CallRequestModal → billing/start flow
 *
 * Usage: node test-call-initiation-flow.js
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

class CallInitiationTester {
  constructor() {
    this.mobileSocket = null;
    this.webSocket = null;
    this.mobileToken = null;
    this.webToken = null;
    this.mobileUserId = null;
    this.webUserId = null;
  }

  async runTests() {
    console.log('🧪 Testing Call Initiation Flow...\n');

    try {
      // Step 1: Authenticate users
      await this.authenticateUsers();

      // Step 2: Connect sockets
      await this.connectSockets();

      // Step 3: Test call initiation flow
      await this.testCallInitiationFlow();

      console.log('\n✅ Call initiation flow test completed!');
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

  async testCallInitiationFlow() {
    console.log('\n📞 Testing call initiation flow...\n');

    // Test 1: Search for providers (SearchScreen functionality)
    await this.testProviderSearch();

    // Test 2: Initiate call via billing/start (CallRequestModal functionality)
    await this.testCallInitiation();

    // Test 3: Verify ring notification sent (Socket functionality)
    await this.testRingNotification();
  }

  async testProviderSearch() {
    console.log('🔍 Testing provider search (SearchScreen API)...');

    try {
      const response = await this.makeRequest(
        'GET',
        '/users/search?limit=5',
        null,
        this.mobileToken,
      );

      if (response.success && response.data && response.data.length > 0) {
        console.log(`✅ Found ${response.data.length} providers`);
        console.log('📋 Sample provider:', {
          id: response.data[0]._id,
          name: response.data[0].fullName,
          profession: response.data[0].profession,
          rates: response.data[0].rates,
        });
        return response.data[0]; // Return first provider for testing
      } else {
        console.log('⚠️ No providers found in search');
        return null;
      }
    } catch (error) {
      console.log(`❌ Provider search failed: ${error.message}`);
      return null;
    }
  }

  async testCallInitiation() {
    console.log('📱 Testing call initiation (CallRequestModal flow)...');

    try {
      // Use web user as provider for mobile user to call
      const consultationData = {
        providerId: this.webUserId,
        consultationType: 'audio',
      };

      console.log(
        '📞 Starting consultation via billing/start...',
        consultationData,
      );

      const response = await this.makeRequest(
        'POST',
        '/billing/start',
        consultationData,
        this.mobileToken,
      );

      if (response.success) {
        const consultation = response.data;
        console.log('✅ Call initiated successfully:', {
          consultationId: consultation.consultationId,
          status: consultation.status,
          rate: consultation.rate,
        });
        return consultation;
      } else {
        console.log('❌ Call initiation failed:', response.message);
        return null;
      }
    } catch (error) {
      console.log(`❌ Call initiation error: ${error.message}`);
      return null;
    }
  }

  async testRingNotification() {
    console.log('🔔 Testing ring notification (Socket functionality)...');

    let ringReceived = false;

    // Listen for ring on web socket (provider side)
    this.webSocket.on('consultation:ring', data => {
      console.log('🔔 Ring notification received:', data);
      ringReceived = true;
    });

    this.webSocket.on('consultation:incoming-call', data => {
      console.log('📞 Incoming call notification received:', data);
      ringReceived = true;
    });

    try {
      // Mobile user sends ring to web user
      this.mobileSocket.emit('consultation:ring', {
        consultationId: 'test-ring-' + Date.now(),
      });

      // Wait for ring to be received
      await this.sleep(2000);

      if (ringReceived) {
        console.log('✅ Ring notification working');
      } else {
        console.log('⚠️ Ring notification not received');
      }
    } catch (error) {
      console.log(`❌ Ring notification test failed: ${error.message}`);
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
  const tester = new CallInitiationTester();
  tester.runTests().catch(console.error);
}

module.exports = CallInitiationTester;
