/**
 * Test script to check image loading from mobile emulator
 */

const axios = require('axios');

const testImageUrls = [
  'http://10.0.2.2:5001/uploads/file-1767165898822-988947572.jpg',
  'http://10.0.2.2:5001/uploads/file-1766818810164-10430822.png',
  'http://10.0.2.2:5001/uploads/photo-1766568396467-452723118.webp',
  'http://10.0.2.2:5001/uploads/photo-1766049505393-13543535.jpg',
  'http://10.0.2.2:5001/uploads/photo-1766061213916-206612794.jpg',
  'http://10.0.2.2:5001/uploads/photo-1766562050420-329772671.jpg',
];

async function testImageAccess() {
  console.log('🖼️ Testing image accessibility from mobile emulator...\n');

  // Test 1: Check if backend is accessible
  try {
    console.log('1️⃣ Testing backend connectivity...');
    const response = await axios.get(
      'http://10.0.2.2:5001/api/users/search?limit=1',
      {
        timeout: 5000,
      },
    );
    console.log('✅ Backend accessible:', response.status);
  } catch (error) {
    console.log('❌ Backend not accessible:', error.message);
    return;
  }

  // Test 2: Check if uploads directory is accessible
  try {
    console.log('\n2️⃣ Testing uploads directory access...');
    const response = await axios.head('http://10.0.2.2:5001/uploads/', {
      timeout: 5000,
    });
    console.log('✅ Uploads directory accessible:', response.status);
  } catch (error) {
    console.log('❌ Uploads directory not accessible:', error.message);
    console.log(
      '💡 This might be the issue - uploads folder not served properly',
    );
  }

  // Test 3: Test individual image URLs
  console.log('\n3️⃣ Testing individual image URLs...');

  for (const imageUrl of testImageUrls) {
    try {
      const response = await axios.head(imageUrl, {
        timeout: 3000,
      });
      console.log(
        `✅ ${imageUrl} - Status: ${response.status}, Size: ${
          response.headers['content-length'] || 'unknown'
        }`,
      );
    } catch (error) {
      console.log(`❌ ${imageUrl} - Error: ${error.message}`);

      if (error.response) {
        console.log(
          `   Status: ${error.response.status} ${error.response.statusText}`,
        );
      }
    }
  }

  // Test 4: Check CORS headers
  console.log('\n4️⃣ Testing CORS headers...');
  try {
    const response = await axios.get(testImageUrls[0], {
      timeout: 3000,
      maxContentLength: 1024, // Just get headers, not full image
    });

    console.log('CORS Headers:');
    console.log(
      '  Access-Control-Allow-Origin:',
      response.headers['access-control-allow-origin'] || 'Not set',
    );
    console.log(
      '  Content-Type:',
      response.headers['content-type'] || 'Not set',
    );
    console.log(
      '  Content-Length:',
      response.headers['content-length'] || 'Not set',
    );
  } catch (error) {
    console.log('❌ Could not check CORS headers:', error.message);
  }

  console.log('\n🏁 Image accessibility test completed!');
  console.log('\n💡 If images are not accessible:');
  console.log('   1. Check if backend serves static files from /uploads');
  console.log('   2. Verify CORS settings allow mobile access');
  console.log(
    '   3. Check if uploads folder exists and has proper permissions',
  );
}

testImageAccess();
