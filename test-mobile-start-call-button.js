#!/usr/bin/env node

/**
 * Test Mobile Start Call Button Flow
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

async function testMobileStartCallButton() {
  console.log('🧪 Testing Mobile Start Call Button Flow...\n');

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

    // 3. Web user starts consultation (this should trigger incoming call to mobile)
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

    console.log('\n📱 MOBILE APP FLOW:');
    console.log('1. Mobile app should receive incoming call notification');
    console.log('2. User accepts call via IncomingCallModal');
    console.log('3. Navigation to ConsultationRoom with isProvider=true');
    console.log('4. ConsultationRoom should show "Start Call" button');
    console.log('5. Provider clicks "Start Call" to initiate WebRTC');

    console.log('\n🔍 EXPECTED BEHAVIOR:');
    console.log('- Mobile user should see incoming call modal');
    console.log('- After accepting, should navigate to ConsultationRoom');
    console.log('- Should show "Start Call" button (not auto-start)');
    console.log('- No charAt errors should occur');

    console.log('\n✅ Test setup complete. Check mobile app now.');
  } catch (error) {
    console.error('❌ Test failed:', error.response?.data || error.message);
  }
}

testMobileStartCallButton();
