// Test login API endpoint
const axios = require('axios');

const testLogin = async () => {
  console.log('🧪 Testing login API endpoint...');

  const baseUrl = 'https://skillhub-a00h.onrender.com/api';

  try {
    console.log(`📡 Testing login at: ${baseUrl}/auth/login`);

    // Test login endpoint
    const response = await axios.post(
      `${baseUrl}/auth/login`,
      {
        mobile: '9876543210',
        password: 'test123',
      },
      {
        timeout: 10000,
        headers: {
          'Content-Type': 'application/json',
        },
      },
    );

    console.log('✅ Login API test successful!');
    console.log('📊 Response status:', response.status);
    console.log('📊 Response data:', response.data);
  } catch (error) {
    console.error('❌ Login API test failed:', error.message);

    if (error.response) {
      console.log('📊 Error status:', error.response.status);
      console.log('📊 Error data:', error.response.data);
    } else if (error.request) {
      console.log('📊 No response received');
      console.log('📊 Request config:', {
        url: error.config?.url,
        method: error.config?.method,
        timeout: error.config?.timeout,
      });
    }

    // Test if the server is reachable at all
    try {
      console.log('\n🔄 Testing basic server connectivity...');
      const pingResponse = await axios.get(
        `https://skillhub-a00h.onrender.com`,
        {
          timeout: 5000,
        },
      );
      console.log('✅ Server is reachable');
    } catch (pingError) {
      console.error('❌ Server is not reachable:', pingError.message);
    }
  }
};

testLogin();
