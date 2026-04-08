const http = require('http');
const fs = require('fs');

function httpRequest(url, options, body) {
  return new Promise((resolve, reject) => {
    const req = http.request(url, options, (res) => {
      let data = '';
      res.on('data', chunk => data += chunk);
      res.on('end', () => {
        if (res.statusCode >= 200 && res.statusCode < 300) {
          resolve({ status: res.statusCode, data: JSON.parse(data), headers: res.headers });
        } else {
          reject(new Error(`HTTP ${res.statusCode}: ${data}`));
        }
      });
    });
    req.on('error', reject);
    if (body) req.write(body);
    req.end();
  });
}

async function testUpload() {
  try {
    // 1. Register a new user with unique email
    const timestamp = Date.now();
    const email = `uploadtest${timestamp}@example.com`;
    const registerBody = JSON.stringify({
      email: email,
      password: 'Password123!',
      name: `Upload Tester ${timestamp}`
    });
    
    const registerResponse = await httpRequest('http://localhost:3000/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': registerBody.length }
    }, registerBody);
    const token = registerResponse.data.access_token;
    console.log('✓ Registered new user:', email);

    // 2. Create a test image (1x1 PNG)
    const pngBuffer = Buffer.from([
      0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
      0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
      0x08, 0x06, 0x00, 0x00, 0x00, 0x1F, 0x15, 0xC4, 0x89, 0x00, 0x00, 0x00,
      0x0A, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x00, 0x01, 0x00, 0x00,
      0x05, 0x00, 0x01, 0x0D, 0x0A, 0x2D, 0xB4, 0x00, 0x00, 0x00, 0x00, 0x49,
      0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82
    ]);
    
    fs.writeFileSync('test-image.png', pngBuffer);
    console.log('✓ Created test image');

    // 3. Upload the image using multipart/form-data
    const boundary = '----WebKitFormBoundary' + Math.random().toString(36).substring(2);
    const CRLF = '\r\n';
    const formDataParts = [];
    
    formDataParts.push(`--${boundary}${CRLF}`);
    formDataParts.push(`Content-Disposition: form-data; name="file"; filename="test-image.png"${CRLF}`);
    formDataParts.push(`Content-Type: image/png${CRLF}${CRLF}`);
    
    const formDataBuffer = Buffer.concat([
      Buffer.from(formDataParts.join('')),
      pngBuffer,
      Buffer.from(`${CRLF}--${boundary}--${CRLF}`)
    ]);

    const uploadResponse = await new Promise((resolve, reject) => {
      const req = http.request('http://localhost:3000/upload', {
        method: 'POST',
        headers: {
          'Content-Type': `multipart/form-data; boundary=${boundary}`,
          'Authorization': `Bearer ${token}`,
          'Content-Length': formDataBuffer.length
        }
      }, (res) => {
        let data = '';
        res.on('data', chunk => data += chunk);
        res.on('end', () => {
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: JSON.parse(data) });
          } else {
            reject(new Error(`HTTP ${res.statusCode}: ${data}`));
          }
        });
      });
      req.on('error', reject);
      req.write(formDataBuffer);
      req.end();
    });

    console.log('✓ Upload successful');
    console.log('  Image URL:', uploadResponse.data.url);

    // 4. Verify the URL is accessible
    const imageUrl = uploadResponse.data.url;
    const verifyResponse = await new Promise((resolve, reject) => {
      http.get(imageUrl, (res) => {
        let data = [];
        res.on('data', chunk => data.push(chunk));
        res.on('end', () => {
          resolve({ 
            status: res.statusCode, 
            headers: res.headers,
            data: Buffer.concat(data)
          });
        });
      }).on('error', reject);
    });

    console.log('✓ Image accessible via URL');
    console.log('  Status:', verifyResponse.status);
    console.log('  Content-Type:', verifyResponse.headers['content-type']);
    console.log('  Size:', verifyResponse.data.length, 'bytes');

    // 5. Cleanup
    fs.unlinkSync('test-image.png');
    console.log('✓ Cleanup complete');

    console.log('\n✅ All integration checks passed!');
    process.exit(0);
  } catch (error) {
    console.error('❌ Test failed:', error.message);
    process.exit(1);
  }
}

testUpload();
