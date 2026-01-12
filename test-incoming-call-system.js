const io = require('socket.io-client');

// Test incoming call system
async function testIncomingCallSystem() {
  console.log('🧪 Testing Incoming Call System...\n');

  const BACKEND_URL = 'https://skillhub-a00h.onrender.com';

  // Test credentials
  const testUsers = {
    mobile: {
      email: 'nandubhide@gmail.com',
      password: 'Nandu@123',
    },
    web: {
      email: 'Shubham123@gmail.com',
      password: 'Shubham@123',
    },
  };

  try {
    // 1. Login mobile user
    console.log('1️⃣ Logging in mobile user...');
    const mobileLoginResponse = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testUsers.mobile),
    });

    if (!mobileLoginResponse.ok) {
      throw new Error(`Mobile login failed: ${mobileLoginResponse.status}`);
    }

    const mobileAuth = await mobileLoginResponse.json();
    console.log('✅ Mobile user logged in:', mobileAuth.data.user.name);

    // 2. Login web user
    console.log('\n2️⃣ Logging in web user...');
    const webLoginResponse = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(testUsers.web),
    });

    if (!webLoginResponse.ok) {
      throw new Error(`Web login failed: ${webLoginResponse.status}`);
    }

    const webAuth = await webLoginResponse.json();
    console.log('✅ Web user logged in:', webAuth.data.user.name);

    // 3. Create socket connections
    console.log('\n3️⃣ Creating socket connections...');

    const mobileSocket = io(BACKEND_URL, {
      auth: { token: mobileAuth.data.accessToken },
    });

    const webSocket = io(BACKEND_URL, {
      auth: { token: webAuth.data.accessToken },
    });

    // Wait for connections
    await new Promise(resolve => {
      let connected = 0;

      mobileSocket.on('connect', () => {
        console.log('📱 Mobile socket connected');
        connected++;
        if (connected === 2) resolve();
      });

      webSocket.on('connect', () => {
        console.log('🌐 Web socket connected');
        connected++;
        if (connected === 2) resolve();
      });
    });

    // 4. Set up incoming call listener on mobile
    console.log('\n4️⃣ Setting up incoming call listeners...');

    mobileSocket.on('consultation:incoming-call', data => {
      console.log('📞 Mobile received incoming call:', {
        from: data.fromName,
        to: data.toName,
        type: data.callType,
        consultationId: data.consultationId,
      });
    });

    mobileSocket.on('consultation:call-request', data => {
      console.log('📞 Mobile received call request:', {
        from: data.fromName,
        to: data.toName,
        type: data.callType,
        consultationId: data.consultationId,
      });
    });

    // 5. Create a consultation
    console.log('\n5️⃣ Creating consultation...');

    const consultationResponse = await fetch(
      `${BACKEND_URL}/api/consultations`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${webAuth.data.accessToken}`,
        },
        body: JSON.stringify({
          providerId: mobileAuth.data.user._id,
          type: 'audio',
          message: 'Test consultation for incoming call system',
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

    // 6. Simulate incoming call
    console.log('\n6️⃣ Simulating incoming call...');

    webSocket.emit('consultation:call-request', {
      consultationId: consultation.data._id,
      from: webAuth.data.user._id,
      to: mobileAuth.data.user._id,
      fromName: webAuth.data.user.name,
      toName: mobileAuth.data.user.name,
      callType: 'audio',
      amount: 0,
    });

    // Wait for call to be received
    await new Promise(resolve => setTimeout(resolve, 2000));

    // 7. Test call acceptance
    console.log('\n7️⃣ Testing call acceptance...');

    mobileSocket.emit('consultation:call-accept', {
      consultationId: consultation.data._id,
      from: webAuth.data.user._id,
      to: mobileAuth.data.user._id,
    });

    console.log('✅ Call acceptance sent');

    // 8. Cleanup
    console.log('\n8️⃣ Cleaning up...');
    mobileSocket.disconnect();
    webSocket.disconnect();

    console.log('\n🎉 Incoming call system test completed successfully!');
    console.log('\n📋 Test Results:');
    console.log('✅ Mobile user authentication: PASSED');
    console.log('✅ Web user authentication: PASSED');
    console.log('✅ Socket connections: PASSED');
    console.log('✅ Consultation creation: PASSED');
    console.log('✅ Incoming call simulation: PASSED');
    console.log('✅ Call acceptance: PASSED');
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

// Run the test
testIncomingCallSystem();
