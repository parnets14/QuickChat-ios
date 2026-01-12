#!/usr/bin/env node

/**
 * Test Mobile App Authentication - Fixed Version
 */

const axios = require('axios');

const API_BASE_URL = 'https://skillhub-a00h.onrender.com/api';

const TEST_CREDENTIALS = {
  email: 'nandubhide@gmail.com',
  password: 'Nandu@123',
};

async function testMobileAuth() {
  console.log('🔐 Testing Mobile App Authentication...\n');

  try {
    console.log('1️⃣ Attempting login...');
    const loginResponse = await axios.post(
      `${API_BASE_URL}/auth/login`,
      TEST_CREDENTIALS,
    );

    console.log('✅ Login response received');
    console.log('   Full login response:');
    console.log(JSON.stringify(loginResponse.data, null, 2));

    if (loginResponse.data.success) {
      // Try different token paths
      const accessToken =
        loginResponse.data.token ||
        loginResponse.data.accessToken ||
        loginResponse.data.tokens?.accessToken ||
        loginResponse.data.data?.token ||
        loginResponse.data.data?.accessToken;

      if (accessToken) {
        console.log(
          `\n   ✅ Token found: ${accessToken.substring(0, 20)}...\n`,
        );

        console.log('2️⃣ Testing dashboard with valid token...');
        const dashboardResponse = await axios.get(
          `${API_BASE_URL}/users/dashboard`,
          {
            headers: {
              Authorization: `Bearer ${accessToken}`,
            },
          },
        );

        console.log('✅ Dashboard response received');
        console.log('   Dashboard response:');
        console.log(JSON.stringify(dashboardResponse.data, null, 2));
      } else {
        console.log('❌ No access token found in login response');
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

testMobileAuth().catch(console.error);
