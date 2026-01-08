/**
 * Test Incoming Call System - Fixed Version
 *
 * This script tests the fixed incoming call functionality
 * with proper field mapping and permissions.
 */

const io = require('socket.io-client');

// Test configuration
const CONFIG = {
  API_URL: 'http://192.168.1.100:5001', // Update with your IP
  WEB_USER: {
    email: 'Shubham123@gmail.com',
    password: 'Shubham@123',
  },
  MOBILE_USER: {
    email: 'nandubhide@gmail.com',
    password: 'Nandu@123',
  },
};

async function testFixedIncomingCall() {
  console.log('🧪 Testing Fixed Mobile Incoming Call System...\n');

  try {
    // 1. Authenticate users
    console.log('1️⃣ Authenticating users...');

    const webAuthResponse = await fetch(`${CONFIG.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CONFIG.WEB_USER),
    });

    const mobileAuthResponse = await fetch(`${CONFIG.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CONFIG.MOBILE_USER),
    });

    if (!webAuthResponse.ok || !mobileAuthResponse.ok) {
      throw new Error('Authentication failed');
    }

    const webAuth = await webAuthResponse.json();
    const mobileAuth = await mobileAuthResponse.json();

    console.log('✅ Users authenticated');
    console.log(
      '   Web user:',
      webAuth.data.user.fullName,
      '(',
      webAuth.data.user._id,
      ')',
    );
    console.log(
      '   Mobile user:',
      mobileAuth.data.user.fullName,
      '(',
      mobileAuth.data.user._id,
      ')',
    );

    // 2. Connect sockets
    console.log('\n2️⃣ Connecting sockets...');

    const webSocket = io(CONFIG.API_URL, {
      auth: { token: webAuth.data.accessToken },
      transports: ['websocket', 'polling'],
    });

    const mobileSocket = io(CONFIG.API_URL, {
      auth: { token: mobileAuth.data.accessToken },
      transports: ['websocket', 'polling'],
    });

    // Wait for connections
    await Promise.all([
      new Promise((resolve, reject) => {
        webSocket.on('connect', () => {
          console.log('✅ Web socket connected:', webSocket.id);
          resolve();
        });
        webSocket.on('connect_error', reject);
        setTimeout(() => reject(new Error('Web socket timeout')), 10000);
      }),
      new Promise((resolve, reject) => {
        mobileSocket.on('connect', () => {
          console.log('✅ Mobile socket connected:', mobileSocket.id);
          resolve();
        });
        mobileSocket.on('connect_error', reject);
        setTimeout(() => reject(new Error('Mobile socket timeout')), 10000);
      }),
    ]);

    // 3. Set up mobile listeners
    console.log('\n3️⃣ Setting up mobile listeners...');

    mobileSocket.on('consultation:call-request', data => {
      console.log(
        '\n📞 ✅ Mobile received call request (consultation:call-request):',
        {
          consultationId: data.consultationId,
          clientName: data.clientName,
          clientId: data.clientId,
          type: data.type,
          amount: data.amount,
        },
      );
    });

    mobileSocket.on('consultation:incoming-call', data => {
      console.log(
        '\n📞 ✅ Mobile received incoming call (consultation:incoming-call):',
        {
          consultationId: data.consultationId,
          clientName: data.clientName,
          clientId: data.clientId,
          type: data.type,
          amount: data.amount,
        },
      );
    });

    // 4. Test with real-time billing format (matches your logs)
    console.log('\n4️⃣ Sending call with real-time billing format...');

    const realTimeBillingCallData = {
      consultationId: '6957952ead58bd06fbeade05',
      type: 'video',
      clientName: 'Shubham Choudhary',
      clientPhoto:
        'http://localhost:5001/uploads/photo-1766049505393-13543535.jpg',
      clientId: '6943aa41a517365ff302e849',
      amount: 1,
      isFirstMinuteFree: true,
      isFree: false,
      timestamp: new Date().toISOString(),
      source: 'real-time-billing',
    };

    console.log(
      '📞 Sending real-time billing format call:',
      realTimeBillingCallData,
    );

    // Send to both event types
    mobileSocket.emit('consultation:call-request', realTimeBillingCallData);
    mobileSocket.emit('consultation:incoming-call', realTimeBillingCallData);

    // 5. Test with standard format
    console.log('\n5️⃣ Sending call with standard format...');

    const standardCallData = {
      consultationId: 'TEST_STANDARD_' + Date.now(),
      from: webAuth.data.user._id,
      to: mobileAuth.data.user._id,
      fromName: webAuth.data.user.fullName,
      toName: mobileAuth.data.user.fullName,
      callType: 'audio',
      rate: 0,
      amount: 0,
      isFreeCall: true,
    };

    console.log('📞 Sending standard format call:', standardCallData);
    webSocket.emit('consultation:call-request', standardCallData);

    // 6. Wait and observe
    console.log('\n6️⃣ Waiting for mobile app response...');
    console.log(
      '📱 Check your mobile device - incoming call modal should appear!',
    );
    console.log('🔍 Look for these logs in mobile app:');
    console.log('   - "📞 Processing incoming call"');
    console.log('   - "📞 ✅ Showing incoming call notification"');
    console.log('   - "📞 IncomingCallProvider: Showing incoming call modal"');

    // Keep test running
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log('\n✅ Test completed!');
    console.log('📱 If the incoming call modal appeared, the fix is working!');

    // Cleanup
    webSocket.disconnect();
    mobileSocket.disconnect();
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
  }
}

// Run the test
if (require.main === module) {
  testFixedIncomingCall()
    .then(() => {
      console.log('\n🏁 Test finished');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Test crashed:', error);
      process.exit(1);
    });
}

module.exports = { testFixedIncomingCall };
