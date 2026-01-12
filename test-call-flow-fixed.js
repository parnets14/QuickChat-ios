/**
 * Test Call Flow - Fixed Version
 *
 * This script tests the complete call flow from web to mobile
 * with proper acceptance/rejection feedback.
 */

const io = require('socket.io-client');

// Test configuration
const CONFIG = {
  API_URL: 'https://skillhub-a00h.onrender.com', // Your actual IP from logs
  WEB_USER: {
    email: 'Shubham123@gmail.com',
    password: 'Shubham@123',
  },
  MOBILE_USER: {
    email: 'nandubhide@gmail.com',
    password: 'Nandu@123',
  },
};

async function testCallFlowFixed() {
  console.log('🧪 Testing Fixed Call Flow (Web → Mobile)...\n');

  try {
    // 1. Authenticate both users
    console.log('1️⃣ Authenticating users...');

    const [webAuthResponse, mobileAuthResponse] = await Promise.all([
      fetch(`${CONFIG.API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CONFIG.WEB_USER),
      }),
      fetch(`${CONFIG.API_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(CONFIG.MOBILE_USER),
      }),
    ]);

    if (!webAuthResponse.ok || !mobileAuthResponse.ok) {
      throw new Error('Authentication failed');
    }

    const webAuth = await webAuthResponse.json();
    const mobileAuth = await mobileAuthResponse.json();

    console.log('✅ Users authenticated');
    console.log(
      '   Web (Caller):',
      webAuth.data.user.fullName,
      '(',
      webAuth.data.user._id,
      ')',
    );
    console.log(
      '   Mobile (Provider):',
      mobileAuth.data.user.fullName,
      '(',
      mobileAuth.data.user._id,
      ')',
    );

    // 2. Create consultation
    console.log('\n2️⃣ Creating consultation...');

    const consultationResponse = await fetch(
      `${CONFIG.API_URL}/api/consultations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${webAuth.data.accessToken}`,
        },
        body: JSON.stringify({
          providerId: mobileAuth.data.user._id,
          type: 'video',
          rate: 1,
          message: 'Test call from web to mobile',
        }),
      },
    );

    if (!consultationResponse.ok) {
      throw new Error('Consultation creation failed');
    }

    const consultation = await consultationResponse.json();
    console.log('✅ Consultation created:', consultation.data._id);

    // 3. Connect sockets
    console.log('\n3️⃣ Connecting sockets...');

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

    // 4. Set up listeners
    console.log('\n4️⃣ Setting up listeners...');

    // Web socket listeners (caller)
    webSocket.on('consultation:call-accept', data => {
      console.log('\n🎉 ✅ WEB RECEIVED CALL ACCEPTANCE:', {
        consultationId: data.consultationId,
        acceptedBy: data.acceptedBy,
        providerId: data.providerId,
        timestamp: data.timestamp,
      });
      console.log(
        '📱 Web app should now navigate to consultation room or show "Call Accepted" state',
      );
    });

    webSocket.on('consultation:call-reject', data => {
      console.log('\n❌ WEB RECEIVED CALL REJECTION:', {
        consultationId: data.consultationId,
        reason: data.reason,
        rejectedBy: data.rejectedBy,
        timestamp: data.timestamp,
      });
      console.log('📱 Web app should show "Call Declined" message');
    });

    // Mobile socket listeners (provider)
    mobileSocket.on('consultation:call-request', data => {
      console.log('\n📞 ✅ MOBILE RECEIVED CALL REQUEST:', {
        consultationId: data.consultationId,
        clientName: data.clientName,
        type: data.type,
        amount: data.amount,
      });
      console.log('📱 Mobile app should show incoming call modal');
    });

    mobileSocket.on('consultation:incoming-call', data => {
      console.log('\n📞 ✅ MOBILE RECEIVED INCOMING CALL:', {
        consultationId: data.consultationId,
        clientName: data.clientName,
        type: data.type,
        amount: data.amount,
      });
      console.log('📱 Mobile app should show incoming call modal');
    });

    // 5. Send call request
    console.log('\n5️⃣ Sending call request from web to mobile...');

    const callData = {
      consultationId: consultation.data._id,
      type: 'video',
      clientName: webAuth.data.user.fullName,
      clientPhoto: webAuth.data.user.profilePhoto || null,
      clientId: webAuth.data.user._id,
      amount: 1,
      isFirstMinuteFree: true,
      isFree: false,
      timestamp: new Date().toISOString(),
      source: 'real-time-billing',
    };

    console.log('📞 Sending call data:', callData);

    // Send to mobile (this should trigger the incoming call modal)
    mobileSocket.emit('consultation:incoming-call', callData);

    // 6. Wait for user interaction
    console.log('\n6️⃣ Waiting for mobile user to accept/reject call...');
    console.log('📱 Please check your mobile device:');
    console.log('   1. Incoming call modal should appear');
    console.log('   2. Accept the call to test acceptance flow');
    console.log('   3. Or reject to test rejection flow');
    console.log('   4. Watch web console for feedback');

    // Keep test running for 60 seconds
    await new Promise(resolve => setTimeout(resolve, 60000));

    console.log('\n✅ Test completed!');
    console.log('📊 Expected results:');
    console.log('   - Mobile: Incoming call modal appeared');
    console.log('   - Mobile: Accept/Reject buttons worked');
    console.log('   - Web: Received acceptance/rejection feedback');
    console.log('   - Mobile: Navigated to consultation room on accept');

    // Cleanup
    webSocket.disconnect();
    mobileSocket.disconnect();
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
  }
}

// Run the test
if (require.main === module) {
  testCallFlowFixed()
    .then(() => {
      console.log('\n🏁 Test finished');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Test crashed:', error);
      process.exit(1);
    });
}

module.exports = { testCallFlowFixed };
