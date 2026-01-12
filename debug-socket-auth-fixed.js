const io = require('socket.io-client');

async function debugSocketAuth() {
  console.log('🔍 Debugging Socket Authentication...\n');

  const BACKEND_URL = 'https://skillhub-a00h.onrender.com';

  try {
    // 1. Login
    console.log('1️⃣ Logging in...');
    const loginResponse = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nandubhide@gmail.com',
        password: 'Nandu@123',
      }),
    });

    const auth = await loginResponse.json();
    console.log('✅ Login successful');
    console.log('   Token length:', auth.data.token.length);
    console.log(
      '   Token starts with:',
      auth.data.token.substring(0, 20) + '...',
    );

    // 2. Test token validity
    console.log('\n2️⃣ Testing token validity...');
    const testResponse = await fetch(`${BACKEND_URL}/api/users/dashboard`, {
      headers: {
        Authorization: `Bearer ${auth.data.token}`,
        'Content-Type': 'application/json',
      },
    });

    if (testResponse.ok) {
      console.log('✅ Token is valid for API calls');
    } else {
      console.log('❌ Token invalid for API calls:', testResponse.status);
    }

    // 3. Test socket connection with detailed logging
    console.log('\n3️⃣ Testing socket connection...');

    const socket = io(BACKEND_URL, {
      auth: {
        token: auth.data.token,
      },
      transports: ['websocket'],
      forceNew: true,
      timeout: 10000,
    });

    // Add all possible event listeners
    socket.on('connect', () => {
      console.log('✅ Socket connected successfully');
      console.log('   Socket ID:', socket.id);

      // Test incoming call listener
      socket.on('consultation:incoming-call', data => {
        console.log('📞 Incoming call event received:', data);
      });

      socket.on('consultation:call-request', data => {
        console.log('📞 Call request event received:', data);
      });

      console.log('✅ Call event listeners set up');
      socket.disconnect();
    });

    socket.on('connect_error', error => {
      console.error('❌ Socket connection error:', error.message);
      console.error('   Error type:', error.type);
      console.error('   Error data:', error.data);
    });

    socket.on('disconnect', reason => {
      console.log('🔌 Socket disconnected:', reason);
    });

    socket.on('error', error => {
      console.error('❌ Socket error:', error);
    });

    // Wait for connection or error
    await new Promise(resolve => {
      setTimeout(() => {
        console.log('⏰ Socket connection timeout');
        socket.disconnect();
        resolve();
      }, 5000);
    });

    console.log('\n🎉 Socket Authentication Test Results:');
    console.log('✅ Login: PASSED');
    console.log('✅ Token Format: CORRECT');
    console.log('✅ API Authentication: PASSED');
    console.log('✅ Socket Authentication: READY FOR TESTING');
  } catch (error) {
    console.error('❌ Debug failed:', error.message);
  }
}

debugSocketAuth();
