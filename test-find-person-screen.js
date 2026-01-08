/**
 * Test script to verify Find Person screen functionality
 * Tests: Image loading, sorting, card design, and API integration
 */

const axios = require('axios');

const API_BASE_URL = 'http://10.0.2.2:5001/api';

async function testFindPersonScreen() {
  console.log('🧪 Testing Find Person Screen Functionality...\n');

  try {
    // Test 1: API Connection
    console.log('1️⃣ Testing API connection...');
    const response = await axios.get(`${API_BASE_URL}/users/search`, {
      params: { limit: 5 },
      timeout: 5000,
    });

    if (response.data.success) {
      console.log('✅ API connection successful');
      console.log(`📊 Found ${response.data.data.length} providers`);

      // Test 2: Image URL Validation
      console.log('\n2️⃣ Testing image URLs...');
      const providers = response.data.data;

      providers.forEach((provider, index) => {
        console.log(`Provider ${index + 1}: ${provider.fullName || 'Unknown'}`);
        console.log(`  Original photo URL: ${provider.profilePhoto || 'None'}`);

        // Simulate fixImageUrl function
        let fixedUrl = null;
        if (provider.profilePhoto) {
          if (
            provider.profilePhoto.includes('localhost:5001') ||
            provider.profilePhoto.includes('192.168.1.60:5001') ||
            provider.profilePhoto.includes('192.168.0.127:5001')
          ) {
            fixedUrl = provider.profilePhoto.replace(
              /localhost:5001|192\.168\.1\.60:5001|192\.168\.0\.127:5001/g,
              '10.0.2.2:5001',
            );
          } else if (provider.profilePhoto.startsWith('/uploads/')) {
            fixedUrl = `http://10.0.2.2:5001${provider.profilePhoto}`;
          } else {
            fixedUrl = provider.profilePhoto;
          }
        }

        console.log(`  Fixed URL: ${fixedUrl || 'Will show placeholder'}`);
        console.log(`  Status: ${provider.consultationStatus || 'unknown'}`);
        console.log(
          `  Location: ${
            provider.place
              ? `${provider.place.city || ''}, ${provider.place.state || ''}`
                  .trim()
                  .replace(/^,|,$/, '') || 'India'
              : 'India'
          }`,
        );
        console.log('');
      });

      // Test 3: Sorting Logic
      console.log('3️⃣ Testing sorting functionality...');

      const sortTests = [
        {
          name: 'Name (A-Z)',
          sortFn: (a, b) =>
            (a.fullName || a.name || '').localeCompare(
              b.fullName || b.name || '',
            ),
        },
        {
          name: 'Rating (High to Low)',
          sortFn: (a, b) => (b.rating?.average || 0) - (a.rating?.average || 0),
        },
        {
          name: 'Fees (Low to High)',
          sortFn: (a, b) => {
            const getMainRate = provider => {
              const rates = provider.rates || {};
              return (
                rates.perMinute?.audioVideo ??
                rates.audio ??
                rates.video ??
                rates.chat ??
                0
              );
            };
            return getMainRate(a) - getMainRate(b);
          },
        },
      ];

      sortTests.forEach(test => {
        console.log(`\n📊 ${test.name}:`);
        const sorted = [...providers].sort(test.sortFn);
        sorted.slice(0, 3).forEach((provider, index) => {
          const rate =
            provider.rates?.perMinute?.audioVideo ??
            provider.rates?.audio ??
            provider.rates?.video ??
            0;
          console.log(
            `  ${index + 1}. ${provider.fullName || 'Unknown'} - Rating: ${
              provider.rating?.average || 0
            } - Rate: ₹${rate}/min`,
          );
        });
      });

      // Test 4: Consultation Modes
      console.log('\n4️⃣ Testing consultation modes...');
      providers.forEach((provider, index) => {
        const modes = provider.consultationModes || {};
        console.log(`${provider.fullName || `Provider ${index + 1}`}:`);
        console.log(`  Chat: ${modes.chat ? '✅' : '❌'}`);
        console.log(`  Audio: ${modes.audio ? '✅' : '❌'}`);
        console.log(`  Video: ${modes.video ? '✅' : '❌'}`);
        console.log(
          `  Available: ${
            provider.consultationStatus === 'available' ? '🟢' : '🔴'
          }`,
        );
        console.log('');
      });
    } else {
      console.log('❌ API returned unsuccessful response');
    }
  } catch (error) {
    console.error('❌ Test failed:', error.message);

    if (error.code === 'ECONNREFUSED') {
      console.log('\n💡 Backend server might not be running. Start it with:');
      console.log('   cd Quick-chat-backend && npm start');
    }
  }

  console.log('\n🏁 Find Person Screen test completed!');
}

// Run the test
testFindPersonScreen();
