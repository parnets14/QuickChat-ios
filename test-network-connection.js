#!/usr/bin/env node

/**
 * Network Connection Test for QuickChat Mobile App
 * Tests connectivity to the backend server
 */

const axios = require('axios');

const API_BASE_URL = 'https://skillhub-a00h.onrender.com/api';
const BACKEND_URL = 'https://skillhub-a00h.onrender.com';

console.log('🌐 Testing network connection to backend...\n');

async function testConnection() {
  console.log(`📡 Testing connection to: ${BACKEND_URL}`);

  try {
    // Test 1: Basic server connectivity
    console.log('1️⃣ Testing basic server connectivity...');
    const response = await axios.get(BACKEND_URL, { timeout: 5000 });
    console.log('✅ Server is reachable');
    console.log(`   Status: ${response.status}`);
    console.log(`   Response: ${response.data?.message || 'OK'}\n`);
  } catch (error) {
    console.log('❌ Server is not reachable');
    console.log(`   Error: ${error.message}`);
    console.log(`   Code: ${error.code}\n`);

    if (error.code === 'ECONNREFUSED') {
      console.log('💡 Possible solutions:');
      console.log('   1. Make sure the backend server is running');
      console.log('   2. Check if the server is running on port 5001');
      console.log(
        '   3. Verify firewall settings allow connections on port 5001\n',
      );
    }

    return false;
  }

  try {
    // Test 2: API endpoint connectivity
    console.log('2️⃣ Testing API endpoint connectivity...');
    const apiResponse = await axios.get(`${API_BASE_URL}/health`, {
      timeout: 5000,
    });
    console.log('✅ API endpoint is reachable');
    console.log(`   Status: ${apiResponse.status}\n`);
  } catch (error) {
    console.log('❌ API endpoint test failed');
    console.log(`   Error: ${error.message}`);
    console.log(`   This might be normal if /health endpoint doesn't exist\n`);
  }

  try {
    // Test 3: Categories endpoint (should work without auth)
    console.log('3️⃣ Testing categories endpoint...');
    const categoriesResponse = await axios.get(`${API_BASE_URL}/categories`, {
      timeout: 5000,
    });
    console.log('✅ Categories endpoint is working');
    console.log(`   Status: ${categoriesResponse.status}`);
    console.log(
      `   Categories found: ${categoriesResponse.data?.data?.length || 0}\n`,
    );
  } catch (error) {
    console.log('❌ Categories endpoint test failed');
    console.log(`   Error: ${error.message}`);
    console.log(`   Status: ${error.response?.status}\n`);
  }

  return true;
}

async function testMobileDeviceConnection() {
  console.log('📱 Testing from mobile device perspective...\n');

  // Test different possible IP addresses
  const possibleIPs = [
    '192.168.1.60',
    '192.168.0.127', // Old IP from config
    'localhost',
    '127.0.0.1',
    '10.0.2.2', // Android emulator host
  ];

  for (const ip of possibleIPs) {
    const testUrl = `http://${ip}:5001`;
    console.log(`🔍 Testing IP: ${ip}`);

    try {
      const response = await axios.get(testUrl, { timeout: 3000 });
      console.log(
        `✅ ${ip} - Server is reachable (Status: ${response.status})`,
      );
    } catch (error) {
      console.log(`❌ ${ip} - ${error.code || error.message}`);
    }
  }
}

async function checkBackendStatus() {
  console.log('\n🔍 Checking backend server status...\n');

  try {
    // Check if backend process is running
    const { execSync } = require('child_process');

    // Check if port 5001 is in use
    try {
      const netstat = execSync('netstat -an | findstr :5001', {
        encoding: 'utf8',
      });
      if (netstat.includes(':5001')) {
        console.log('✅ Port 5001 is in use (backend likely running)');
        console.log(`   Details: ${netstat.trim()}\n`);
      } else {
        console.log('❌ Port 5001 is not in use (backend not running)\n');
      }
    } catch (error) {
      console.log('❌ Could not check port status\n');
    }

    // Check if node processes are running
    try {
      const processes = execSync('tasklist | findstr node', {
        encoding: 'utf8',
      });
      if (processes) {
        console.log('✅ Node.js processes found:');
        console.log(processes);
      } else {
        console.log('❌ No Node.js processes found\n');
      }
    } catch (error) {
      console.log('❌ Could not check Node.js processes\n');
    }
  } catch (error) {
    console.log('❌ Error checking backend status:', error.message);
  }
}

async function main() {
  console.log('🚀 QuickChat Mobile - Network Connection Test\n');
  console.log('='.repeat(50));

  await checkBackendStatus();
  await testConnection();
  await testMobileDeviceConnection();

  console.log('\n' + '='.repeat(50));
  console.log('📋 TROUBLESHOOTING GUIDE:\n');

  console.log('If backend is not running:');
  console.log('  cd Quick-chat-backend');
  console.log('  npm start\n');

  console.log('If IP address is wrong:');
  console.log('  1. Update QuickChatApp/src/config/constants.js');
  console.log('  2. Change BASE_URL to correct IP address');
  console.log('  3. Restart mobile app\n');

  console.log('If firewall is blocking:');
  console.log('  1. Allow Node.js through Windows Firewall');
  console.log('  2. Allow port 5001 in firewall settings');
  console.log('  3. Try disabling firewall temporarily for testing\n');

  console.log('If using Android emulator:');
  console.log('  1. Use IP 10.0.2.2 instead of 192.168.1.60');
  console.log(
    '  2. Or use adb port forwarding: adb reverse tcp:5001 tcp:5001\n',
  );
}

main().catch(console.error);
