/**
 * Test Incoming Call System - No Sound Library
 *
 * This script tests the incoming call system without react-native-sound
 * using only built-in vibration for feedback.
 */

const io = require('socket.io-client');

// Test configuration
const CONFIG = {
  API_URL: 'http://192.168.1.100:5001', // Update with your IP
  MOBILE_USER: {
    email: 'nandubhide@gmail.com',
    password: 'Nandu@123',
  },
};

async function testIncomingCallNoSound() {
  console.log('🧪 Testing Incoming Call System (No Sound Library)...\n');

  try {
    // 1. Authenticate mobile user
    console.log('1️⃣ Authenticating mobile user...');

    const mobileAuthResponse = await fetch(`${CONFIG.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CONFIG.MOBILE_USER),
    });

    if (!mobileAuthResponse.ok) {
      throw new Error('Mobile authentication failed');
    }

    const mobileAuth = await mobileAuthResponse.json();
    console.log('✅ Mobile user authenticated:', mobileAuth.data.user.fullName);

    // 2. Connect mobile socket
    console.log('\n2️⃣ Connecting mobile socket...');

    const mobileSocket = io(CONFIG.API_URL, {
      auth: { token: mobileAuth.data.accessToken },
      transports: ['websocket', 'polling'],
    });

    await new Promise((resolve, reject) => {
      mobileSocket.on('connect', () => {
        console.log('✅ Mobile socket connected:', mobileSocket.id);
        resolve();
      });
      mobileSocket.on('connect_error', reject);
      setTimeout(() => reject(new Error('Mobile socket timeout')), 10000);
    });

    // 3. Set up listeners
    console.log('\n3️⃣ Setting up listeners...');

    mobileSocket.on('consultation:call-request', data => {
      console.log('\n📞 ✅ Call request received:', {
        consultationId: data.consultationId,
        clientName: data.clientName || data.fromName,
        type: data.type || data.callType,
        amount: data.amount || data.rate,
      });
    });

    mobileSocket.on('consultation:incoming-call', data => {
      console.log('\n📞 ✅ Incoming call received:', {
        consultationId: data.consultationId,
        clientName: data.clientName || data.fromName,
        type: data.type || data.callType,
        amount: data.amount || data.rate,
      });
    });

    // 4. Test different call formats
    console.log('\n4️⃣ Testing different call formats...');

    // Format 1: Real-time billing format (from your logs)
    const realTimeCall = {
      consultationId: 'TEST_REALTIME_' + Date.now(),
      type: 'audio',
      clientName: 'Test Caller (Real-time)',
      clientId: '6943aa41a517365ff302e849',
      amount: 0,
      isFirstMinuteFree: true,
      isFree: true,
      timestamp: new Date().toISOString(),
      source: 'real-time-billing',
    };

    console.log('📞 Sending real-time format call...');
    mobileSocket.emit('consultation:call-request', realTimeCall);

    await new Promise(resolve => setTimeout(resolve, 2000));

    // Format 2: Standard format
    const standardCall = {
      consultationId: 'TEST_STANDARD_' + Date.now(),
      from: '6943aa41a517365ff302e849',
      to: mobileAuth.data.user._id,
      fromName: 'Test Caller (Standard)',
      callType: 'video',
      rate: 50,
      amount: 50,
    };

    console.log('📞 Sending standard format call...');
    mobileSocket.emit('consultation:incoming-call', standardCall);

    await new Promise(resolve => setTimeout(resolve, 2000));

    // Format 3: Minimal format
    const minimalCall = {
      consultationId: 'TEST_MINIMAL_' + Date.now(),
      clientName: 'Test Caller (Minimal)',
      type: 'audio',
    };

    console.log('📞 Sending minimal format call...');
    mobileSocket.emit('consultation:call-request', minimalCall);

    // 5. Wait for results
    console.log('\n5️⃣ Waiting for mobile app response...');
    console.log('📱 Check your mobile device for incoming call modals!');
    console.log('🔍 Expected behavior:');
    console.log('   - Modal appears for each test call');
    console.log('   - Vibration pattern starts (no sound library needed)');
    console.log('   - Accept/Reject/Ignore buttons work');
    console.log('   - Auto-reject after 60 seconds');

    await new Promise(resolve => setTimeout(resolve, 20000));

    console.log('\n✅ Test completed!');
    console.log(
      '📱 The incoming call system should work without sound library',
    );
    console.log('🔔 Vibration provides the ring feedback');

    mobileSocket.disconnect();
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
  }
}

// Run the test
if (require.main === module) {
  testIncomingCallNoSound()
    .then(() => {
      console.log('\n🏁 Test finished');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Test crashed:', error);
      process.exit(1);
    });
}

module.exports = { testIncomingCallNoSound };
