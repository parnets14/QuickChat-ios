// Test script to verify consultation creation API
const API_CONFIG = {
  BASE_URL: 'http://192.168.0.127:5001/api',
};

// Mock token - you'll need to replace this with a real token from your app
const mockToken = 'your-actual-token-here';

async function testConsultationCreation() {
  try {
    console.log('🧪 Testing consultation creation...');

    const response = await fetch(`${API_CONFIG.BASE_URL}/consultations`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${mockToken}`,
      },
      body: JSON.stringify({
        providerId: '507f1f77bcf86cd799439011', // Mock provider ID
        type: 'chat',
        paymentCompleted: true,
        status: 'active',
      }),
    });

    console.log('📡 Response status:', response.status);

    const data = await response.json();
    console.log('📡 Response data:', data);

    if (response.ok && data.success) {
      console.log('✅ Consultation creation test passed!');
      return data.data;
    } else {
      console.log(
        '❌ Consultation creation test failed:',
        data.message || 'Unknown error',
      );
      return null;
    }
  } catch (error) {
    console.error('❌ Test error:', error.message);
    return null;
  }
}

// Export for use in React Native
module.exports = { testConsultationCreation };
