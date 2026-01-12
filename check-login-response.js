async function checkLoginResponse() {
  console.log('🔍 Checking Login Response Format...\n');

  const BACKEND_URL = 'https://skillhub-a00h.onrender.com';

  try {
    const loginResponse = await fetch(`${BACKEND_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: 'nandubhide@gmail.com',
        password: 'Nandu@123',
      }),
    });

    console.log('Response status:', loginResponse.status);
    console.log(
      'Response headers:',
      Object.fromEntries(loginResponse.headers.entries()),
    );

    const responseText = await loginResponse.text();
    console.log('Raw response:', responseText);

    try {
      const auth = JSON.parse(responseText);
      console.log('Parsed response:', JSON.stringify(auth, null, 2));
    } catch (parseError) {
      console.error('JSON parse error:', parseError.message);
    }
  } catch (error) {
    console.error('❌ Request failed:', error.message);
  }
}

checkLoginResponse();
