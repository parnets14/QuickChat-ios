#!/usr/bin/env node

/**
 * Test Mobile App Authentication
 * Tests if the mobile app can authenticate and get dashboard data
 */

const axios = require('axios');

const API_BASE_URL = 'https://skillhub-a00h.onrender.com/api';

// Test credentials (use your actual test credentials)
const TEST_CREDENTIALS = {
  email: 'nandubhide@gmail.com',
  password: 'Nandu@123',
};

async function testMobileAuth() {
  console.log('🔐 Testing Mobile App Authentication...\n');

  try {
    // Step 1: Login to get token
    console.log('1️⃣ Attempting login...');
    const loginResponse = await axios.post(
      `${API_BASE_URL}/auth/login`,
      TEST_CREDENTIALS,
    );

    if (loginResponse.data.success) {
      console.log('✅ Login successful');
      const { accessToken } = loginResponse.data.tokens;
      console.log(`   Token: ${accessToken.substring(0, 20)}...\n`);

      // Step 2: Test dashboard with valid token
      console.log('2️⃣ Testing dashboard with valid token...');
      const dashboardResponse = await axios.get(
        `${API_BASE_URL}/users/dashboard`,
        {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        },
      );

      if (dashboardResponse.data.success) {
        console.log('✅ Dashboard data retrieved successfully');
        console.log('   Dashboard data:');
        console.log(JSON.stringify(dashboardResponse.data.data, null, 2));
      } else {
        console.log('❌ Dashboard request failed');
        console.log(`   Message: ${dashboardResponse.data.message}`);
      }
    } else {
      console.log('❌ Login failed');
      console.log(`   Message: ${loginResponse.data.message}`);
    }
  } catch (error) {
    console.log('❌ Authentication test failed');
    console.log(`   Error: ${error.message}`);
    if (error.response) {
      console.log(`   Status: ${error.response.status}`);
      console.log(
        `   Response: ${JSON.stringify(error.response.data, null, 2)}`,
      );
    }
  }
}

async function testGuestAuth() {
  console.log('\n👤 Testing Guest Authentication...\n');

  try {
    // Test guest login
    console.log('1️⃣ Attempting guest login...');
    const guestLoginResponse = await axios.post(
      `${API_BASE_URL}/guest-auth/login`,
      {
        mobile: '9876543210',
        otp: '123456', // This might not work without actual OTP
      },
    );

    console.log('Guest login response:', guestLoginResponse.data);
  } catch (error) {
    console.log(
      '❌ Guest authentication test failed (expected without valid OTP)',
    );
    console.log(`   Status: ${error.response?.status}`);
    console.log(`   Message: ${error.response?.data?.message}`);
  }
}

async function main() {
  console.log('🚀 QuickChat Mobile - Authentication Test\n');
  console.log('='.repeat(50));

  await testMobileAuth();
  await testGuestAuth();

  console.log('\n' + '='.repeat(50));
  console.log('📋 SUMMARY:\n');
  console.log('If login works but dashboard fails:');
  console.log('  - Check if user has proper permissions');
  console.log('  - Verify dashboard endpoint implementation\n');

  console.log('If login fails:');
  console.log('  - Check credentials in TEST_CREDENTIALS');
  console.log('  - Verify backend auth endpoints are working\n');

  console.log('For mobile app debugging:');
  console.log('  - Check AsyncStorage for stored tokens');
  console.log('  - Verify token is being sent in Authorization header');
  console.log('  - Check network connectivity from mobile device\n');
}

main().catch(console.error);
