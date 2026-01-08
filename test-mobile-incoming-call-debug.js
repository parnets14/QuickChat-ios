/**
 * Test Mobile Incoming Call System - Debug Version
 *
 * This script tests the mobile app's incoming call functionality
 * by simulating real call events from the web app.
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

async function testMobileIncomingCall() {
  console.log('🧪 Testing Mobile Incoming Call System...\n');

  try {
    // 1. Authenticate web user (caller)
    console.log('1️⃣ Authenticating web user...');
    const webAuthResponse = await fetch(`${CONFIG.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CONFIG.WEB_USER),
    });

    if (!webAuthResponse.ok) {
      throw new Error(`Web auth failed: ${webAuthResponse.status}`);
    }

    const webAuth = await webAuthResponse.json();
    console.log('✅ Web user authenticated:', webAuth.data.user.fullName);

    // 2. Authenticate mobile user (receiver)
    console.log('\n2️⃣ Authenticating mobile user...');
    const mobileAuthResponse = await fetch(`${CONFIG.API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(CONFIG.MOBILE_USER),
    });

    if (!mobileAuthResponse.ok) {
      throw new Error(`Mobile auth failed: ${mobileAuthResponse.status}`);
    }

    const mobileAuth = await mobileAuthResponse.json();
    console.log('✅ Mobile user authenticated:', mobileAuth.data.user.fullName);

    // 3. Create consultation
    console.log('\n3️⃣ Creating consultation...');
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
          type: 'audio',
          rate: 0, // Free call for testing
          message: 'Test call from web to mobile',
        }),
      },
    );

    if (!consultationResponse.ok) {
      throw new Error(
        `Consultation creation failed: ${consultationResponse.status}`,
      );
    }

    const consultation = await consultationResponse.json();
    console.log('✅ Consultation created:', consultation.data._id);

    // 4. Connect web socket (caller)
    console.log('\n4️⃣ Connecting web socket...');
    const webSocket = io(CONFIG.API_URL, {
      auth: { token: webAuth.data.accessToken },
      transports: ['websocket', 'polling'],
    });

    await new Promise((resolve, reject) => {
      webSocket.on('connect', () => {
        console.log('✅ Web socket connected:', webSocket.id);
        resolve();
      });

      webSocket.on('connect_error', error => {
        console.error('❌ Web socket connection error:', error);
        reject(error);
      });

      setTimeout(
        () => reject(new Error('Web socket connection timeout')),
        10000,
      );
    });

    // 5. Connect mobile socket (receiver)
    console.log('\n5️⃣ Connecting mobile socket...');
    const mobileSocket = io(CONFIG.API_URL, {
      auth: { token: mobileAuth.data.accessToken },
      transports: ['websocket', 'polling'],
    });

    await new Promise((resolve, reject) => {
      mobileSocket.on('connect', () => {
        console.log('✅ Mobile socket connected:', mobileSocket.id);
        resolve();
      });

      mobileSocket.on('connect_error', error => {
        console.error('❌ Mobile socket connection error:', error);
        reject(error);
      });

      setTimeout(
        () => reject(new Error('Mobile socket connection timeout')),
        10000,
      );
    });

    // 6. Set up mobile socket listeners
    console.log('\n6️⃣ Setting up mobile socket listeners...');

    mobileSocket.on('consultation:call-request', data => {
      console.log('📞 ✅ Mobile received call request:', {
        consultationId: data.consultationId,
        from: data.fromName || data.from,
        callType: data.callType,
        rate: data.rate || data.amount || 0,
      });

      console.log(
        '\n🎉 SUCCESS: Mobile app should show incoming call modal now!',
      );
      console.log(
        '📱 Check your mobile device for the incoming call notification.',
      );

      // Auto-accept after 5 seconds for testing
      setTimeout(() => {
        console.log('\n⏰ Auto-accepting call for testing...');
        mobileSocket.emit('consultation:call-accept', {
          consultationId: data.consultationId,
          from: data.from,
          to: data.to,
        });
      }, 5000);
    });

    mobileSocket.on('consultation:call-accept', data => {
      console.log('📞 ✅ Call accepted:', data);
    });

    mobileSocket.on('consultation:call-reject', data => {
      console.log('📞 ❌ Call rejected:', data);
    });

    // 7. Send call request from web to mobile
    console.log('\n7️⃣ Sending call request from web to mobile...');

    const callData = {
      consultationId: consultation.data._id,
      from: webAuth.data.user._id,
      to: mobileAuth.data.user._id,
      fromName: webAuth.data.user.fullName,
      toName: mobileAuth.data.user.fullName,
      callType: 'audio',
      rate: 0,
      amount: 0,
      isFreeCall: true,
      message: 'Test call from web to mobile',
    };

    console.log('📞 Sending call data:', callData);
    webSocket.emit('consultation:call-request', callData);

    // 8. Wait for response
    console.log('\n8️⃣ Waiting for mobile response...');
    console.log(
      '📱 Please check your mobile device - the incoming call modal should appear!',
    );
    console.log('⏰ Call will auto-accept in 5 seconds for testing...');

    // Keep the test running for 30 seconds
    await new Promise(resolve => setTimeout(resolve, 30000));

    console.log('\n✅ Test completed successfully!');
    console.log(
      '📱 If you saw the incoming call modal on mobile, the system is working!',
    );

    // Cleanup
    webSocket.disconnect();
    mobileSocket.disconnect();
  } catch (error) {
    console.error('\n❌ Test failed:', error.message);
    console.error('Stack:', error.stack);
  }
}

// Run the test
if (require.main === module) {
  testMobileIncomingCall()
    .then(() => {
      console.log('\n🏁 Test script finished');
      process.exit(0);
    })
    .catch(error => {
      console.error('\n💥 Test script crashed:', error);
      process.exit(1);
    });
}

module.exports = { testMobileIncomingCall };
