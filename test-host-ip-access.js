/**
 * Test script to check if host machine IP is accessible from emulator
 */

const axios = require('axios');

async function testHostIPAccess() {
  console.log('🌐 Testing host machine IP accessibility...\n');

  const testUrls = [
    'https://skillhub-a00h.onrender.com/api/users/search?limit=1',
    'https://skillhub-a00h.onrender.com/uploads/file-1767165898822-988947572.jpg',
    'http://10.0.2.2:5001/api/users/search?limit=1',
    'http://10.0.2.2:5001/uploads/file-1767165898822-988947572.jpg',
  ];

  for (const url of testUrls) {
    try {
      console.log(`🔍 Testing: ${url}`);
      const response = await axios.head(url, { timeout: 3000 });
      console.log(`✅ Success: ${response.status} ${response.statusText}`);

      if (url.includes('/uploads/')) {
        console.log(
          `   Content-Type: ${response.headers['content-type'] || 'unknown'}`,
        );
        console.log(
          `   Content-Length: ${
            response.headers['content-length'] || 'unknown'
          }`,
        );
      }
    } catch (error) {
      console.log(`❌ Failed: ${error.message}`);
      if (error.response) {
        console.log(
          `   Status: ${error.response.status} ${error.response.statusText}`,
        );
      }
    }
    console.log('');
  }

  console.log('🏁 Host IP accessibility test completed!');
}

testHostIPAccess();
