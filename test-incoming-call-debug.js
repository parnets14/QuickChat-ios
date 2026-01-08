#!/usr/bin/env node

/**
 * Debug Incoming Call Flow
 * Tests if mobile app receives incoming call notifications
 */

const axios = require('axios');

const BASE_URL = 'http://localhost:5001/api';

const MOBILE_USER = {
  email: 'nandubhide@gmail.com',
  password: 'Nandu@123',
};

const WEB_USER = {
  email: 'shubham123@gmail.com',
  password: 'Shubham123@',
};

async function testIncomingCallDebug() {
  console.log('🧪 Testing Incoming Call Debug...\n');

  try {
    // 1. Login mobile user (provider)
    console.log('1️⃣ Logging in mobile user (provider)...');
    const mobileLoginResponse = await axios.post(
      `${BASE_URL}/auth/login`,
      MOBILE_USER,
    );
    const mobileToken = mobileLoginResponse.data.data.token;
    const mobileUserId = mobileLoginResponse.data.data.user._id;
    console.log(`✅ Mobile user logged in: ${mobileUserId}`);

    // 2. Login web user (client)
    console.log('\n2️⃣ Logging in web user (client)...');
    const webLoginResponse = await axios.post(
      `${BASE_URL}/auth/login`,
      WEB_USER,
    );
    const webToken = webLoginResponse.data.data.token;
    const webUserId = webLoginResponse.data.data.user._id;
    console.log(`✅ Web user logged in: ${webUserId}`);

    // 3. Web user starts consultation
    console.log('\n3️⃣ Web user starting consultation with mobile user...');
    const consultationResponse = await axios.post(
      `${BASE_URL}/real-time-billing/start-consultation`,
      {
        providerId: mobileUserId,
        consultationType: 'video',
      },
      {
        headers: { Authorization: `Bearer ${webToken}` },
      },
    );

    console.log('✅ Consultation started:', {
      consultationId: consultationResponse.data.consultation._id,
      status: consultationResponse.data.consultation.status,
      type: consultationResponse.data.consultation.consultationType,
    });

    console.log('\n🔍 DEBUGGING CHECKLIST:');
    console.log('1. Check mobile app logs for:');
    console.log('   - "📞 Initializing incoming call service..."');
    console.log(
      '   - "📞 Socket connected, setting up incoming call listeners..."',
    );
    console.log('   - "📞 consultation:incoming-call received:"');
    console.log('   - "📞 IncomingCallProvider: Showing incoming call modal"');

    console.log('\n2. If no logs appear, check:');
    console.log('   - Is mobile app running and logged in?');
    console.log('   - Is socket connection established?');
    console.log('   - Are there any network connectivity issues?');

    console.log('\n3. Backend should emit:');
    console.log('   - Event: "consultation:incoming-call"');
    console.log('   - To room: `user:${providerId}`');
    console.log(`   - Provider ID: ${mobileUserId}`);

    console.log('\n✅ Test setup complete. Check mobile app logs now.');
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testIncomingCallDebug();
