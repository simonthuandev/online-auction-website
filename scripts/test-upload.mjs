import http from 'node:http';
import assert from 'node:assert';

// Polyfill minimal browser globals for Node.js test environment
const memoryStorage = new Map();
globalThis.localStorage = {
  getItem: (key) => memoryStorage.get(key) ?? null,
  setItem: (key, val) => memoryStorage.set(key, String(val)),
  removeItem: (key) => memoryStorage.delete(key),
  clear: () => memoryStorage.clear(),
};

function parseMultipartParts(rawBody, contentType) {
  const match = /boundary=([^\s;]+)/i.exec(contentType || '');
  assert.ok(match, `Expected multipart boundary in Content-Type: ${contentType}`);
  const boundary = match[1].replace(/^"|"$/g, '');
  const segments = rawBody.split(`--${boundary}`);
  const fields = new Map();

  for (const segment of segments) {
    const headerEnd = segment.indexOf('\r\n\r\n');
    if (headerEnd === -1) continue;
    const headersPart = segment.slice(0, headerEnd);
    const bodyPart = segment.slice(headerEnd + 4).replace(/\r\n$/, '');
    const nameMatch = /name="([^"]+)"/i.exec(headersPart);
    if (!nameMatch) continue;
    const filenameMatch = /filename="([^"]*)"/i.exec(headersPart);
    fields.set(nameMatch[1], {
      value: bodyPart,
      filename: filenameMatch ? filenameMatch[1] : undefined,
    });
  }

  return fields;
}

async function testUploadModule() {
  console.log('====================================================');
  console.log('🧪 RUNNING CLOUDINARY UPLOAD TEST SUITE [WEB-EXT-02]');
  console.log('====================================================\n');

  const {
    validateImageFile,
    requestCloudinarySignature,
    uploadImageToCloudinary,
    mapUploadErrorMessage,
    DEFAULT_ALLOWED_IMAGE_FORMATS,
    DEFAULT_MAX_IMAGE_SIZE_BYTES,
  } = await import('../src/api/upload.api.ts');
  const { apiClient, ApiError } = await import('../src/api/client.ts');
  const { tokenStorage } = await import('../src/lib/tokenStorage.ts');

  // ----------------------------------------------------
  // Test 1: validateImageFile (Formats & 5MB Limit)
  // ----------------------------------------------------
  console.log('👉 [1/4] Testing validateImageFile (jpg/jpeg/png/webp <= 5MB)...');

  assert.strictEqual(
    validateImageFile({ name: 'photo.jpg', type: 'image/jpeg', size: 1024 }).valid,
    true
  );
  assert.strictEqual(
    validateImageFile({ name: 'photo.jpeg', type: 'image/jpeg', size: 2048 }).valid,
    true
  );
  assert.strictEqual(
    validateImageFile({ name: 'avatar.png', type: 'image/png', size: 1024 * 1024 }).valid,
    true
  );
  assert.strictEqual(
    validateImageFile({
      name: 'product.webp',
      type: 'image/webp',
      size: DEFAULT_MAX_IMAGE_SIZE_BYTES,
    }).valid,
    true,
    'Exact 5MB file must be accepted'
  );

  // Empty, oversized, or unsupported files
  assert.strictEqual(
    validateImageFile({ name: 'empty.jpg', type: 'image/jpeg', size: 0 }).valid,
    false
  );
  const oversize = validateImageFile({
    name: 'huge.png',
    type: 'image/png',
    size: DEFAULT_MAX_IMAGE_SIZE_BYTES + 1,
  });
  assert.strictEqual(oversize.valid, false);
  assert.ok(oversize.error?.includes('5 MB'));

  assert.strictEqual(
    validateImageFile({ name: 'anim.gif', type: 'image/gif', size: 1024 }).valid,
    false
  );
  assert.strictEqual(
    validateImageFile({ name: 'vector.svg', type: 'image/svg+xml', size: 1024 }).valid,
    false
  );
  assert.strictEqual(
    validateImageFile({ name: 'doc.pdf', type: 'application/pdf', size: 1024 }).valid,
    false
  );
  assert.strictEqual(
    validateImageFile({ name: 'unknown', type: '', size: 1024 }).valid,
    false
  );

  // Custom backend limits respected
  assert.strictEqual(
    validateImageFile(
      { name: 'photo.webp', type: 'image/webp', size: 1024 },
      ['png'],
      DEFAULT_MAX_IMAGE_SIZE_BYTES
    ).valid,
    false
  );
  assert.strictEqual(DEFAULT_ALLOWED_IMAGE_FORMATS.length, 4);
  console.log('  ✅ Image validation tests passed!\n');

  // ----------------------------------------------------
  // Test 2: mapUploadErrorMessage (501/403/401/fallback)
  // ----------------------------------------------------
  console.log('👉 [2/4] Testing mapUploadErrorMessage (501 / 403 / 401)...');
  const err501 = new ApiError('Cloudinary not configured', 'FEATURE_NOT_IMPLEMENTED', 501);
  assert.ok(mapUploadErrorMessage(err501).includes('dán URL ảnh trực tiếp'));

  const err403 = new ApiError('Forbidden', 'FORBIDDEN', 403);
  assert.ok(mapUploadErrorMessage(err403).includes('không có quyền'));

  const err401 = new ApiError('Unauthorized', 'UNAUTHORIZED', 401);
  assert.ok(mapUploadErrorMessage(err401).includes('hết hạn'));
  console.log('  ✅ Upload error mapping tests passed!\n');

  // ----------------------------------------------------
  // Test 3 & 4: Signature Request + Direct Cloudinary FormData Upload
  // ----------------------------------------------------
  console.log('👉 [3/4] Testing requestCloudinarySignature (200 / 403 / 501)...');

  let cloudinaryRequests = 0;
  let capturedCloudinaryAuthHeader;
  let capturedCloudinaryContentType = '';
  let capturedCloudinaryFields = new Map();
  let cloudinaryShouldFail = false;

  const mockCloudinaryServer = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (chunk) => chunks.push(chunk));
    req.on('end', () => {
      cloudinaryRequests++;
      capturedCloudinaryAuthHeader = req.headers['authorization'];
      capturedCloudinaryContentType = String(req.headers['content-type'] || '');
      const rawBody = Buffer.concat(chunks).toString('latin1');
      capturedCloudinaryFields = parseMultipartParts(
        rawBody,
        capturedCloudinaryContentType
      );

      res.setHeader('Content-Type', 'application/json');
      if (cloudinaryShouldFail) {
        res.writeHead(400);
        res.end(JSON.stringify({ error: { message: 'Invalid signature' } }));
        return;
      }

      res.writeHead(200);
      res.end(
        JSON.stringify({
          secure_url:
            'https://res.cloudinary.com/demo/image/upload/v1730000000/auctionhub/products/watch.jpg',
        })
      );
    });
  });

  await new Promise((resolve) => mockCloudinaryServer.listen(0, '127.0.0.1', resolve));
  const cloudinaryPort = mockCloudinaryServer.address().port;
  const mockCloudinaryUrl = `http://127.0.0.1:${cloudinaryPort}/v1_1/demo/image/upload`;

  let backendMode = 'ok';
  let lastBackendAuthHeader = '';
  let lastBackendBody = null;

  const mockBackendServer = http.createServer((req, res) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
    });
    req.on('end', () => {
      res.setHeader('Content-Type', 'application/json');

      if (
        req.url === '/api/uploads/cloudinary-signature' &&
        req.method === 'POST'
      ) {
        lastBackendAuthHeader = String(req.headers['authorization'] || '');
        lastBackendBody = JSON.parse(body || '{}');

        if (backendMode === '501') {
          res.writeHead(501);
          res.end(
            JSON.stringify({
              code: 'FEATURE_NOT_IMPLEMENTED',
              message: 'Cloudinary upload is disabled',
              requestId: 'req-cloud-501',
            })
          );
          return;
        }

        if (backendMode === '403') {
          res.writeHead(403);
          res.end(
            JSON.stringify({
              code: 'FORBIDDEN',
              message: 'Seller role required',
              requestId: 'req-cloud-403',
            })
          );
          return;
        }

        res.writeHead(200);
        res.end(
          JSON.stringify({
            cloudName: 'demo',
            apiKey: 'api-key-123',
            timestamp: 1730000000,
            signature: 'sig-hmac-abc',
            folder:
              lastBackendBody.purpose === 'avatar'
                ? 'auctionhub/avatars'
                : 'auctionhub/products',
            uploadUrl: mockCloudinaryUrl,
            allowedFormats: ['jpg', 'jpeg', 'png', 'webp'],
            maxFileSizeBytes: 5 * 1024 * 1024,
          })
        );
        return;
      }

      res.writeHead(404);
      res.end(JSON.stringify({ code: 'NOT_FOUND', message: 'Not found', requestId: 'req-404' }));
    });
  });

  await new Promise((resolve) => mockBackendServer.listen(0, '127.0.0.1', resolve));
  const backendPort = mockBackendServer.address().port;

  try {
    apiClient.defaults.baseURL = `http://127.0.0.1:${backendPort}`;
    tokenStorage.setTokens({
      accessToken: 'seller-jwt-token',
      refreshToken: 'seller-refresh-token',
    });

    // 3.1 200 OK signature
    const sig = await requestCloudinarySignature('avatar');
    assert.strictEqual(lastBackendAuthHeader, 'Bearer seller-jwt-token');
    assert.deepStrictEqual(lastBackendBody, { purpose: 'avatar' });
    assert.strictEqual(sig.folder, 'auctionhub/avatars');
    assert.strictEqual(sig.apiKey, 'api-key-123');

    // 3.2 403 Forbidden
    backendMode = '403';
    let caught403 = null;
    try {
      await requestCloudinarySignature('product');
    } catch (err) {
      caught403 = err;
    }
    assert.strictEqual(caught403?.statusCode, 403);

    // 3.3 501 FEATURE_NOT_IMPLEMENTED
    backendMode = '501';
    let caught501 = null;
    try {
      await requestCloudinarySignature('product');
    } catch (err) {
      caught501 = err;
    }
    assert.strictEqual(caught501?.statusCode, 501);
    assert.strictEqual(caught501?.code, 'FEATURE_NOT_IMPLEMENTED');
    console.log('  ✅ requestCloudinarySignature (200 / 403 / 501) passed!\n');

    // ----------------------------------------------------
    // Test 4: Direct FormData Upload Verification
    // ----------------------------------------------------
    console.log('👉 [4/4] Testing uploadImageToCloudinary FormData & headers...');
    backendMode = 'ok';

    const sampleFile = new File(['fake-jpeg-binary'], 'watch.jpg', {
      type: 'image/jpeg',
    });

    const uploadedUrl = await uploadImageToCloudinary('product', sampleFile);
    assert.strictEqual(
      uploadedUrl,
      'https://res.cloudinary.com/demo/image/upload/v1730000000/auctionhub/products/watch.jpg'
    );
    assert.deepStrictEqual(lastBackendBody, { purpose: 'product' });
    assert.strictEqual(cloudinaryRequests, 1);
    assert.strictEqual(
      capturedCloudinaryAuthHeader,
      undefined,
      'Direct Cloudinary upload MUST NOT include Authorization header'
    );
    assert.ok(
      capturedCloudinaryContentType.startsWith('multipart/form-data; boundary='),
      'fetch must auto-generate multipart Content-Type with boundary'
    );

    assert.strictEqual(capturedCloudinaryFields.get('file')?.filename, 'watch.jpg');
    assert.strictEqual(capturedCloudinaryFields.get('api_key')?.value, 'api-key-123');
    assert.strictEqual(capturedCloudinaryFields.get('timestamp')?.value, '1730000000');
    assert.strictEqual(capturedCloudinaryFields.get('signature')?.value, 'sig-hmac-abc');
    assert.strictEqual(capturedCloudinaryFields.get('folder')?.value, 'auctionhub/products');
    assert.strictEqual(
      capturedCloudinaryFields.get('allowed_formats')?.value,
      'jpg,jpeg,png,webp'
    );
    assert.strictEqual(capturedCloudinaryFields.get('unique_filename')?.value, 'true');

    // 501 stops before hitting Cloudinary
    backendMode = '501';
    let upload501Err = null;
    try {
      await uploadImageToCloudinary('product', sampleFile);
    } catch (err) {
      upload501Err = err;
    }
    assert.strictEqual(upload501Err?.statusCode, 501);
    assert.strictEqual(
      cloudinaryRequests,
      1,
      '501 from signature endpoint must NOT hit Cloudinary'
    );

    // Cloudinary 400 error propagation
    backendMode = 'ok';
    cloudinaryShouldFail = true;
    let cloudErr = null;
    try {
      await uploadImageToCloudinary('product', sampleFile);
    } catch (err) {
      cloudErr = err;
    }
    assert.strictEqual(cloudErr?.statusCode, 400);
    assert.strictEqual(cloudErr?.message, 'Invalid signature');

    tokenStorage.clear();
    console.log('  ✅ Direct Cloudinary FormData upload verified!\n');
  } finally {
    mockBackendServer.close();
    mockCloudinaryServer.close();
  }

  console.log('====================================================');
  console.log('🎉 ALL CLOUDINARY UPLOAD TESTS PASSED! [WEB-EXT-02]');
  console.log('====================================================');
}

testUploadModule().catch((err) => {
  console.error('❌ Upload Verification failed:', err);
  process.exit(1);
});
